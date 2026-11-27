# 01 — Infraestrutura (pré-requisitos)

Itens técnicos que bloqueiam os requisitos funcionais. Devem ser feitos antes das
demais specs.

## 1.1 Suporte a escrita no backend

**Problema.** `DatabaseController.runQuery` usa `executeQuery()`, que só funciona
para comandos que retornam linhas. `UPDATE`/`INSERT` sem `RETURNING` falham com
"No results were returned by the query". Além disso, várias operações
(cancelar voo, check-in, manutenção) exigem mais de um comando de forma atômica.

**Solução.**

- Toda escrita é feita por uma função PL/pgSQL em `queries/operations.sql`
  (novo arquivo). Cada função valida as regras, executa os comandos e retorna as
  linhas afetadas (`RETURNS TABLE` ou `RETURNS SETOF`). Como uma chamada de função
  é um único comando com autocommit, ela é atômica.
- O arquivo de consulta do backend apenas chama a função:

  ```sql
  -- backend/src/main/resources/queries/cancelFlight.sql
  SELECT * FROM fn_cancelar_voo(CAST(? AS INTEGER), CAST(? AS TIMESTAMP), CAST(NULLIF(?, '') AS VARCHAR));
  ```

- Violações de regra são sinalizadas com
  `RAISE EXCEPTION '<mensagem em português>' USING ERRCODE = 'P0001';`.
- Funções que mexem em recursos disputados (assentos, aeronave) devem travar a
  linha do voo ou da aeronave com `SELECT ... FOR UPDATE` antes de validar.

Com isso `executeQuery()` continua funcionando e não é preciso criar um segundo
endpoint.

## 1.2 Erros legíveis na API

**Problema.** Qualquer `SQLException` vira `InvalidQueryException("Could not execute
query.")` e o front-end não consegue mostrar o motivo (ex.: "assento já ocupado").

**Solução** em `DatabaseController.runQuery` / `QueryController`:

| SQLState | Origem | HTTP | Corpo `message` |
|---|---|---|---|
| `P0001` | `RAISE EXCEPTION` das funções | 422 | mensagem do `RAISE` (`PSQLException.getServerErrorMessage().getMessage()`) |
| `23505` | violação de unicidade | 409 | "Registro duplicado." + detalhe da constraint |
| `23503` | violação de FK | 400 | "Referência inexistente." |
| `23514`, `22P02`, `22007`, `22008` | `CHECK` ou formato de parâmetro inválido | 400 | "Valor inválido." + detalhe |
| demais | — | 500 | "Erro ao executar a consulta." (detalhe só no log) |

Criar uma exceção específica (ex.: `QueryExecutionException` com status HTTP) em vez
de reutilizar `InvalidQueryException` para tudo.

## 1.3 Geração de IDs

**Problema.** As PKs inteiras (`status_voo`, `status_aeronave`,
`manutencao_aeronave`) não têm sequência; inserir exige escolher o ID manualmente.

**Solução.** Novo script `queries/migrations.sql`, idempotente, executado após os
dados de exemplo:

```sql
CREATE SEQUENCE IF NOT EXISTS seq_status_voo OWNED BY status_voo.cod_status_voo;
SELECT setval('seq_status_voo', COALESCE((SELECT MAX(cod_status_voo) FROM status_voo), 0) + 1, false);
ALTER TABLE status_voo ALTER COLUMN cod_status_voo SET DEFAULT nextval('seq_status_voo');
-- idem para status_aeronave.cod_status_aeronave e manutencao_aeronave.cod_manutencao
```

Etiquetas de bagagem são geradas pela função de despacho (ver spec 05).

## 1.4 Views de status atual

Também em `queries/migrations.sql`:

```sql
CREATE OR REPLACE VIEW vw_status_atual_voo AS
SELECT DISTINCT ON (cod_voo, datahora_estimado_partida)
       cod_voo, datahora_estimado_partida, status, datahora, descricao
FROM status_voo
ORDER BY cod_voo, datahora_estimado_partida, datahora DESC, cod_status_voo DESC;

CREATE OR REPLACE VIEW vw_status_atual_aeronave AS
SELECT DISTINCT ON (cod_aeronave) cod_aeronave, status, datahora
FROM status_aeronave
ORDER BY cod_aeronave, datahora DESC, cod_status_aeronave DESC;
```

## 1.5 Restrições adicionais

```sql
-- Um assento não pode ser ocupado por dois passageiros ativos no mesmo voo.
CREATE UNIQUE INDEX IF NOT EXISTS ux_passageiro_voo_assento
    ON passageiro_voo (cod_voo, datahora_estimado_partida, assento)
    WHERE assento IS NOT NULL AND status <> 'cancelado';

-- Coerência de horários (adicionar como NOT VALID se os dados existentes violarem).
ALTER TABLE voo ADD CONSTRAINT ck_voo_horario_estimado
    CHECK (datahora_estimado_chegada > datahora_estimado_partida);
ALTER TABLE manutencao_aeronave ADD CONSTRAINT ck_manutencao_periodo
    CHECK (data_fim IS NULL OR data_fim >= data_inicio);
```

Se a decisão sobre embarque (README, decisão 1) for aprovada:

```sql
ALTER TABLE voo ADD COLUMN IF NOT EXISTS datahora_embarque TIMESTAMP;
```

Índices recomendados para as consultas por data e aeroporto:

```sql
CREATE INDEX IF NOT EXISTS ix_voo_partida ON voo (datahora_estimado_partida);
CREATE INDEX IF NOT EXISTS ix_voo_origem ON voo (cod_aeroporto_origem, datahora_estimado_partida);
CREATE INDEX IF NOT EXISTS ix_voo_destino ON voo (cod_aeroporto_destino, datahora_estimado_chegada);
CREATE INDEX IF NOT EXISTS ix_voo_aeronave ON voo (cod_aeronave, datahora_estimado_partida);
```

## 1.6 Serialização de datas e JSON

**Risco.** `result.getObject()` devolve `java.sql.Timestamp`, que o Jackson
serializa em UTC com offset (`2026-10-21T11:00:00.000+00:00`) a partir do fuso da
JVM. Fora do Docker (JVM em UTC−3) os horários aparecem deslocados, e ao devolver o
valor para identificar um voo (`CAST(? AS TIMESTAMP)` ignora o offset) a chave
composta não bate.

**Solução.** Em `runQuery`, converter colunas por tipo:

- `TIMESTAMP` → `result.getObject(i, LocalDateTime.class)` (serializa como
  `2026-10-21T08:00:00`, sem fuso);
- `DATE` → `LocalDate`;
- `jsonb`/`json` (`PGobject`) → JSON já parseado (ex.: `ObjectMapper.readTree`),
  para que o front-end não precise tratar `{type, value}` como hoje em
  `jsonbContent()`.

Configurar `spring.jackson.serialization.write-dates-as-timestamps=false` em
`application.properties`.

## 1.7 Conexão com o banco

`DatabaseController` mantém uma única `Connection` compartilhada, sem reconexão. O
pooler do Supabase derruba conexões ociosas, e requisições concorrentes
compartilham a mesma sessão. Recomendado: trocar por um `DataSource` HikariCP
(dependência `spring-boot-starter-jdbc`) e obter a conexão por requisição com
try-with-resources.

## 1.8 Setup do banco

`setup/run_entities_setup.py` só executa `entities_setup.sql`. Ele deve executar,
em ordem:

1. `entities_setup.sql` (somente na primeira execução, ou com `--reset` fazendo
   `DROP ... CASCADE` antes);
2. `sample_data.sql` (opcional, flag `--sample-data`);
3. `migrations.sql` (sequências, views, índices, restrições);
4. `operations.sql` (funções PL/pgSQL, com `CREATE OR REPLACE`).

Atualizar o `README.md` com as novas flags.

## 1.9 Consultas auxiliares (listas para formulários)

Usadas pelos filtros e seletores do front-end:

| Consulta | Parâmetros | Retorno |
|---|---|---|
| `listAirports` | — | `cod_icao, nome, cidade, pais` ordenado por `cod_icao` |
| `listAircraft` | — | `cod_aeronave, modelo, fabricante, qtd_assentos, status_atual` |
| `listAircraftModels` | — | todas as colunas de `modelo_aeronave` |

## 1.10 Validador e testes

- `QueryValidator.authorizeQuery` sempre retorna `true`. Como só existem arquivos
  pré-cadastrados, ele pode ser removido, ou passar a limitar o número de
  parâmetros ao número de `?` da consulta (erro 400 claro em vez de erro do JDBC).
- Não existe `backend/src/test`. Mínimo esperado: um teste por consulta nova que
  rode contra um PostgreSQL de teste (Testcontainers ou o banco de
  desenvolvimento com `sample_data.sql`) e verifique os critérios de aceite de cada
  spec.

## Critérios de aceite

- `UPDATE`/`INSERT` via função retornam 200 com as linhas afetadas.
- Uma regra violada retorna 422 com a mensagem da função, exibida no front-end.
- Datas retornadas pela API são iguais às gravadas no banco, independentemente do
  fuso da máquina.
- Rodar o setup duas vezes seguidas não gera erro nem duplica dados.

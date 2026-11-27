# Specs — funcionalidades pendentes

Este diretório descreve o que falta implementar para cumprir os requisitos
funcionais prometidos na Entrega 1 (reapresentados na Entrega 3,
`Entregas/entrega3/entraga3.md`), considerando o estado atual do código em
`backend/`, `frontend/` e `queries/`.

## Estado atual (análise das entregas x código)

O que existe hoje:

- Esquema físico completo em `queries/entities_setup.sql` e dados de exemplo em
  `queries/sample_data.sql`.
- Backend Spring Boot com um único endpoint genérico `POST /api/query`, que
  executa arquivos `.sql` pré-cadastrados em `backend/src/main/resources/queries/`.
  Só existem duas consultas: `findPassenger` e `getPassengerInfo`.
- Front-end React com uma única tela funcional (Passageiros). As abas
  "Visão geral", "Voos" e "Frota" mostram números fixos no código ou um aviso de
  "funcionalidade estará disponível".

Cobertura dos requisitos funcionais:

| # | Requisito (Entrega 1) | Situação | Spec |
|---|---|---|---|
| RF01 | Consultar voos programados por data, rota ou aeroporto | Não implementado | [02](02-voos-consultas.md) |
| RF02 | Consultar partidas e chegadas de um aeroporto | Não implementado | [02](02-voos-consultas.md) |
| RF03 | Verificar disponibilidade/programação de uma aeronave | Não implementado | [04](04-aeronaves-manutencao.md) |
| RF04 | Modificar aeronave atribuída a um voo | Não implementado | [03](03-voos-operacao.md) |
| RF05 | Controlar status operacional de um voo | Não implementado | [03](03-voos-operacao.md) |
| RF06 | Registrar horário de decolagem, pouso, embarque | Não implementado | [03](03-voos-operacao.md) |
| RF07 | Consultar passageiros, assentos e ocupação de um voo | Não implementado | [05](05-passageiros-checkin-bagagem.md) |
| RF08 | Cancelar voo | Não implementado | [03](03-voos-operacao.md) |
| RF09 | Colocar/liberar aeronave em manutenção/operação | Não implementado | [04](04-aeronaves-manutencao.md) |
| RF10 | Consultar histórico/planejamento de uma aeronave | Não implementado | [04](04-aeronaves-manutencao.md) |
| RF11 | Consultar passageiros de um voo | Não implementado (coberto junto com RF07) | [05](05-passageiros-checkin-bagagem.md) |
| RF12 | Consultar histórico de voos de um passageiro | Parcial, com bugs | [05](05-passageiros-checkin-bagagem.md) |
| RF13 | Realizar check-in (com atribuição de assento) | Não implementado | [05](05-passageiros-checkin-bagagem.md) |
| RF14 | Registrar despacho de bagagem (etiqueta e comprovante) | Não implementado | [05](05-passageiros-checkin-bagagem.md) |
| RF15 | Ocupação agrupada por rota e/ou modelo, em intervalo de datas | Não implementado | [06](06-relatorios.md) |
| RF16 | Ranking dos X aeroportos com mais atrasos (> Y min) e/ou cancelamentos | Não implementado | [06](06-relatorios.md) |
| RF17 | Média de tempo de manutenção (dias) por tipo de aeronave | Não implementado | [06](06-relatorios.md) |
| RF18 | Aeronaves que excedem a média de dias de manutenção no último ano | Não implementado | [06](06-relatorios.md) |

Pré-requisitos técnicos que bloqueiam vários requisitos estão em
[01-infraestrutura.md](01-infraestrutura.md) e devem ser feitos primeiro. As telas
estão em [07-frontend.md](07-frontend.md).

## Ordem sugerida

1. [01-infraestrutura.md](01-infraestrutura.md): escrita no banco, erros legíveis,
   sequências de IDs, views de status atual, datas sem fuso, setup completo.
2. [02-voos-consultas.md](02-voos-consultas.md) e
   [04-aeronaves-manutencao.md](04-aeronaves-manutencao.md) (somente leitura).
3. [05-passageiros-checkin-bagagem.md](05-passageiros-checkin-bagagem.md).
4. [03-voos-operacao.md](03-voos-operacao.md) (escritas com regras de transição).
5. [06-relatorios.md](06-relatorios.md).
6. [07-frontend.md](07-frontend.md), em paralelo a cada etapa.

## Convenções usadas em todas as specs

- **Chave de voo.** No esquema físico, `voo` tem chave composta
  `(cod_voo, datahora_estimado_partida)`. Toda operação sobre um voo recebe os
  dois valores, nessa ordem.
- **Uma consulta = um arquivo.** Cada funcionalidade vira um arquivo em
  `backend/src/main/resources/queries/<nomeDaConsulta>.sql`, chamado por
  `POST /api/query` com `{"query": "<nomeDaConsulta>", "parameters": [...]}`.
- **Parâmetros tipados uma única vez.** O JDBC envia os parâmetros JSON como texto
  ou número, então todo `?` deve ter `CAST` explícito. Para evitar repetir
  parâmetros posicionais, as consultas começam com um CTE `p` que lê cada `?`
  exatamente uma vez:

  ```sql
  WITH p AS (
      SELECT CAST(NULLIF(?, '') AS DATE) AS data,
             UPPER(NULLIF(?, ''))        AS origem
  )
  SELECT ... FROM voo v CROSS JOIN p
  WHERE (p.data IS NULL OR v.datahora_estimado_partida::date = p.data)
  ```

  Filtros opcionais usam `NULLIF(?, '')` e a condição `(p.x IS NULL OR ...)`.
- **Escritas.** Operações que alteram dados são funções PL/pgSQL (atômicas e com
  validação) definidas em `queries/operations.sql`. O arquivo de consulta só faz
  `SELECT * FROM fn_xxx(CAST(? AS ...), ...)`. Ver
  [01-infraestrutura.md](01-infraestrutura.md).
- **Status atual.** O status atual de um voo ou aeronave é o registro mais recente
  em `status_voo` / `status_aeronave`, exposto pelas views `vw_status_atual_voo`
  e `vw_status_atual_aeronave`.
- **Duração de manutenção.** Contagem inclusiva de dias de calendário
  (`data_fim::date - data_inicio::date + 1`), que é a regra que reproduz os valores
  de `duracao_dias` nos dados de exemplo (10/09 a 12/09 = 3 dias).

## Decisões em aberto

Estas escolhas afetam o resultado e devem ser confirmadas pelo grupo (cada spec
indica o padrão adotado):

1. **Horário de embarque (RF06).** Nenhuma tabela tem coluna para o horário de
   embarque, e o `CHECK` de `status_voo` não aceita um status "embarcando".
   Proposta: adicionar `datahora_embarque TIMESTAMP` em `voo` e atualizar o EER.
2. **"Tipo de aeronave" (RF17).** Interpretado como `modelo_aeronave`. A outra
   leitura possível seria `tipo_manutencao`; a consulta proposta aceita filtro por
   tipo de manutenção para cobrir as duas.
3. **Base da média (RF18).** Padrão: média de dias de manutenção por aeronave de
   toda a frota no último ano, incluindo aeronaves com zero dias.
4. **Mapa de assentos (RF13).** O esquema só guarda `qtd_assentos`. Padrão: 6
   assentos por fileira (A–F), fileiras com 2 dígitos (`04A`, `14D`), compatível
   com os dados de exemplo.
5. **Regras de negócio numéricas.** Peso máximo por bagagem (padrão 32 kg) e janela
   de check-in (padrão: desabilitada, já que os dados de exemplo são de outubro de
   2026).

## Inconsistências entre documentação e esquema

- Os requisitos de dados dizem que um voo tem "código de identificação único", mas
  o DDL usa chave composta `(cod_voo, datahora_estimado_partida)`.
- Os requisitos dizem que cada bagagem está associada só a um passageiro, mas a
  tabela `bagagem` também referencia `voo`.
- `backend/README.md` cita um front-end estático em `src/main/resources/public/` e
  "quatro rotas de consulta", que não existem mais.

Vale alinhar o texto das entregas (e o EER) ao esquema implementado antes da
entrega final.

## Inconsistências nos dados de exemplo

Os critérios de aceite das specs usam `queries/sample_data.sql` como está, mas estes
pontos devem ser corrigidos para a demonstração não mostrar estados impossíveis:

- Voo 5005 está `em_voo` sem `datahora_partida`.
- Voo 5004 está `concluido`, mas os passageiros 2001 e 2002 continuam
  `realizou_checkin` e 2005 continua `comprado` (deveriam ser `embarcou` ou
  `no_show`).
- Os passageiros 2001 e 2002 aparecem `embarcou` no voo 5001 (SBGR→SBGL, 08:00) e
  com check-in no voo 5004 (SBGR→SBPA, 07:30), em horários sobrepostos.
- `setup/run_entities_setup.py` não carrega `sample_data.sql`; hoje é preciso
  rodá-lo manualmente.

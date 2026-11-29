# Servidor

Servidor HTTP do projeto, desenvolvido em Java 25 ou superior com [Spring Boot](https://spring.io/projects/spring-boot) e PostgreSQL.

## Requisitos

- Java 25 ou superior
- Maven 3.9 ou superior
- PostgreSQL acessível pela aplicação, preparado com `setup/run_entities_setup.py`
  (ver [README principal](../README.md))
- Docker, apenas para os testes de integração

## Configuração do banco

O servidor procura `.env` no diretório atual e nos diretórios-pai. Portanto, o arquivo deve ficar na raiz do projeto, no mesmo nível de `backend/`:

```text
EP/
├── .env
└── backend/
```

A variável principal é:

```dotenv
POSTGRE_CONNECTION_STRING="postgresql://<user>:<password>@<host>:<port>/<database>"
```

Também é possível usar `DATABASE_URL`. Variáveis de ambiente já definidas têm prioridade sobre os valores do `.env`.

## Executar com Maven

A partir da raiz do projeto:

```powershell
cd backend
mvn exec:java
```

O servidor inicia em `http://localhost:8085/`. Para usar outra porta:

```powershell
$env:SERVER_PORT = "8080"
mvn exec:java
```

Para interromper o servidor, pressione `Ctrl+C` no terminal que está executando o Maven.

## Executar com Docker

O modo recomendado para executar o sistema completo é usar
[Docker Compose](../README.md#executar-tudo-com-docker-compose) a partir da raiz.

Para executar somente o backend:

A partir do diretório `backend/`:

```powershell
docker build -t ep-backend .
docker run --rm -p 8085:8085 --env-file ..\.env ep-backend
```

O servidor inicia em `http://localhost:8085/`. Para usar outra porta no host:

```powershell
docker run --rm -p 8080:8085 --env-file ..\.env ep-backend
```

## Testar

```powershell
mvn test
```

Os testes de integração (`src/test/java/usp/bd`) sobem um PostgreSQL descartável
com [Testcontainers](https://java.testcontainers.org/) e, antes de cada teste,
recriam o esquema com os mesmos scripts do setup (`queries/entities_setup.sql`,
`sample_data.sql`, `migrations.sql` e `operations.sql`). Cada teste verifica os
critérios de aceite da spec correspondente em `specs/`. Sem Docker, esses testes
são ignorados e só os testes unitários rodam.

Com Docker Engine 29 ou superior, o Testcontainers 1.x precisa da versão da API
do Docker definida pela propriedade `docker.api.version` do `pom.xml` (padrão
`1.44`, compatível com Docker 25 ou superior). Para outro valor:
`mvn test -Ddocker.api.version=1.47`.

Verifique a disponibilidade do servidor em:

```text
http://localhost:8085/api/health
```

Resposta esperada:

```json
{"status":"UP"}
```

## API

| Método | Rota | Descrição |
| --- | --- | --- |
| `GET` | `/api/health` | Verifica se o servidor está ativo. |
| `POST` | `/api/query` | Executa uma consulta SQL cadastrada em `src/main/resources/queries`. |

O corpo de `/api/query` deve informar o nome da consulta, sem o caminho ou a extensão
`.sql`, e os parâmetros na mesma ordem dos marcadores `?` da consulta:

```json
{
  "query": "findPassenger",
  "parameters": ["2005", "", ""]
}
```

A API nunca recebe SQL diretamente. O nome informado é validado e resolvido
exclusivamente dentro de `src/main/resources/queries`; os parâmetros são enviados
ao PostgreSQL por meio de uma consulta preparada, e a quantidade de parâmetros
precisa ser igual à quantidade de `?` da consulta.

Escritas são feitas por funções PL/pgSQL definidas em `queries/operations.sql`
(o arquivo de consulta só faz `SELECT * FROM fn_xxx(...)`). Cada função valida as
regras de negócio e é atômica.

Datas são devolvidas sem fuso horário, exatamente como gravadas no banco
(`TIMESTAMP` → `"2026-10-21T08:00:00"`, `DATE` → `"2026-10-21"`), e colunas
`json`/`jsonb` chegam como JSON já interpretado.

### Erros

Em caso de erro, o corpo é `{"message": "..."}`:

| Situação | HTTP | Mensagem |
| --- | --- | --- |
| Nome de consulta inválido, consulta inexistente ou número de parâmetros errado | 400 | descrição do problema |
| Regra de negócio violada (`RAISE EXCEPTION` com SQLState `P0001`) | 422 | mensagem da função |
| Registro duplicado (`23505`) | 409 | `Registro duplicado.` + restrição e detalhe |
| Referência inexistente (`23503`) | 400 | `Referência inexistente.` + detalhe |
| `CHECK`, campo obrigatório ou parâmetro em formato inválido (`23514`, `23502`, `22P02`, `22007`, `22008`, `22001`, `22003`) | 400 | `Valor inválido.` + detalhe |
| Qualquer outro erro | 500 | `Erro ao executar a consulta.` (detalhe só no log) |

### Consultas disponíveis

Parâmetros na ordem em que devem ser enviados. Parâmetros opcionais aceitam `""`.

| Consulta | Parâmetros | Retorno |
| --- | --- | --- |
| `listAirports` | — | aeroportos (`cod_icao`, `nome`, `cidade`, `pais`) |
| `listAircraft` | — | aeronaves com modelo, assentos e `status_atual` |
| `listAircraftModels` | — | modelos de aeronave |
| `listMaintenanceTypes` | — | tipos de manutenção já registrados |
| `getOccupancyReport` | início, fim, agrupamento (`rota`, `modelo`, `rota_modelo`) | voos, assentos ocupados/ofertados e taxa de ocupação por grupo (RF15) |
| `getDelayRanking` | início, fim, atraso mínimo (min), critério (`atrasados`, `cancelados`, `ambos`), limite | ranking dos aeroportos de origem com mais ocorrências, com empates (RF16) |
| `getMaintenanceAverageByModel` | tipo de manutenção (opcional) | média, mínimo e máximo de dias de manutenção encerrada por modelo (RF17) |
| `getAircraftAboveMaintenanceAverage` | data de referência (opcional, padrão hoje) | aeronaves com mais dias de manutenção que a média da frota no último ano (RF18) |
| `getDashboardSummary` | data | resumo do dia: voos por status, atrasos/cancelamentos, frota por status, passageiros |
| `getHourlyMovements` | data | partidas e chegadas previstas por hora (0–23) |
| `getRecentActivity` | limite | últimas mudanças de status de voos e aeronaves |
| `searchFlights` | data, origem, destino, aeroporto, status (todos opcionais) | voos com rota, horários previstos/reais, aeronave, status atual e atraso (RF01) |
| `getAirportMovements` | ICAO, data | partidas e chegadas previstas do aeroporto na data (RF02) |
| `getFlight` | cod_voo, partida | dados do voo: rota, horários, embarque, aeronave, status atual, distância |
| `getFlightStatusHistory` | cod_voo, partida | registros de status do voo em ordem cronológica |
| `getFlightPassengers` | cod_voo, partida | passageiros do voo com assento, status e bagagens (RF07/RF11) |
| `getFlightOccupancy` | cod_voo, partida | assentos ocupados/livres, check-in, embarcados, no-show e taxa de ocupação (RF07) |
| `getFlightSeatMap` | cod_voo, partida | um registro por assento do layout, com o ocupante (RF07) |
| `getAircraft` | cod_aeronave | dados da aeronave, modelo, status atual e manutenção em aberto |
| `getAircraftAvailability` | cod_aeronave (vazio = frota), início, fim | status atual, voos e manutenções no período e se está disponível (RF03) |
| `getAircraftHistory` | cod_aeronave, início, fim (opcionais) | linha do tempo de voos, manutenções e status; `planejado` marca eventos futuros (RF10) |
| `startMaintenance` | cod_aeronave, tipo, descrição, início | inicia manutenção; devolve a manutenção e os voos afetados (RF09) |
| `finishMaintenance` | cod_aeronave, fim | encerra a manutenção aberta, grava a duração em dias e volta a aeronave à operação (RF09) |
| `updateAircraftStatus` | cod_aeronave, status, horário | muda o status para em_operacao, indisponivel ou fora_de_servico (RF09) |
| `checkIn` | cod_passageiro, cod_voo, partida, assento (opcional) | realiza o check-in e devolve o cartão de embarque (RF13) |
| `getBoardingPass` | cod_passageiro, cod_voo, partida | cartão de embarque existente para reimpressão (RF13) |
| `checkBaggage` | cod_passageiro, cod_voo, partida, peso (kg) | despacha uma bagagem, gera a etiqueta e devolve o comprovante (RF14) |
| `getBaggageReceipt` | etiqueta | comprovante de uma bagagem, para reimpressão (RF14) |
| `findAvailableAircraft` | cod_voo, partida | aeronaves candidatas para o voo, aptas primeiro, com o motivo das inaptas (RF04) |
| `changeFlightAircraft` | cod_voo, partida, nova aeronave, motivo | troca a aeronave do voo (RF04) |
| `cancelFlight` | cod_voo, partida, motivo | cancela o voo e as reservas ativas; devolve passageiros afetados e bagagens pendentes (RF08) |
| `updateFlightStatus` | cod_voo, partida, novo status, horário, descrição | registra o novo status conforme a máquina de estados; devolve o registro (RF05) |
| `registerFlightEvent` | cod_voo, partida, evento (`embarque`, `decolagem`, `pouso`), horário | registra o horário e o status correspondente; devolve o voo atualizado (RF06) |
| `boardPassenger` | cod_passageiro, cod_voo, partida | embarca um passageiro com check-in (RF06) |
| `findPassenger` | código, nome, CPF (opcionais) | passageiros encontrados, no máximo 50 (RF12) |
| `getPassengerInfo` | código | dados do passageiro e histórico de voos com status do voo e bagagens (RF12) |
| `registerPassenger` | nome, CPF, data de nascimento, nacionalidade | cadastra um passageiro e devolve os dados gerados |

## Conexão com o banco

As conexões vêm de um pool HikariCP (uma conexão por requisição). O tamanho máximo
do pool é definido por `DB_POOL_SIZE` (padrão `5`).

## Dependências principais

- Spring Boot 3.5.6 (web e JDBC/HikariCP)
- PostgreSQL JDBC 42.7.8
- Testcontainers (testes)
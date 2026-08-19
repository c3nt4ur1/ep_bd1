# Servidor

Servidor HTTP do projeto, desenvolvido em Java 26 com [Javalin](https://javalin.io/) e PostgreSQL.

## Requisitos

- Java 26
- Maven 3.9 ou superior
- PostgreSQL acessível pela aplicação

## Configuração do banco

O servidor procura `.env` no diretório atual e nos diretórios-pai. Portanto, o arquivo deve ficar na raiz do projeto, no mesmo nível de `server/`:

```text
EP/
├── .env
└── server/
```

A variável principal é:

```dotenv
POSTGRE_CONNECTION_STRING="postgresql://<user>:<password>@<host>:<port>/<database>"
```

Também é possível usar `DATABASE_URL`. Variáveis de ambiente já definidas têm prioridade sobre os valores do `.env`.

## Executar

A partir da raiz do projeto:

```powershell
cd server
mvn exec:java
```

O servidor inicia em `http://localhost:7070/`. Para usar outra porta:

```powershell
$env:PORT = "8080"
mvn exec:java
```

Para interromper o servidor, pressione `Ctrl+C` no terminal que está executando o Maven.

## Testar

```powershell
mvn test
```

Verifique a disponibilidade do servidor em:

```text
http://localhost:7070/api/health
```

Resposta esperada:

```json
{"status":"ok"}
```

## API

| Método | Rota | Descrição |
| --- | --- | --- |
| `GET` | `/api/health` | Verifica se o servidor está ativo. |
| `GET` | `/api/aircraft` | Lista aeronaves. |
| `GET` | `/api/flights` | Lista voos. |
| `GET` | `/api/passengers` | Lista passageiros. |
| `GET` | `/api/seats` | Lista assentos e passageiros associados. |

As rotas de dados retornam JSON e executam consultas somente leitura no PostgreSQL. Erros de consulta retornam status HTTP `500`.

## Front-end

O front-end estático fica em `src/main/resources/public/` e é servido pelo próprio Javalin. A página inicial agrega os dados das quatro rotas de consulta e está disponível em `/`.

## Dependências principais

- Javalin 6.7.0
- PostgreSQL JDBC 42.7.7
- Jackson Databind 2.19.2
- SLF4J Simple 2.0.16
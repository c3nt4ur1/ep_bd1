# Servidor

Servidor HTTP do projeto, desenvolvido em Java 25 ou superior com [Spring Boot](https://spring.io/projects/spring-boot) e PostgreSQL.

## Requisitos

- Java 25 or newer
- Maven 3.9 ou superior
- PostgreSQL acessível pela aplicação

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
| `GET` | `/api/aircraft` | Lista aeronaves. |
| `GET` | `/api/flights` | Lista voos. |
| `GET` | `/api/passengers` | Lista passageiros. |
| `GET` | `/api/seats` | Lista assentos e passageiros associados. |

As rotas de dados retornam JSON e executam consultas somente leitura no PostgreSQL. Erros de consulta retornam status HTTP `500`.

## Front-end

O front-end estático fica em `src/main/resources/public/` e é servido pelo próprio Spring Boot. A página inicial agrega os dados das quatro rotas de consulta e está disponível em `/`.

## Dependências principais

- Spring Boot 3.5.6
- PostgreSQL JDBC 42.7.7
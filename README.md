# EP BD1

Projeto do exercício-programa de Banco de Dados 1.

## Estrutura

- `queries/`: scripts SQL do banco.
- `setup/`: scripts Python para preparar o banco PostgreSQL.
- `backend/`: servidor Java com Spring Boot.
- `frontend/`: aplicação web React + TypeScript para operações aéreas.

## Configuração

1. Crie ou copie `.env.example` para `.env` na raiz deste projeto.
2. Configure as variáveis do PostgreSQL localmente no arquivo `.env` (não versionado).
3. Configure o venv para o script de inicialização da base de dados:

Windows / Linux
```
python -m venv <project_dir>/setup/.venv
```
Depois, 

Linux
```
source <project_dir>/setup/.venv/bin/activate
```

Windows
```
<project_dir>/setup/.venv/Scripts/activate
```

4. Instale as dependências e execute o script de preparação do banco:

```powershell
pip install -r setup/requirements.txt
python setup/run_entities_setup.py --sample-data
```

O script executa, em uma única transação e nesta ordem:

| Ordem | Arquivo | Quando |
| --- | --- | --- |
| 1 | `queries/entities_setup.sql` | só se as tabelas ainda não existirem (ou após `--reset`) |
| 2 | `queries/sample_data.sql` | só com `--sample-data` |
| 3 | `queries/migrations.sql` | sempre: sequências de IDs, views de status atual, índices e restrições |
| 4 | `queries/operations.sql` | sempre: funções PL/pgSQL usadas pelo backend |

Opções:

- `--sample-data`: carrega os dados de exemplo (linhas já existentes são mantidas;
  para recarregar uma versão nova dos dados de exemplo num banco já populado, use
  `--reset --sample-data`).
- `--reset`: apaga todas as tabelas, views e funções do projeto antes de recriá-las.
  **Todos os dados são perdidos.** Pede confirmação; use `--yes` para pular a
  pergunta (obrigatório fora de um terminal interativo).

Todas as etapas são idempotentes: rodar o script duas vezes seguidas não gera erro
nem duplica dados. Rode-o novamente sempre que `migrations.sql` ou
`operations.sql` mudarem.

O arquivo `.env` é ignorado pelo Git e não deve ser versionado.

## Banco de dados

O projeto utiliza PostgreSQL hospedado no Supabase para a base remota de dados. A conexão deve ser configurada apenas no arquivo `.env` local, sem incluir senhas ou URLs confidenciais no repositório.

A instância pública do Supabase usada no projeto é:

```text
https://gplkuzhthmdvewgsmqys.supabase.co
```

As variáveis esperadas são as seguintes:

```dotenv
POSTGRE_CONNECTION_STRING="postgresql://<user>:<password>@<host>:<port>/<database>"
POSTGRE_HOST=<host>
POSTGRE_PORT=<port>
POSTGRE_DATABASE=<database>
POSTGRE_USER=<user>
```

O valor de `POSTGRE_HOST` deve ser preenchido com o host da instância do Supabase correspondente, e os demais campos devem refletir os dados reais do ambiente de desenvolvimento.

## Servidor

Consulte [backend/README.md](backend/README.md) para instruções de execução, endpoints e detalhes da aplicação.

## Front-end

O painel web usa Vite, React e TypeScript. Com Node.js instalado, execute:

```powershell
cd frontend
npm install
npm run dev
```

O servidor de desenvolvimento encaminha as chamadas `/api` para `http://localhost:8085`. Inicie o backend antes de usar as consultas e o indicador de saúde da API.

## Executar tudo com Docker Compose

Com Docker Desktop instalado e um arquivo `.env` preenchido na raiz do projeto:

```powershell
docker compose up --build -d
```

O painel ficará disponível em `http://localhost`. O Nginx do front-end é o único
serviço exposto publicamente na porta 80. As chamadas `/api` são encaminhadas
internamente para o backend pela rede do Compose. O backend também fica disponível
no host somente em `127.0.0.1:8085` (ou na porta definida por `BACKEND_PORT`).

O backend precisa conseguir acessar o PostgreSQL antes de ficar saudável. A
variável `POSTGRE_CONNECTION_STRING` é usada como a fonte principal de
configuração: informe nela a string completa aceita pelo seu banco. O sistema
não exige uma variável de senha separada. Quando `POSTGRE_HOST`,
`POSTGRE_PORT` ou `POSTGRE_DATABASE` também estão definidos, esses valores do
`.env` têm prioridade para o destino da conexão; isso permite usar o host
pooler fornecido pelo ambiente mesmo que a string contenha um host alternativo.

Para executar em segundo plano e encerrar os containers:

```powershell
docker compose up --build -d
docker compose down
```
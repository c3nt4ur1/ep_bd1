# EP BD1

Projeto do exercício-programa de Banco de Dados 1.

## Estrutura

- `queries/`: scripts SQL do banco.
- `setup/`: scripts Python para preparar o banco PostgreSQL.
- `backend/`: servidor Java com Spring Boot.
- `frontend/`: aplicação web React + TypeScript para operações aéreas.

## Uso da plataforma (Para a professora)
1. Clone o repositório
2. Crie o arquivo `.env` com o conteúdo fornecido pelo grupo por meio seguro
3. No diretório clonado, execute

```
make run

```

4. Acesse `http://localhost`. Cuidado para não usar HTTPS por engano. 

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

### Histórico de operações (2020 até hoje)

Para demonstrar as consultas com volume e diferenças reais entre os anos, use
`setup/populate_history.py`. Ele **apaga os dados de todas as tabelas do projeto**
e gera, numa única transação, cerca de 5,7 mil voos, 167 mil passageiros (cada um
com nome único, de um ou dois sobrenomes), 800 mil reservas e 250 mil bagagens, de
2020-01-01 até o momento da execução, mais os voos programados para os 6 meses
seguintes (até o dia 1º do mês seguinte; rodando em 29/11/2026, até 01/06/2027),
com as reservas vendidas até agora.

```powershell
python setup/populate_history.py --dry-run   # só gera, verifica e mostra o resumo
python setup/populate_history.py             # grava no banco do .env (pede confirmação)
```

Opções: `--escala 0.5` (metade dos voos; a escala 1 ocupa cerca de 220 MB, e o plano
gratuito do Supabase tem 500 MB), `--seed` (outra sequência aleatória),
`--agora AAAA-MM-DDTHH:MM` (instante tratado como "agora"), `--meses-futuros` e
`--yes` (sem confirmação). Com a mesma semente e o mesmo `--agora`, os dados são
idênticos.

Os anos diferem por fatos reais: pandemia (cancelamentos em massa em março/2020,
malha a 10%, aeronaves armazenadas, fronteiras da Argentina e dos EUA fechadas),
querosene caro com a guerra na Ucrânia em 2022, inspeções dos motores GTF em
2023–2026, Buenos Aires lotada de brasileiros em 2023 e argentinos vindo ao Brasil
a partir de 2024, enchentes que fecharam o Salgado Filho em 2024, falha da
CrowdStrike, furacão Milton, Círio de Nazaré, COP30 em Belém e Copa do Mundo de 2026.
Há também sazonalidade (férias, Carnaval, dias úteis em rotas de negócios) e clima
(tempestades de verão, nevoeiro de inverno). O fim da execução sugere parâmetros
para demonstrar cada relatório. Os horários estão no fuso de Brasília.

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
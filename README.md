# EP BD1

Projeto do exercício-programa de Banco de Dados 1.

## Estrutura

- `queries/`: scripts SQL do banco.
- `setup/`: scripts Python para preparar o banco PostgreSQL.
- `backend/`: servidor Java com Spring Boot e front-end estático.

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

4. Execute o script de criação das tabelas - Deve ser realizado apenas uma vez:

```powershell
python setup/run_entities_setup.py
```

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
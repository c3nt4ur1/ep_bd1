# EP BD1

Projeto do exercício-programa de Banco de Dados 1.

## Estrutura

- `queries/`: scripts SQL do banco.
- `setup/`: scripts Python para preparar o banco PostgreSQL.
- `server/`: servidor Java com Javalin e front-end estático.

## Configuração

1. Crie ou copie `.env.example` para `.env` na raiz deste projeto.
2. Preencha `POSTGRE_CONNECTION_STRING` com a URL do PostgreSQL.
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

## Servidor

Consulte [server/README.md](server/README.md) para instruções de execução, endpoints e detalhes da aplicação.
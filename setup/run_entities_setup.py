"""Run the entity table setup script against PostgreSQL."""

from pathlib import Path
import os

from dotenv import load_dotenv


def main() -> None:
    try:
        import psycopg
    except ImportError as error:
        raise SystemExit(
            "Missing dependency: install it with 'pip install psycopg[binary]'"
        ) from error

    sql_path = Path(__file__).resolve().parent.parent / "queries" / "entities_setup.sql"
    project_root = sql_path.parent.parent
    load_dotenv(project_root / ".env", override=True)
    connection_string = os.environ.get("POSTGRE_CONNECTION_STRING") or os.environ.get(
        "DATABASE_URL"
    )

    if not connection_string:
        raise SystemExit(
            f"POSTGRE_CONNECTION_STRING was not found in {project_root / '.env'} "
            "or the environment"
        )

    connection_options = psycopg.conninfo.conninfo_to_dict(connection_string)
    for option, variable in (
        ("host", "POSTGRE_HOST"),
        ("port", "POSTGRE_PORT"),
        ("dbname", "POSTGRE_DATABASE"),
        ("user", "POSTGRE_USER"),
    ):
        if os.environ.get(variable):
            connection_options[option] = os.environ[variable]
    connection_string = psycopg.conninfo.make_conninfo(**connection_options)

    try:
        with psycopg.connect(connection_string) as connection:
            connection.execute(sql_path.read_text(encoding="utf-8"))
    except psycopg.Error as error:
        raise SystemExit(f"Could not run {sql_path.name}: {error}") from error

    print(f"Successfully ran {sql_path}")


if __name__ == "__main__":
    main()
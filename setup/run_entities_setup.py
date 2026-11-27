"""Prepare the project's PostgreSQL database.

The scripts in ``queries/`` are executed in this order, inside one transaction:

1. ``entities_setup.sql``: only when the tables do not exist yet, or after
   ``--reset`` drops every project object;
2. ``sample_data.sql``: only with ``--sample-data``;
3. ``migrations.sql``: sequences, views, indexes and constraints;
4. ``operations.sql``: PL/pgSQL functions used by the backend.

Every step is idempotent, so running the setup twice in a row neither fails nor
duplicates data.
"""

from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

from dotenv import load_dotenv

PROJECT_ROOT = Path(__file__).resolve().parent.parent
QUERIES_DIR = PROJECT_ROOT / "queries"

TABLES = (
    "bagagem",
    "passageiro_voo",
    "passageiros",
    "status_voo",
    "voo",
    "manutencao_aeronave",
    "status_aeronave",
    "aeronaves",
    "modelo_aeronave",
    "aeroportos",
)

RESET_SQL = (
    "DROP VIEW IF EXISTS vw_status_atual_voo, vw_status_atual_aeronave CASCADE;\n"
    f"DROP TABLE IF EXISTS {', '.join(TABLES)} CASCADE;\n"
    r"""
DO $$
DECLARE
    f record;
BEGIN
    FOR f IN
        SELECT p.oid::regprocedure AS signature
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = current_schema()
          AND p.proname LIKE 'fn\_%'
    LOOP
        EXECUTE 'DROP FUNCTION IF EXISTS ' || f.signature || ' CASCADE';
    END LOOP;
END
$$;
"""
)


def parse_arguments() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Create or update the project's PostgreSQL schema.",
    )
    parser.add_argument(
        "--reset",
        action="store_true",
        help="drop every project table, view and function before recreating them "
        "(ALL DATA IS LOST)",
    )
    parser.add_argument(
        "--sample-data",
        action="store_true",
        help="load queries/sample_data.sql (existing rows are kept)",
    )
    parser.add_argument(
        "--yes",
        action="store_true",
        help="do not ask for confirmation before --reset",
    )
    return parser.parse_args()


def connection_string() -> str:
    load_dotenv(PROJECT_ROOT / ".env", override=True)
    value = os.environ.get("POSTGRE_CONNECTION_STRING") or os.environ.get("DATABASE_URL")
    if not value:
        raise SystemExit(
            f"POSTGRE_CONNECTION_STRING was not found in {PROJECT_ROOT / '.env'} "
            "or the environment"
        )

    import psycopg

    options = psycopg.conninfo.conninfo_to_dict(value)
    for option, variable in (
        ("host", "POSTGRE_HOST"),
        ("port", "POSTGRE_PORT"),
        ("dbname", "POSTGRE_DATABASE"),
        ("user", "POSTGRE_USER"),
        ("password", "POSTGRE_PASSWORD"),
    ):
        if os.environ.get(variable):
            options[option] = os.environ[variable]
    return psycopg.conninfo.make_conninfo(**options)


def confirm_reset(target: str) -> None:
    if not sys.stdin.isatty():
        raise SystemExit("--reset needs --yes when not running in an interactive terminal")
    answer = input(
        f"--reset drops every project table and its data in {target}. "
        "Type 'yes' to continue: "
    )
    if answer.strip().lower() != "yes":
        raise SystemExit("Setup cancelled.")


def run_script(connection, name: str) -> None:
    path = QUERIES_DIR / name
    connection.execute(path.read_text(encoding="utf-8"))
    print(f"  ran {path.relative_to(PROJECT_ROOT)}")


def main() -> None:
    arguments = parse_arguments()

    try:
        import psycopg
    except ImportError as error:
        raise SystemExit(
            "Missing dependency: install it with 'pip install psycopg[binary]'"
        ) from error

    conninfo = connection_string()
    details = psycopg.conninfo.conninfo_to_dict(conninfo)
    target = f"{details.get('host', 'localhost')}/{details.get('dbname', '')}"

    if arguments.reset and not arguments.yes:
        confirm_reset(target)

    try:
        with psycopg.connect(conninfo) as connection:
            if arguments.reset:
                connection.execute(RESET_SQL)
                print(f"  dropped project objects in {target}")

            schema_exists = connection.execute(
                "SELECT to_regclass('voo') IS NOT NULL"
            ).fetchone()[0]
            if schema_exists:
                print("  tables already exist: skipping entities_setup.sql")
            else:
                run_script(connection, "entities_setup.sql")

            if arguments.sample_data:
                run_script(connection, "sample_data.sql")

            run_script(connection, "migrations.sql")
            run_script(connection, "operations.sql")
    except psycopg.Error as error:
        raise SystemExit(f"Database setup failed (nothing was changed): {error}") from error

    print(f"Database setup finished for {target}")


if __name__ == "__main__":
    main()

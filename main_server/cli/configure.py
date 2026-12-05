import argparse
import getpass
from pathlib import Path

DEFAULT_DATABASES = {
    "DB_SYSTEM": "system",
    "DB_MAIN": "main",
    "DB_PRODUCTS": "products",
    "DB_FLEET": "fleet",
    "DB_WORK": "work",
    "DB_OSP": "osp",
    "DB_FINANCE": "finance",
    "DB_MISCELLANEOUS": "miscellaneous",
    "DB_OBSERVATIONS": "observations",
}


BACKEND_CHOICES = {"mariadb", "sqlite"}


def ask_text(label: str, default: str | None = None) -> str:
    suffix = f" [{default}]" if default else ""
    value = input(f"{label}{suffix}: ").strip()
    if value:
        return value
    if default is not None:
        return default
    return ""


def ask_secret(label: str, default: str | None = None) -> str:
    suffix = " [keep default]" if default else ""
    value = getpass.getpass(f"{label}{suffix}: ").strip()
    if value:
        return value
    if default is not None:
        return default
    return ""


def ask_yes_no(label: str, default: bool = False) -> bool:
    default_text = "Y/n" if default else "y/N"
    value = input(f"{label} [{default_text}]: ").strip().lower()
    if not value:
        return default
    return value in {"y", "yes"}


def build_env_content(values: dict[str, str]) -> str:
    database_lines = "\n".join(
        f"{key}={values[key]}" for key in DEFAULT_DATABASES
    )
    return f"""# MariaDB
DB_HOST={values["DB_HOST"]}
DB_PORT={values["DB_PORT"]}
DB_USER={values["DB_USER"]}
DB_PASSWORD={values["DB_PASSWORD"]}
DB_BACKEND={values["DB_BACKEND"]}
SQLITE_DATA_DIR={values["SQLITE_DATA_DIR"]}

# Database names
{database_lines}

# Python app
APP_NAME={values["APP_NAME"]}
APP_ENV={values["APP_ENV"]}
APP_SECRET_KEY={values["APP_SECRET_KEY"]}
ACCESS_TOKEN_MINUTES={values["ACCESS_TOKEN_MINUTES"]}

# API
API_PREFIX={values["API_PREFIX"]}
"""


def collect_mariadb_settings() -> dict[str, str]:
    values: dict[str, str] = {
        "DB_HOST": ask_text("MariaDB server address", "localhost"),
        "DB_PORT": ask_text("MariaDB port", "3306"),
        "DB_USER": ask_text("Application database user", "1ntdb_app"),
        "DB_PASSWORD": ask_secret("Application database password", "change-me"),
        "DB_BACKEND": "mariadb",
        "SQLITE_DATA_DIR": ask_text("SQLite data directory", "data"),
    }

    print("\nDatabase names")
    for key, default in DEFAULT_DATABASES.items():
        values[key] = ask_text(key, default)

    print("\nApplication settings")
    values["APP_NAME"] = ask_text("Application name", "1ntdb")
    values["APP_ENV"] = ask_text("Application environment", "development")
    values["APP_SECRET_KEY"] = ask_secret("Application secret key", "change-me")
    values["ACCESS_TOKEN_MINUTES"] = ask_text("Access token lifetime in minutes", "120")
    values["API_PREFIX"] = ask_text("API prefix", "/api")
    return values


def collect_sqlite_settings() -> dict[str, str]:
    values: dict[str, str] = {
        "DB_HOST": "localhost",
        "DB_PORT": "3306",
        "DB_USER": "1ntdb_app",
        "DB_PASSWORD": "change-me",
        "DB_BACKEND": "sqlite",
        "SQLITE_DATA_DIR": ask_text("SQLite data directory", "data"),
    }

    print("\nDatabase names")
    for key, default in DEFAULT_DATABASES.items():
        values[key] = ask_text(key, default)

    print("\nApplication settings")
    values["APP_NAME"] = ask_text("Application name", "1ntdb")
    values["APP_ENV"] = ask_text("Application environment", "development")
    values["APP_SECRET_KEY"] = ask_secret("Application secret key", "change-me")
    values["ACCESS_TOKEN_MINUTES"] = ask_text("Access token lifetime in minutes", "120")
    values["API_PREFIX"] = ask_text("API prefix", "/api")
    return values


def write_env_file(output_path: Path, content: str, force: bool = False) -> bool:
    if output_path.exists() and not force:
        overwrite = ask_yes_no(f"{output_path} already exists. Overwrite it?", False)
        if not overwrite:
            return False

    output_path.write_text(content, encoding="utf-8")
    return True


def configure_mariadb(output_path: Path, force: bool = False) -> bool:
    values = collect_mariadb_settings()
    content = build_env_content(values)
    written = write_env_file(output_path, content, force=force)

    if written:
        print(f"\nWrote local settings to {output_path}")
        print("Password and secret values were written to the file but not printed here.")
    else:
        print("\nNo file was written.")

    return written


def configure_sqlite(output_path: Path, force: bool = False) -> bool:
    values = collect_sqlite_settings()
    content = build_env_content(values)
    written = write_env_file(output_path, content, force=force)

    if written:
        print(f"\nWrote local SQLite settings to {output_path}")
        print("SQLite database files will be created under the configured data directory.")
    else:
        print("\nNo file was written.")

    return written


def main() -> None:
    parser = argparse.ArgumentParser(prog="1ntdb-configure")
    parser.add_argument(
        "backend",
        nargs="?",
        choices=sorted(BACKEND_CHOICES),
        default="mariadb",
        help="Database backend to configure.",
    )
    parser.add_argument("--output", default=".env", help="Output env file path.")
    parser.add_argument("--force", action="store_true", help="Overwrite without asking.")
    args = parser.parse_args()

    if args.backend == "sqlite":
        configure_sqlite(Path(args.output), force=args.force)
    else:
        configure_mariadb(Path(args.output), force=args.force)


if __name__ == "__main__":
    main()

import argparse
import getpass
import re
import secrets
from tempfile import NamedTemporaryFile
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


def ask_text(label: str, default: str) -> str:
    while True:
        value = input(f"{label} [{default}]: ").strip() or default
        if safe_value(value):
            return value


def safe_value(value: str) -> bool:
    if any(token in value for token in ("\r", "\n", "\x00", "${")):
        print("Use a single line without environment variable expansions.")
        return False
    return True


def ask_choice(label: str, options: tuple[str, ...]) -> str:
    while True:
        choice = input(f"{label} [{' / '.join(options)}] ({options[0]}): ").strip().lower() or options[0]
        if choice in options:
            return choice
        print("Choose one of the listed options.")


def ask_yes_no(label: str, default: bool = False) -> bool:
    while True:
        answer = input(f"{label} [{'Y/n' if default else 'y/N'}]: ").strip().lower()
        if not answer:
            return default
        if answer in {"yes", "y", "no", "n"}:
            return answer in {"yes", "y"}
        print("Enter yes or no.")


def ask_password() -> str:
    while True:
        password = getpass.getpass("Choose an initial password (at least 14 characters): ")
        if len(password.strip()) < 14 or len(password.encode("utf-8")) > 72:
            print("Use at least 14 characters and at most 72 UTF-8 bytes.")
        elif safe_value(password):
            if password == getpass.getpass("Enter the password again: "):
                return password
            print("The passwords did not match.")


def ask_mariadb_settings() -> dict[str, str]:
    host = ask_text("MariaDB host", "localhost")
    while True:
        port = ask_text("MariaDB port", "3306")
        if re.fullmatch(r"[0-9]{1,5}", port) and 1 <= int(port) <= 65535:
            break
        print("Enter a port between 1 and 65535.")
    user = ask_text("MariaDB application user", "1ntdb_app")
    while True:
        password = getpass.getpass("MariaDB application password: ")
        if password.strip() and password != "change-me" and safe_value(password):
            break
        print("Enter the password for your provisioned application account.")
    return {"DB_HOST": host, "DB_PORT": port, "DB_USER": user, "DB_PASSWORD": password}


def env_value(value: str) -> str:
    if not value or re.fullmatch(r"[\w./:@-]+", value):
        return value
    escaped = value.replace("\\", "\\\\").replace('"', '\\"')
    return f'"{escaped}"'


def build_env_content(values: dict[str, str]) -> str:
    return "".join(f"{key}={env_value(value)}\n" for key, value in values.items())


def write_env_file(output_path: Path, content: str) -> None:
    # Only replace the previous configuration after all prompts and writes succeed.
    temporary = None
    try:
        with NamedTemporaryFile(
            "w", prefix=".env.", dir=output_path.parent, encoding="utf-8", delete=False
        ) as handle:
            temporary = Path(handle.name)
            handle.write(content)
        temporary.replace(output_path)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


def configure(output_path: Path, force: bool = False, *, backend: str | None = None) -> bool:
    if output_path.exists() and not force:
        if not ask_yes_no("Replace the existing settings, including the signing key and any LAN settings?"):
            print("Kept the existing configuration.")
            return False

    print("1ntdb first setup. This wizard does not erase or convert databases.")
    advanced = backend is not None
    backend = backend or ask_choice("Database backend", ("sqlite", "mariadb"))
    if backend not in BACKEND_CHOICES:
        raise ValueError("Unsupported database backend.")
    values = {"DB_BACKEND": backend}
    if backend == "mariadb":
        values.update(ask_mariadb_settings())
    else:
        values["SQLITE_DATA_DIR"] = ask_text("SQLite data directory", "data")
    values.update(DEFAULT_DATABASES)
    if advanced:
        for key, default in DEFAULT_DATABASES.items():
            while True:
                database = ask_text(key, default)
                if re.fullmatch(r"[A-Za-z0-9_]{1,64}", database):
                    values[key] = database
                    break
                print("Use letters, digits or underscores for the database name.")

    print("Standard assigns the supplied four-digit prefixes. Empty leaves numbering to you.")
    values["PREFIX_PRESET"] = ask_choice("New prefix registry", ("standard", "empty"))
    library = ask_yes_no("Load the built-in product categories and subcategories?", default=True)
    values["PRODUCT_CATEGORY_PRESET"] = "standard" if library else "empty"
    if values["PREFIX_PRESET"] == "empty":
        print("Register prefixes before creating records that need a 1NT-ID.")
        if library:
            print("Product groups will be available without assigned prefix numbers.")

    while True:
        username = ask_text("Initial username", "user")
        if len(username) <= 100:
            break
        print("Use at most 100 characters.")
    values.update({
        "APP_NAME": "1ntdb", "APP_ENV": "local", "APP_SECRET_KEY": secrets.token_urlsafe(48),
        "ACCESS_TOKEN_MINUTES": "120", "INITIAL_ADMIN_USERNAME": username,
        "INITIAL_ADMIN_PASSWORD": ask_password(),
        "WEB_HOST": "127.0.0.1", "WEB_PORT": "8000", "WEB_CERT_FILE": "", "WEB_KEY_FILE": "",
    })
    write_env_file(output_path, build_env_content(values))
    print("Saved local settings. Keep the file private and out of version control.")
    if backend == "mariadb":
        print('Install with python -m pip install -e ".[mariadb]" and prepare the databases as described in sql/README.md.')
    else:
        print("Install with python -m pip install -e .")
    print("Run python run_web.py to start the application. Clear INITIAL_ADMIN_PASSWORD after first sign-in.")
    return True


def configure_mariadb(output_path: Path, force: bool = False) -> bool:
    return configure(output_path, force, backend="mariadb")


def configure_sqlite(output_path: Path, force: bool = False) -> bool:
    return configure(output_path, force, backend="sqlite")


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

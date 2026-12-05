#|==============================================================|#
# IntSPstudio
# Thank you for using this project!
# ID: 220003001
#|==============================================================|#

from __future__ import annotations

from getpass import getpass
from pathlib import Path
import secrets
import sys


ENV_PATH = Path(__file__).resolve().parent / ".env"


def env_value(value: str) -> str:
    escaped = value.replace("\\", "\\\\").replace('"', '\\"')
    return f'"{escaped}"'


def main() -> int:
    if ENV_PATH.exists():
        answer = input(".env already exists. Replace it? [y/N] ").strip().lower()
        if answer != "y":
            print("Kept the existing .env file.")
            return 0

    username = input("Initial username [user]: ").strip() or "user"
    if len(username) > 100:
        print("Username must be 100 characters or fewer.", file=sys.stderr)
        return 2

    while True:
        password = getpass("Choose an initial password (at least 14 characters): ")
        if len(password) < 14:
            print("Use at least 14 characters.")
            continue
        confirm = getpass("Enter the password again: ")
        if password == confirm:
            break
        print("The passwords did not match. Try again.")

    values = [
        "APP_NAME=1ntdb",
        "APP_ENV=local",
        f"APP_SECRET_KEY={secrets.token_urlsafe(48)}",
        "ACCESS_TOKEN_MINUTES=120",
        f"INITIAL_ADMIN_USERNAME={env_value(username)}",
        f"INITIAL_ADMIN_PASSWORD={env_value(password)}",
        "WEB_HOST=127.0.0.1",
        "WEB_PORT=8000",
        "WEB_CERT_FILE=",
        "WEB_KEY_FILE=",
        "DB_BACKEND=sqlite",
        "SQLITE_DATA_DIR=data",
    ]
    ENV_PATH.write_text("\n".join(values) + "\n", encoding="utf-8")
    print("Created .env. It contains local credentials and must not be shared or committed.")
    print("The initial account will be created the first time the app starts.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

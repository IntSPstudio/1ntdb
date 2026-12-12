# 1ntdb 0.1.1 server

This source release includes the web interface, API and CLI. It contains no local databases, account credentials or TLS keys. Use Python 3.11 or newer. Installing dependencies requires a package source.

## Changes in 0.1.1

- Choose SQLite or MariaDB, prefix numbering and product categories during setup.
- Products support multiple bilingual subcategories, deposits, properties and nutrition data. The mobile picker closes after selection.
- The Portal subcategory registry uses the available width. Open an entry to edit its English and Finnish names or remove it.

## Upgrade from 0.1.0 on SQLite

1. Stop the old server. Keep a private backup of the installation, including `.env`, the complete SQLite directory and `private-data/`. Keep the old program separate.
2. Extract this release to a new folder. Copy the saved configuration, database directory and any TLS files into it. Check paths in `.env`, especially an absolute `SQLITE_DATA_DIR`. Test with a copy of the databases first.
3. Skip `config.py` to preserve your signing key, login and network settings. Keep the existing prefixes. Add `PRODUCT_CATEGORY_PRESET=standard` for the supplied category library or `PRODUCT_CATEGORY_PRESET=empty` to skip automatic additions. Without this setting, only groups with matching registered prefixes load when the registry opens.
4. Create a fresh virtual environment, install dependencies and start the server as below. SQLite applies schema updates on first use. Check your login, existing records and numbering before retiring your backup. To roll back, restore the original software and its matching backup together.

## New installation on Windows

Extract the ZIP first. Open PowerShell in the folder containing `config.py`. Use an installed Python 3.11 or newer in place of `-3.11` if needed.

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe config.py
```

The wizard runs with the Python standard library. Press Enter to accept a default.

- **Database** defaults to SQLite with files under `data/`. For MariaDB, supply the host, port and a provisioned application account. Switching engines does not transfer data.
- **Prefixes** default to `standard`. Choose `empty` to assign your own four-digit prefixes. This choice applies once to a new registry.
- **Product categories and subcategories** default to yes. One choice covers 37 classes and 476 subcategories with English and Finnish labels. No skips automatic installation. Existing groups are preserved.
- **Initial account** defaults to username `user`. Choose a password of at least 14 characters and at most 72 UTF-8 bytes. The wizard generates a private signing key and saves local settings in `.env`. Replacing the configuration resets local settings and does not reset an existing account.

| Prefixes | Product library | New installation                                 |
| -------- | --------------- | ------------------------------------------------ |
| Standard | Yes             | Supplied prefixes and numbered product groups    |
| Standard | No              | Supplied prefixes and an empty category registry |
| Empty    | Yes             | Unnumbered groups ready for custom prefixes      |
| Empty    | No              | Both registries start empty                      |

A standard prefix registry still supplies its product type codes in product forms when the category library is skipped. Subcategories can then be added manually.

### SQLite

```powershell
.\.venv\Scripts\python.exe -m pip install -e .
.\.venv\Scripts\python.exe run_web.py
```

### MariaDB preview

Provision the databases and grants following [SQL setup](sql/README.md) before starting the application. Review account passwords in a private copy of the grants template. Use the same application credentials in the wizard. Schema creation and data conversion are manual. The wizard and connector arguments were tested with a simulated driver. A live MariaDB installation has not been verified for this release.

```powershell
.\.venv\Scripts\python.exe -m pip install -e ".[mariadb]"
.\.venv\Scripts\python.exe run_web.py
```

On Linux or macOS run `python3 -m venv .venv` and use `.venv/bin/python` for the remaining commands. Always start from the installation directory.

## First sign-in

Open <http://127.0.0.1:8000>. The server creates the initial account only if the users table is empty. After successful sign-in, clear the value of `INITIAL_ADMIN_PASSWORD` in `.env` and restart. Keep the signing key unchanged. Keep settings, databases, backups and private keys private.

An empty prefix registry requires you to assign prefixes before creating records with a 1NT-ID. For example, on a fresh empty registry these commands register the general product type and link the supplied food and drinks group to 0550.

```powershell
.\.venv\Scripts\1ntdb.exe prefix add 3000 product products products
.\.venv\Scripts\1ntdb.exe prefix add 0550 food_and_drinks products products
.\.venv\Scripts\1ntdb.exe prefix list
```

See [the prefix registry](docs/PREFIX_REGISTRY.md) for other record types and reserved ranges.

## Home network access

Localhost is the default. For encrypted home-network access, create a local CA and HTTPS server certificate after setup:

```powershell
.\.venv\Scripts\python.exe -m cli.setup_lan_cert --ip <PC-LAN-IP> --hostname <PC-NAME>
```

Copy the generated public `private-data/tls/1ntdb-local-ca.crt` to each device and install it as a trusted CA. Keep all `.key` files on the PC. Set `WEB_HOST=0.0.0.0`, `WEB_CERT_FILE=private-data/tls/1ntdb-server.crt`, and `WEB_KEY_FILE=private-data/tls/1ntdb-server.key` in `.env`, then restart. Allow port 8000 only from the local subnet on the Private firewall profile. Do not configure router port forwarding.

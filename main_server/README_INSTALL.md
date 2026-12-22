# 1ntdb Server 0.1.2

This source release includes the Portal, API, CLI and base schemas for SQLite and MariaDB. It contains no add-on packages, preloaded maps, address index, accounts or local settings. The shared Portal host and OSP database schema are part of Core. Python 3.11 or newer is required. Installing packages contacts your configured package index. Keep this folder outside public web directories and cloud sync.

## Choose a setup

- **SQLite** is the default for a single installation. Start with the Windows or Linux steps. The application creates its own databases.
- **MariaDB** can run on the application computer or a separate Linux host. Prepare the server before running the wizard. See [SQL setup](sql/README.md) and [MariaDB verification](docs/MARIADB_AUDIT.md).
- **Existing installation** including 0.1.1 users should read the upgrade section before starting the new code. Changing the backend does not transfer records.

## Windows installation

Extract the ZIP. Open PowerShell in the extracted folder containing `config.py`. Install 64-bit Python with the Python launcher. Replace `-3.11` with your installed version if necessary.

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe config.py
```

Choose the backend in the wizard. Run **only one** installation command.

| Backend | PowerShell |
| --- | --- |
| SQLite | `.\.venv\Scripts\python.exe -m pip install -e .` |
| MariaDB | `.\.venv\Scripts\python.exe -m pip install -e ".[mariadb]"` |

Start the server and keep the window open.

```powershell
.\.venv\Scripts\python.exe run_web.py
```

In a second PowerShell window in the same folder, check the API and CLI.

```powershell
Invoke-RestMethod http://127.0.0.1:8000/api/health
.\.venv\Scripts\1ntdb.exe prefix list
```

## Linux installation

These commands target Debian, Ubuntu and Linux Mint with Python 3.11 or newer. Use a regular account. For the service example, extract the package to `~/1ntdb-server-0.1.2`. Start in the directory containing the ZIP.

```bash
sudo apt update
sudo apt install python3 python3-venv python3-pip unzip curl
python3 --version
umask 077
unzip 1ntdb-server-0.1.2.zip -d "$HOME"
cd "$HOME/1ntdb-server-0.1.2"
python3 -m venv .venv
```

For MariaDB, also install the connector build dependencies on the application machine. Prepare the database as described below. Skip this step for SQLite.

```bash
sudo apt install build-essential python3-dev libmariadb-dev pkg-config
```

Run the wizard and restrict access to its settings.

```bash
.venv/bin/python config.py
chmod 600 .env
```

Run **only one** installation command.

| Backend | Shell |
| --- | --- |
| SQLite | `.venv/bin/python -m pip install -e .` |
| MariaDB | `.venv/bin/python -m pip install -e ".[mariadb]"` |

Start the server in the foreground.

```bash
.venv/bin/python run_web.py
```

In a second terminal, check the API and CLI.

```bash
cd "$HOME/1ntdb-server-0.1.2"
curl -fsS http://127.0.0.1:8000/api/health
.venv/bin/1ntdb prefix list
```

For a headless Linux server, run `ssh -N -L 127.0.0.1:18000:127.0.0.1:8000 linuxuser@server` on your workstation. Replace the SSH login and hostname. Leave it open and visit <http://127.0.0.1:18000> on the workstation.

## Preparing MariaDB

On a new Debian, Ubuntu or Linux Mint database host, install MariaDB and start it.

```bash
sudo apt install mariadb-server mariadb-client
sudo systemctl enable --now mariadb
sudo systemctl is-active mariadb
```

On Windows with a local database, install MariaDB Server and its command-line client first. Use a dedicated test instance if other applications already use database names such as `main` or `system`.

1. Copy the `sql` folder to the database host if needed. Follow [SQL setup](sql/README.md) from its parent directory. Use `sudo mariadb` on Linux or `mariadb -u root -p` on Windows. Create the databases and all nine schemas before the grants.
2. Edit a private copy of `01_create_users_and_grants.sql`. Replace all placeholder passwords and remove unused users and grants. On Linux use `'1ntdb_app'@'127.0.0.1'` throughout the private copy for local TCP or an SSH tunnel. The template uses `localhost`, which on Linux matches Unix socket connections. See [MariaDB account names](https://mariadb.com/docs/server/reference/sql-statements/account-management-sql-statements/create-user).
3. From the database host verify TCP login with `mariadb -h 127.0.0.1 -P 3306 -u 1ntdb_app -p`. Run `SELECT CURRENT_USER();` and `SHOW DATABASES;`, then `exit`. Check the nine application databases. Keep credentials and grant output private.
4. In the application wizard select `mariadb`. For a local server use host `127.0.0.1`, port `3306`, the application user and its database password. The Portal account is separate. Never run the application as the database administrator.

### Separate database machine over SSH

The Linux database can keep listening on `127.0.0.1:3306`. From the application machine, replace `linuxuser@server` with the normal SSH destination, verify the host key and keep this terminal open.

```text
ssh -N -o ExitOnForwardFailure=yes -L 127.0.0.1:3307:127.0.0.1:3306 linuxuser@server
```

Choose host `127.0.0.1` and port `3307` in the wizard. Start the tunnel before the application on each restart. The systemd example below does not start a tunnel. No inbound MariaDB port is required on the LAN. See [OpenSSH local forwarding](https://man.openbsd.org/ssh).

## Wizard choices and first sign-in

The wizard runs with the Python standard library. Press Enter to accept a default.

- **Database** defaults to SQLite with files under `data/`. For MariaDB, supply the host, port and a provisioned application account. Switching engines does not transfer data.
- **Prefixes** default to `standard`. Choose `empty` to assign your own four-digit prefixes. This choice applies once to a new registry.
- **Product categories and subcategories** default to yes. One choice covers 38 classes and 492 subcategories with English and Finnish labels. Choose No to skip automatic installation. Existing groups are preserved.
- **Initial account** defaults to username `user`. Choose a password of at least 14 characters and at most 72 UTF-8 bytes. The wizard generates a private signing key and saves local settings in `.env`. Replacing the configuration resets local settings and does not reset an existing account.

| Prefixes | Product library | New installation |
| --- | --- | --- |
| Standard | Yes | Supplied prefixes and numbered product groups |
| Standard | No | Supplied prefixes and an empty category registry |
| Empty | Yes | Unnumbered groups ready for custom prefixes |
| Empty | No | Both registries start empty |

A standard prefix registry still supplies its product type codes in product forms when the category library is skipped. Subcategories can then be added manually.

Open <http://127.0.0.1:8000>. The server creates the initial account only if the users table is empty. After successful sign-in, clear the value of `INITIAL_ADMIN_PASSWORD` in `.env` and restart. Keep the signing key unchanged. Keep settings, databases, backups and private keys private.

An empty prefix registry requires you to assign prefixes before creating records with a 1NT-ID. For example, on a fresh empty registry these commands register the general product type and link the supplied food and drinks group to 0550.

```powershell
.\.venv\Scripts\1ntdb.exe prefix add 3000 product products products
.\.venv\Scripts\1ntdb.exe prefix add 0550 food_and_drinks products products
.\.venv\Scripts\1ntdb.exe prefix list
```

See [the prefix registry](docs/PREFIX_REGISTRY.md) for other record types and reserved ranges.

## Linux automatic startup and logs

After testing manually, stop the foreground process with Ctrl+C. For a local database, create `~/.config/systemd/user/1ntdb.service` as the same regular user who installed the app. Create the directory with `mkdir -p ~/.config/systemd/user`. Adjust both paths if you chose a different directory.

```ini
[Unit]
Description=1ntdb Server
StartLimitIntervalSec=120
StartLimitBurst=5

[Service]
Type=simple
WorkingDirectory=%h/1ntdb-server-0.1.2
ExecStart=%h/1ntdb-server-0.1.2/.venv/bin/python run_web.py
Restart=on-failure
RestartSec=10
UMask=0077

[Install]
WantedBy=default.target
```

```bash
systemctl --user daemon-reload
systemctl --user enable --now 1ntdb
systemctl --user status 1ntdb
journalctl --user -u 1ntdb -n 50 --no-pager
```

For startup before login, enable lingering for this account with `sudo loginctl enable-linger "$USER"`. Use `systemctl --user stop 1ntdb` before maintenance and `systemctl --user restart 1ntdb` after settings changes. To remove autostart, use `systemctl --user disable --now 1ntdb`. Review logs privately. See [systemd services](https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html).

## Backup, upgrade from 0.1.1 and recovery

1. Stop all application and CLI writes. Keep the old installation intact. Make a private, dated backup of `.env`, `private-data/`, any external file bank and TLS files. Keep the backup on separate protected storage. Test restoration in a separate location.
2. **SQLite** — copy the entire directory configured by `SQLITE_DATA_DIR`, including any sidecar files, while stopped. Restore the complete copy to a new directory. Check absolute paths in `.env` before testing so the new version uses the copy. SQLite applies schema updates on first use.
3. **MariaDB** — take a dump with a backup-capable account on the database server. Use a new private destination for every backup. With default database names, run the command below in a private directory. On Linux with local administrator socket authentication, replace `mariadb-dump -u root -p` with `sudo mariadb-dump`. Verify success and file size. Restore only on an isolated instance by running `SOURCE /absolute/path/1ntdb-backup.sql;` in the MariaDB client. The dump contains private records and may replace existing tables. See [mariadb-dump](https://mariadb.com/docs/server/clients-and-utilities/backup-restore-and-import-clients/mariadb-dump).

```text
mariadb-dump -u root -p --single-transaction --result-file=1ntdb-backup.sql --databases system main products fleet work osp finance miscellaneous observations
```

4. Extract 0.1.2 separately. Copy the saved configuration and data into place. Keep your signing key and prefixes. Skip `config.py`. Create a fresh virtual environment and run the matching install command. Do not copy a virtual environment between machines.
5. For an existing MariaDB installation, compare the numbered base schemas with the restored copy. Apply missing changes on the copy first, including the system schema. Check the eleven table-specific grants in [SQL setup](sql/README.md). Apply only missing grants to the actual account. Schema upgrades are manual. Do not blindly replay an entire schema or recreate users on a live installation.
6. Verify login, prefixes, existing records, attachments and one disposable edit. Update the service paths and reload systemd if applicable. To roll back, stop the new version and restore the old program, matching database backup, configuration and files together.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| MariaDB driver is not installed | Run the MariaDB installation command with the same virtual environment used to launch the server. Verify with `python -c "import mariadb"` using that interpreter. For build errors check [Connector/Python prerequisites](https://mariadb.com/docs/connectors/mariadb-connector-python/install). |
| Connection refused | Check the database service, host, port and SSH terminal. |
| Access denied or DELETE denied | Check the matched account with `SELECT CURRENT_USER();` and compare the grants with the template. |
| Unexpected empty database | Stop the server. Check the working directory, `.env`, environment overrides and absolute data paths. |
| Port already in use | Stop the duplicate process or change `WEB_PORT` in `.env` and adjust the URLs. |

## Home network access

Localhost is the default. For encrypted home-network access, create a local CA and HTTPS server certificate after setup:

```powershell
.\.venv\Scripts\python.exe -m cli.setup_lan_cert --ip <PC-LAN-IP> --hostname <PC-NAME>
```

On Linux use `.venv/bin/python -m cli.setup_lan_cert --ip <PC-LAN-IP> --hostname <PC-NAME>` with your own IP and hostname. Copy the generated public `private-data/tls/1ntdb-local-ca.crt` to each device and install it as a trusted CA. Keep all `.key` files on the PC. Set `WEB_HOST=0.0.0.0`, `WEB_CERT_FILE=private-data/tls/1ntdb-server.crt`, and `WEB_KEY_FILE=private-data/tls/1ntdb-server.key` in `.env`, then restart. Allow port 8000 only from the local subnet on the Windows Private firewall profile or the corresponding Linux firewall rule. Do not configure router port forwarding.

## Optional local Finland street map

The map starts off. To enable it, an administrator can use Settings →
System → Map → Local only. Open the map through Portal search with
`9030-1008`. The external mode is optional and requires separate confirmation
before the browser contacts OpenStreetMap. Turn map off for everyone
disables both location and tile requests. Already open views check the
switch every ten seconds.

Store the [Geofabrik Finland Shortbread 1.0 MBTiles archive](https://download.geofabrik.de/europe/finland/finland-shortbread-1.0.mbtiles)
at `private-data/maps/finland-shortbread-1.0.mbtiles` relative to the
server working directory, or set `FINLAND_MAP_FILE` to an absolute file path.
Copy an existing archive to an offline server if preferred. The archive is
not included in releases. Keep it outside the static web directory. Give
the application read access. Downloading from Geofabrik discloses the
client IP and chosen region. No download or update runs automatically.

For manual updates, finish downloading to a separate file and verify it
with SQLite `PRAGMA quick_check` before replacing the archive while the
server is stopped. Keep the existing file until the new one is verified.
After starting the server, check the installed status in System → Map.
Without an archive the release shows location markers on a blank background. There is no
automatic fallback to external tiles.

Map data © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright),
distributed by Geofabrik.

## Optional local Finnish address lookup

The address lookup uses a separate SQLite file outside the web root.
Copy a verified index to `private-data/maps/finland-addresses.sqlite`
relative to the server working directory, or set `FINLAND_ADDRESS_FILE`
to a local path. Grant the application read access. No OSM import tools
are needed at runtime.

To build a new index on a separate machine, obtain the
[Geofabrik Finland OSM PBF](https://download.geofabrik.de/europe/finland-latest.osm.pbf).
The download discloses your IP address and chosen country to the provider.
Install the optional osmium package in the build environment. The importer
reads local files only. Run these commands from the project root.

```text
python -m pip install osmium==4.4.0
python -m scripts.build_finland_addresses private-data/maps/finland-latest.osm.pbf private-data/maps/finland-addresses.sqlite
```

The importer indexes tagged address nodes and estimates coordinates for
closed building outlines. Coverage depends on OSM tags. It skips addresses
without a street or house number and does not infer missing numbers. For
updates, choose a new output name. After verification, switch files with
the server stopped. Keep the PBF, index and partial files out of releases.
Address data © OpenStreetMap contributors, ODbL 1.0, via Geofabrik.

For an existing MariaDB installation, apply the current system base schema
before deployment. In Settings → System → Map, select Local only, then
Enable local address lookup. Open Addresses (9030-1300), edit an address
and choose Find coordinates. The map master switch also disables lookup.

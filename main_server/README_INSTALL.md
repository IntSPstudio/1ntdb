# | SECURITY |======================================================|#

This is a clean application package. It does not include database contents, account credentials, or TLS private keys.

# | Requirements |==================================================|#

- Windows 10/11 or another supported Python platform
- Python 3.11 or newer
- Internet access for the initial Python dependency installation

## | First setup on Windows |=======================================|#

Open PowerShell in this folder and run:

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python config.py
python -m pip install --upgrade pip
python -m pip install -e .
python run_web.py
```

If PowerShell blocks virtual-environment activation, run the environment's Python directly instead:

```powershell
.\.venv\Scripts\python.exe config.py
.\.venv\Scripts\python.exe -m pip install -e .
.\.venv\Scripts\python.exe run_web.py
```

Open <http://127.0.0.1:8000>. The first app start creates the initial user. The password is stored in `.env` for first-run provisioning and as a bcrypt hash in the local `data/system.db` database. Keep both files private.

On Linux or macOS, use `python3 -m venv .venv`, `source .venv/bin/activate`, then the same `python config.py`, pip-install, and `python run_web.py` steps.

This 0.1.0 concept release supports SQLite. Keep `DB_BACKEND=sqlite`. The app creates its databases locally on first use.


## | Home network access |==========================================|#

Localhost is the default. For encrypted home-network access, create a local CA and HTTPS server certificate after setup:

```powershell
python -m cli.setup_lan_cert --ip <PC-LAN-IP> --hostname <PC-NAME>
```

Copy the generated public `private-data/tls/1ntdb-local-ca.crt` to each device and install it as a trusted CA. Keep all `.key` files on the PC. Set `WEB_HOST=0.0.0.0`, `WEB_CERT_FILE=private-data/tls/1ntdb-server.crt`, and `WEB_KEY_FILE=private-data/tls/1ntdb-server.key` in `.env`, then restart. Allow port 8000 only from the local subnet on the Private firewall profile. Do not configure router port forwarding.

## | Moving the app to another computer |===========================|#

This package deliberately starts with an empty local database. Run `config.py` and the setup steps on the destination. Moving existing personal data is a separate backup and restore operation; do not copy the release package as a substitute for a database backup.

The `.env`, `data/`, `private-data/`, virtual environment, and exported backups are local-only and must not be committed to GitHub.
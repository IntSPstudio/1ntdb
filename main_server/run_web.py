#|==============================================================|#
# IntSPstudio
# Thank you for using this project!
# ID: 220003001
#|==============================================================|#

import uvicorn
from pyintapi.core.settings import get_settings

if __name__ == "__main__":
    settings = get_settings()
    host_is_local = settings.web_host.lower() in {"127.0.0.1", "localhost", "::1"}
    if not host_is_local and not (settings.web_cert_file and settings.web_key_file):
        raise SystemExit("LAN binding requires WEB_CERT_FILE and WEB_KEY_FILE so login credentials are encrypted.")
    uvicorn.run(
        "pyintapi.main:app",
        host=settings.web_host,
        port=settings.web_port,
        ssl_certfile=settings.web_cert_file or None,
        ssl_keyfile=settings.web_key_file or None,
        reload=False,
    )

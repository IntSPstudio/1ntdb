#|==============================================================|#
# IntSPstudio
# Thank you for using this project!
# ID: 220003001
#|==============================================================|#

from pathlib import Path
from cli.configure import configure

def main(directory: Path = Path(__file__).resolve().parent) -> int:
    try:
        configure(directory / ".env")
    except (KeyboardInterrupt, EOFError):
        print("\nSetup cancelled.")
        return 1
    return 0

if __name__ == "__main__":
    raise SystemExit(main())

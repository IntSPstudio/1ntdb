import hashlib
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

from pyintapi.core.settings import get_settings
from pyintapi.models.file_bank import DocumentTarget, Folder, ReceiptDraft, ReceiptInput
from pyintdb.repositories import file_bank as repo
from pyintdb.repositories.prefix_repository import MissingPrefix, PrefixRepository
from pyintdb.repositories.product_repository import ProductRepository

MAX_BYTES = 25 * 1024 * 1024
MIMES = {
    "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png",
    "image/heic": "heic", "image/heif": "heif", "image/avif": "avif", "image/webp": "webp",
}


class InvalidFile(ValueError):
    pass


def _prefix(entity):
    try:
        return PrefixRepository().entity_prefix(entity)
    except MissingPrefix:
        return None


def _root():
    root = Path(get_settings().file_bank_dir).resolve()
    public = (Path(__file__).resolve().parents[2] / "frontend").resolve()
    if root.is_relative_to(public) or public.is_relative_to(root):
        raise InvalidFile("Configure a private file bank directory.")
    return root


def file_type(data: bytes):
    if data.startswith(b"%PDF-") and b"%%EOF" in data[-2048:]:
        return "application/pdf"
    # Motion photos may append video and metadata after the JPEG end marker.
    if data.startswith(b"\xff\xd8\xff") and data.find(b"\xff\xd9", 3) >= 0:
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n") and data[12:16] == b"IHDR" and data[-8:-4] == b"IEND":
        return "image/png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP" and data[12:16] in (b"VP8 ", b"VP8L", b"VP8X"):
        return "image/webp"
    if data[4:8] == b"ftyp":
        end = int.from_bytes(data[:4], "big")
        if 16 <= end <= min(4096, len(data)) and end % 4 == 0:
            major = data[8:12]
            brands = {data[i:i+4] for i in range(16, end, 4)} | {major}
            if major in (b"avif", b"avis"):
                return "image/avif"
            if major in (b"heic", b"heix", b"hevc", b"hevx"):
                return "image/heic"
            if major in (b"mif1", b"msf1"):
                if brands & {b"avif", b"avis"}:
                    return "image/avif"
                return "image/heif"
    raise InvalidFile("File format not recognized. Choose PDF, JPEG, PNG, HEIC, HEIF, AVIF or WebP.")


def store(user_id: int, folder: Folder, data: bytes, label: str = ""):
    if not data:
        raise InvalidFile("The file is empty. Take the photo again or select it from the gallery.")
    if len(data) > MAX_BYTES:
        raise InvalidFile("Choose a file up to 25 MiB.")
    mime = file_type(data)
    digest = hashlib.sha256(data).hexdigest()
    existing = repo.documents(user_id, digest=digest)
    if existing:
        return dict(existing[0], duplicate=True)
    root = _root()
    now = datetime.now(timezone.utc)
    key = f"{folder}/{now:%Y/%m}/{uuid4().hex}.{MIMES[mime]}"
    path = (root / key).resolve()
    if not path.is_relative_to(root):
        raise InvalidFile("Invalid file directory.")
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    title = " ".join(label.split()) or f"{MIMES[mime].upper()} {now:%Y-%m-%d %H%M} {digest[:6]}"
    if len(title) > 255 or not title.isprintable():
        raise InvalidFile("Invalid file title.")
    handle = path.open("xb")
    try:
        with handle as out:
            out.write(data)
        doc_id = repo.register(user_id,title,folder,key,mime,len(data),digest)
    except Exception:
        path.unlink(missing_ok=True)
        existing = repo.documents(user_id, digest=digest)
        if existing:
            return dict(existing[0], duplicate=True)
        raise
    return repo.documents(user_id, document_id=doc_id)[0]


def content(user_id: int, doc_id: int):
    row = repo.storage_info(user_id,doc_id)
    if not row:
        return None
    root = _root()
    path = (root / row["file_path"]).resolve()
    if not path.is_relative_to(root) or not path.is_file() or path.stat().st_size > MAX_BYTES:
        return None
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != row["sha256"] or file_type(data) != row["mime_type"]:
        return None
    return data,row["mime_type"]


def files(user_id):
    prefix = _prefix("document")
    docs = {d["id"]:dict(d,targets=[],ref=f"{prefix}-{d['id']}" if prefix else None)
            for d in repo.documents(user_id)}
    if prefix:
        for target in repo.targets(user_id,prefix):
            if target["document_id"] in docs:
                docs[target["document_id"]]["targets"].append(target["target_ref"])
    return list(docs.values())


def link_document(user_id: int, doc_id: int, data: DocumentTarget):
    if not repo.storage_info(user_id,doc_id):
        raise repo.LinkConflict
    prefixes = PrefixRepository()
    if data.kind == "project":
        if not repo.project_name(user_id,data.target_id):
            raise repo.LinkConflict
        target_prefix = prefixes.entity_prefix("project")
    else:
        product = ProductRepository().get_by_id(data.target_id)
        if not product:
            raise repo.LinkConflict
        target_prefix = product.get("issued_prefix") or prefixes.product_prefix()
    target = f"{target_prefix}-{data.target_id}"
    repo.link_document(f"{prefixes.entity_prefix('document')}-{doc_id}",data.kind,target)
    return {"target_ref":target}


def receipts(user_id):
    prefix = _prefix("receipt")
    rows = repo.receipts(user_id)
    for row in rows:
        row["ref"] = f"{prefix}-{row['id']}" if prefix else None
    return rows


def prepare_receipt(user_id: int, data: ReceiptDraft) -> dict:
    ids = list(dict.fromkeys(data.document_ids))
    if not repo.owns_documents(user_id, ids):
        raise repo.LinkConflict
    prefix = _prefix("document")
    ref = f"{prefix}-{ids[0]}" if prefix else None
    date = data.issued_on.isoformat() if data.issued_on else None
    return dict(title=data.title, issued_on=date, doc_ids=ids, document_ref=ref)


def save_receipt(user_id: int, data: ReceiptInput, receipt_id=None):
    receipt = prepare_receipt(user_id, data)
    return {"id": repo.save_receipt(user_id, receipt_id, **receipt, event_id=data.event_id)}

from urllib.parse import unquote

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from starlette.concurrency import run_in_threadpool

from pyintapi.core.auth import require_current_user
from pyintapi.models.contact import Identifier
from pyintapi.models.file_bank import DocumentTarget, Folder, ReceiptInput, ReceiptLink
from pyintapi.services import file_bank as service
from pyintdb.repositories import file_bank as repo

router = APIRouter(prefix="/api", tags=["file bank"])


def _call(action, *args):
    try:
        return action(*args)
    except service.InvalidFile as exc:
        raise HTTPException(422, str(exc)) from exc
    except repo.LinkConflict as exc:
        raise HTTPException(409, "Record unavailable or link changed. Refresh the list.") from exc
    except OSError as exc:
        raise HTTPException(503, "File storage is unavailable.") from exc


@router.get("/files")
def files(user: dict = Depends(require_current_user)):
    return service.files(int(user["sub"]))


@router.post("/files", status_code=201)
async def upload(request: Request, folder: Folder, user: dict = Depends(require_current_user)):
    body = bytearray()
    async for block in request.stream():
        if len(body) + len(block) > service.MAX_BYTES:
            raise HTTPException(413, "Maximum upload size is 25 MiB.")
        body.extend(block)
    label = unquote(request.headers.get("x-file-title", ""))
    return await run_in_threadpool(_call, service.store, int(user["sub"]), folder, bytes(body), label)


@router.get("/files/{doc_id}/content")
def download(doc_id: Identifier, user: dict = Depends(require_current_user)):
    result = _call(service.content,int(user["sub"]),doc_id)
    if not result:
        raise HTTPException(404, "File unavailable.")
    data, mime = result
    return Response(data, media_type=mime, headers={
        "Cache-Control":"private, no-store", "X-Content-Type-Options":"nosniff",
        "Content-Security-Policy":"default-src 'none'; sandbox",
        "Content-Disposition":f'attachment; filename="document.{service.MIMES[mime]}"'
    })


@router.post("/files/{doc_id}/links")
def link_document(doc_id: Identifier, data: DocumentTarget, user: dict = Depends(require_current_user)):
    return _call(service.link_document,int(user["sub"]),doc_id,data)


@router.get("/finance/receipts")
def receipts(user: dict = Depends(require_current_user)):
    return service.receipts(int(user["sub"]))


@router.post("/finance/receipts", status_code=201)
def create(data: ReceiptInput, user: dict = Depends(require_current_user)):
    return _call(service.save_receipt,int(user["sub"]),data)


@router.put("/finance/receipts/{receipt_id}")
def edit(receipt_id: Identifier, data: ReceiptInput, user: dict = Depends(require_current_user)):
    return _call(service.save_receipt,int(user["sub"]),data,receipt_id)


@router.put("/finance/events/{event_id}/receipt")
def link_receipt(event_id: Identifier, data: ReceiptLink, user: dict = Depends(require_current_user)):
    _call(repo.set_link,int(user["sub"]),event_id,data.receipt_id,data.previous_id)
    return {"receipt_id":data.receipt_id}

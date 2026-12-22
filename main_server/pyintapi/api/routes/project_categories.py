from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path

from pyintapi.core.auth import require_current_user
from pyintapi.models.project_categories import ProjectClassInput, ProjectGroupInput
from pyintdb.repositories import project_categories

router = APIRouter(prefix="/api/projects", tags=["Project categories"])
CurrentUser = Annotated[dict, Depends(require_current_user)]
RecordId = Annotated[int, Path(gt=0, le=2147483647)]


def _save(user: dict, data: ProjectGroupInput, record_id: int | None = None) -> dict:
    try:
        row = project_categories.save(int(user["sub"]), data.model_dump(), record_id)
    except project_categories.CategoryConflict as exc:
        raise HTTPException(409, str(exc)) from exc
    if row is None:
        raise HTTPException(404, "Project category not found.")
    return row


@router.get("/groups")
def list_groups(user: CurrentUser) -> list[dict]:
    return project_categories.list_groups(int(user["sub"]))


@router.post("/groups", status_code=201)
def create_group(data: ProjectGroupInput, user: CurrentUser) -> dict:
    return _save(user, data)


@router.put("/groups/{record_id}")
def edit_group(record_id: RecordId, data: ProjectGroupInput, user: CurrentUser) -> dict:
    return _save(user, data, record_id)


@router.get("/classes")
def list_classes(user: CurrentUser) -> list[dict]:
    return project_categories.list_classes(int(user["sub"]))


@router.post("/classes", status_code=201)
def create_class(data: ProjectClassInput, user: CurrentUser) -> dict:
    return _save(user, data)


@router.put("/classes/{record_id}")
def edit_class(record_id: RecordId, data: ProjectClassInput, user: CurrentUser) -> dict:
    return _save(user, data, record_id)

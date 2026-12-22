from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path

from pyintapi.core.auth import require_current_user
from pyintapi.models.projects import ProjectInput
from pyintapi.services import projects

router = APIRouter(prefix="/api/projects", tags=["Projects"])
CurrentUser = Annotated[dict, Depends(require_current_user)]
ProjectId = Annotated[int, Path(gt=0, le=2147483647)]


def _found(row: dict | None) -> dict:
    if row is None:
        raise HTTPException(404, "Project not found.")
    return row


@router.get("")
def list_projects(user: CurrentUser) -> list[dict]:
    return projects.list_projects(int(user["sub"]))


@router.get("/timtra")
def timtra_projects(user: CurrentUser) -> list[dict]:
    return projects.timtra_projects(int(user["sub"]))


@router.get("/{project_id:int}")
def get_project(project_id: ProjectId, user: CurrentUser) -> dict:
    return _found(projects.get_project(int(user["sub"]), project_id))


def _save(data: ProjectInput, user: dict, project_id: int | None = None) -> dict:
    try:
        return _found(projects.save(int(user["sub"]), data, project_id))
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc


@router.post("", status_code=201)
def create_project(data: ProjectInput, user: CurrentUser) -> dict:
    return _save(data, user)


@router.put("/{project_id:int}")
def edit_project(project_id: ProjectId, data: ProjectInput, user: CurrentUser) -> dict:
    return _save(data, user, project_id)

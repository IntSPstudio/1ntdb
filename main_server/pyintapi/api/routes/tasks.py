from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, Query

from pyintapi.core.auth import require_current_user
from pyintapi.models.tasks import LegacyTasksInput, Task, TaskCompletionInput, TaskGroup, TaskGroupInput, TaskInput
from pyintdb.repositories.task_repository import TaskRepository

router = APIRouter(prefix="/api/tasks", tags=["TSK"])

CurrentUser = Annotated[dict, Depends(require_current_user)]
RecordId = Annotated[int, Path(gt=0)]


@router.get("/groups", response_model=list[TaskGroup])
def list_groups(user: CurrentUser) -> list[dict]:
    return TaskRepository().list_groups(int(user["sub"]))


@router.post("/groups", status_code=201, response_model=TaskGroup)
def create_group(data: TaskGroupInput, user: CurrentUser) -> dict:
    return _save_group(data, user)


@router.put("/groups/{group_id}", response_model=TaskGroup)
def update_group(group_id: RecordId, data: TaskGroupInput, user: CurrentUser) -> dict:
    return _save_group(data, user, group_id)


def _save_group(data: TaskGroupInput, user: CurrentUser, group_id: int | None = None) -> dict:
    try:
        group = TaskRepository().save_group(int(user["sub"]), data.display_name, group_id)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc
    if group is None:
        raise HTTPException(404, "Task group was not found.")
    return group


@router.delete("/groups/{group_id}", status_code=204)
def remove_group(group_id: RecordId, user: CurrentUser) -> None:
    try:
        removed = TaskRepository().remove_group(int(user["sub"]), group_id)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc
    if not removed:
        raise HTTPException(404, "Task group was not found.")


@router.get("", response_model=list[Task])
def list_tasks(user: CurrentUser, group_id: Annotated[int, Query(gt=0)] | None = None) -> list[dict]:
    tasks = TaskRepository().list_tasks(int(user["sub"]), group_id)
    if tasks is None:
        raise HTTPException(404, "Task group was not found.")
    return tasks


@router.post("", status_code=201, response_model=Task)
def create_task(data: TaskInput, user: CurrentUser) -> dict:
    task = TaskRepository().create_task(int(user["sub"]), data.text, data.group_id)
    if task is None:
        raise HTTPException(404, "Task group was not found.")
    return task


@router.patch("/{task_id}", response_model=Task)
def complete_task(task_id: RecordId, data: TaskCompletionInput, user: CurrentUser) -> dict:
    task = TaskRepository().complete_task(int(user["sub"]), task_id, data.done)
    if task is None:
        raise HTTPException(404, "Task was not found.")
    return task


@router.post("/import-legacy", status_code=204)
def import_legacy(data: LegacyTasksInput, user: CurrentUser) -> None:
    TaskRepository().import_legacy(int(user["sub"]), [item.model_dump() for item in data.items])

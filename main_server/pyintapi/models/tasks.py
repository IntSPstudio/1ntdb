from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints


TaskText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=65535)]


class TaskInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    text: TaskText
    group_id: Annotated[int, Field(gt=0)] | None = None


class TaskCompletionInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    done: bool


class TaskGroupInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    display_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50)]


class LegacyTaskInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    index: Annotated[int, Field(ge=0)]
    text: TaskText
    done: bool
    created: Annotated[str, StringConstraints(max_length=80)] | None = None


class LegacyTasksInput(BaseModel):
    items: Annotated[list[LegacyTaskInput], Field(min_length=1, max_length=50)]


class TaskGroup(BaseModel):
    id: int
    system_name: str
    display_name: str
    name: str
    is_default: bool


class Task(BaseModel):
    id: int
    group_id: int
    text: str
    done: bool
    created_at: str
    legacy_created: str | None

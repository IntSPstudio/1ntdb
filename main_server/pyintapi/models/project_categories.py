from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class ProjectGroupInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    name: str = Field(min_length=1, max_length=150)
    description: str | None = Field(default=None, max_length=500)
    sort_order: int = Field(default=0, ge=0, le=2147483647)
    status_id: Literal[0, 1] = 1


class ProjectClassInput(ProjectGroupInput):
    group_id: int = Field(gt=0, le=2147483647)

from pydantic import BaseModel, ConfigDict, Field


class Command(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    revision: int = Field(strict=True, ge=0, le=2**53 - 1)


class Start(Command):
    project_id: int = Field(strict=True, gt=0, le=2147483647)


class Event(Command):
    info: str = Field(min_length=1, max_length=4000)

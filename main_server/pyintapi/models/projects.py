from datetime import date, time
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StrictBool, model_validator

Identifier = Annotated[int, Field(strict=True, gt=0, le=2147483647)]
Clock = Annotated[str, Field(pattern=r"^(?:[01][0-9]|2[0-3]):[0-5][0-9](?::[0-5][0-9])?$")]


class ProjectInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    title: str = Field(min_length=1, max_length=255)
    group_id: Identifier | None = None
    class_id: Identifier | None = None
    parent_project_id: Identifier | None = None
    client_ref: str | None = Field(default=None, pattern=r"^[0-9]{4}-[1-9][0-9]{0,9}$")
    location: str | None = Field(default=None, max_length=255)
    info: str | None = Field(default=None, max_length=10000)
    is_long_term: StrictBool = False
    visible_in_timtra: StrictBool = False
    start_date: date | None = None
    start_time: Clock | None = None
    expected_completion_on: date | None = None
    expected_completion_time: Clock | None = None
    completed_on: date | None = None
    completed_time: Clock | None = None
    closes_on: date | None = None
    closes_time: Clock | None = None

    @model_validator(mode="after")
    def check_fields(self):
        if self.class_id and not self.group_id:
            raise ValueError("Select a project group first.")
        for day, clock in (
            (self.start_date, self.start_time),
            (self.expected_completion_on, self.expected_completion_time),
            (self.completed_on, self.completed_time),
            (self.closes_on, self.closes_time),
        ):
            if clock and not day:
                raise ValueError("Each time needs a date.")
            if day and day.year < 1000:
                raise ValueError("Invalid project year.")
            if day and self.start_date and (day < self.start_date or (
                day == self.start_date and clock and self.start_time
                and time.fromisoformat(clock) < time.fromisoformat(self.start_time)
            )):
                raise ValueError("Project dates cannot precede the start.")
        return self

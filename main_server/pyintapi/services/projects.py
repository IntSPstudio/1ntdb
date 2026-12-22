from pyintapi.models.projects import ProjectInput
from pyintdb.repositories import projects
from pyintdb.repositories.prefix_repository import PrefixRepository
from pyintdb.repositories.registry_repository import RegistryRepository


def list_projects(user_id: int) -> list[dict]:
    prefix = PrefixRepository().entity_prefix("project")
    return [dict(row, public_ref=f"{prefix}-{row['id']}") for row in projects.list_projects(user_id)]


def timtra_projects(user_id: int) -> list[dict]:
    prefix = PrefixRepository().entity_prefix("project")
    return [dict(row, public_ref=f"{prefix}-{row['id']}") for row in projects.timtra_projects(user_id)]


def get_project(user_id: int, project_id: int) -> dict | None:
    row = projects.get_project(user_id, project_id)
    if row:
        row["public_ref"] = f"{PrefixRepository().entity_prefix('project')}-{project_id}"
    return row


def save(user_id: int, data: ProjectInput, project_id: int | None = None) -> dict | None:
    prefixes = PrefixRepository()
    prefix = prefixes.entity_prefix("project")
    if data.client_ref:
        contact_prefix, contact_id = data.client_ref.split("-")
        if (contact_prefix != prefixes.entity_prefix("contact")
                or not RegistryRepository().get_contact(user_id, int(contact_id))):
            raise ValueError("Unknown project client.")
    row = projects.save(user_id, data.model_dump(mode="json"), project_id)
    if row:
        row["public_ref"] = f"{prefix}-{row['id']}"
    return row

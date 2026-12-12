from pyintdb.repositories.finance_repository import FinanceRepository
from pyintdb.repositories.prefix_repository import PrefixRepository
from pyintdb.repositories.registry_repository import RegistryRepository


def set_event_counterparty(user_id: int, event_id: int, contact_id: int | None):
    reference = name = None
    if contact_id is not None:
        contact = RegistryRepository().get_contact(user_id, contact_id)
        if contact is None:
            raise ValueError("Contact was not found.")
        reference = f"{PrefixRepository().entity_prefix('contact')}-{contact_id}"
        name = contact["name"]
    return FinanceRepository().set_counterparty(user_id, event_id, contact_id, reference, name)

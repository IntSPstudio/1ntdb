from pyintdb.repositories.journal_repository import JournalRepository


def add_journal_entry(body: str, target_ref: str | None = None) -> dict:
    return JournalRepository().add_entry(body=body, target_ref=target_ref)

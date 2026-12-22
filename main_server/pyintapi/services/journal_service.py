from collections import defaultdict

from pyintapi.models.journal import JournalInput
from pyintdb.repositories.journal_repository import JournalRepository
from pyintdb.repositories.prefix_repository import PrefixRepository


def category_title(row: dict) -> str:
    return row["info"] or row["entity_name"].replace("_", " ")


def recent_events(user_id: int, before: int | None) -> list[dict]:
    repository = JournalRepository()
    rows = repository.recent(user_id, before)
    fields = ("context_ref", "target_ref", "detail_ref")
    codes = {row[key] for row in rows for key in fields if row[key]}
    if not codes:
        return rows
    grouped = defaultdict(list)
    for code in codes:
        grouped[code[:4]].append(code)
    titles = {}
    for category in PrefixRepository().list_all():
        prefix = category["prefix"]
        if prefix not in grouped or category["status_id"] != 1:
            continue
        titles[prefix] = category_title(category)
        exact = [code for code in grouped[prefix] if "-" in code]
        if exact:
            for match in repository.matches(user_id, category, exact=exact):
                titles[match["ref"]] = match["title"]
    for row in rows:
        row["titles"] = {row[key]: titles[row[key]] for key in fields if row[key] in titles}
    return rows


def save_event(user_id: int, data: JournalInput) -> dict:
    return JournalRepository().create(user_id, **data.model_dump())


def suggest_references(user_id: int, query: str) -> list[dict]:
    prefix, separator, suffix = query.partition("-")
    registry = PrefixRepository()
    categories = registry.list_all() if len(prefix) < 4 else [registry.get(prefix)]
    active = [row for row in categories if row and row["status_id"] == 1 and row["prefix"].startswith(prefix)]
    results = [] if separator else [
        dict(ref=row["prefix"], title=category_title(row))
        for row in active[:20]
    ]
    if len(prefix) == 4 and active:
        results.extend(JournalRepository().matches(user_id, active[0], suffix))
    return results


def add_journal_entry(body: str, target_ref: str | None = None) -> dict:
    return JournalRepository().add_entry(body=body, target_ref=target_ref)

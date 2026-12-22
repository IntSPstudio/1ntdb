from pyintapi.models.expenses import ExpenseInput, ExpenseUpdate
from pyintapi.services.file_bank import prepare_receipt
from pyintdb.repositories import expense_repository
from pyintdb.repositories.file_bank import LinkConflict
from pyintdb.repositories.finance_class_repository import FinanceClassRepository
from pyintdb.repositories.prefix_repository import PrefixRepository
from pyintdb.repositories.product_repository import ProductRepository
from pyintdb.repositories.registry_repository import RegistryRepository


def options(user_id: int, expense_id: int | None = None) -> dict:
    result = expense_repository.options(user_id, expense_id)
    result["classes"] = FinanceClassRepository().list_classes(user_id)
    return result


def save(user_id: int, data: ExpenseInput, expense_id: int | None = None):
    if (data.tip_minor or 0) > data.amount_minor:
        raise ValueError("The total must include the tip.")
    if sum(i.quantity * (i.unit_price_minor or 0) for i in data.items) + (data.tip_minor or 0) > data.amount_minor:
        raise ValueError("Purchase lines and tip exceed the paid total.")
    address = None
    if data.address_id:
        address = RegistryRepository().get_address_name(data.address_id)
        if address is None:
            raise ValueError("Unknown address.")
    for product_id in {i.product_id for i in data.items if i.product_id}:
        if not ProductRepository().get_by_id(product_id):
            raise ValueError("Unknown product.")
    links = {"accounts": data.account_id, "budgets": data.budget_id, "classes": data.class_id,
             "projects": data.project_id, "receipts": data.receipt_id, "cards": data.card_id}
    currency = data.currency
    if any(links.values()):
        choices = options(user_id, expense_id)
        for key, record_id in links.items():
            if record_id is None:
                continue
            row = next((r for r in choices[key] if r["id"] == record_id), None)
            if not row:
                raise ValueError(f"Unknown selection in {key}.")
            if key == "accounts":
                currency = row["currency"]
            if key == "cards" and (row["account_id"] != data.account_id or
                                   data.payment_method not in (row["card_type"], "mobile")):
                raise ValueError("Check the selected card, payment method and account.")
    if currency == data.currency and data.charged_minor is not None:
        raise ValueError("A separate debit requires a different account currency.")
    if currency != data.currency and not data.charged_minor and not data.pending:
        raise ValueError("Enter the account debit or save as pending.")
    receipt = None
    if data.new_receipt:
        if data.receipt_id:
            raise ValueError("Choose either an existing receipt or a new receipt.")
        try:
            receipt = prepare_receipt(user_id, data.new_receipt)
        except LinkConflict as exc:
            raise ValueError("Receipt file unavailable.") from exc
    fields = data.model_dump(mode="json", exclude={"items", "pending", "revision", "new_receipt"})
    day = fields["paid_on"]
    clock = data.paid_time + ":00" if data.paid_time else None
    group = f"{PrefixRepository().entity_prefix('project')}-{data.project_id}" if data.project_id else None
    ledger = None if data.pending else dict(
        title=data.title or data.venue or address or data.kind.title(),
        amount_minor=-(data.charged_minor or data.amount_minor), currency=currency,
        event_at=day + " " + (clock or "00:00:00"), paid_on=day, paid_time=clock,
        sort_on=day, sort_time=clock, destination_name=data.venue or address,
        account_id=data.account_id, class_id=data.class_id, group_ref=group,
        budget_id=data.budget_id, receipt_id=data.receipt_id, note=data.note)
    revision = data.revision if isinstance(data, ExpenseUpdate) else None
    return expense_repository.save(user_id, expense_id, revision, fields,
                                   [item.model_dump() for item in data.items], ledger, receipt)

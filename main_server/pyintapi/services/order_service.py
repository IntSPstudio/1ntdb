from pyintapi.models.orders import OrderInput, OrderUpdate
from pyintdb.repositories import file_bank, order_repository as orders
from pyintdb.repositories.prefix_repository import PrefixRepository
from pyintdb.repositories.product_repository import ProductRepository
from pyintdb.repositories.registry_repository import RegistryRepository


def _prepare(user_id: int, data: OrderInput):
    registry = RegistryRepository()
    values = data.model_dump(exclude={"review", "currency"})
    if data.document_ids:
        ids = list(dict.fromkeys(data.document_ids))
        if not file_bank.owns_documents(user_id, ids):
            raise ValueError("Order document unavailable.")
        values["document_ids"] = ids
    if data.store_address_id:
        name = registry.get_address_name(data.store_address_id)
        if name is None:
            raise ValueError("Unknown store address.")
        values["store_name"] = data.store_name or name
    if data.party_contact_id:
        contact = registry.get_contact(user_id, data.party_contact_id)
        if not contact:
            raise ValueError("Unknown contact.")
        values["counterparty"] = contact["name"]
    if data.order_type != "online_purchase" and not values["counterparty"]:
        raise ValueError("Choose or enter the requester or buyer.")
    if data.order_type == "online_purchase" and not values["store_name"]:
        raise ValueError("Enter a store or choose its address.")
    if data.review and (any(i.unit_price_minor is None for i in data.items)
                        or not any(i.unit_price_minor for i in data.items)):
        raise ValueError("Review requires all prices and a positive total.")
    values["payment_review"] = "pending" if data.review else None
    lines = []
    for item in data.items:
        ref = None
        if item.product_id:
            product = ProductRepository().get_by_id(item.product_id)
            if not product:
                raise ValueError("Unknown product.")
            prefix = product.get("issued_prefix") or PrefixRepository().product_prefix()
            ref = f"{prefix}-{item.product_id}"
        lines.append((item.description, ref, item.quantity, item.unit_price_minor, data.currency))
    return values, lines


def create_order(user_id: int, data: OrderInput):
    values, lines = _prepare(user_id, data)
    prefix = PrefixRepository().entity_prefix("order")
    order_id = orders.insert(user_id, values, lines)
    return {"id": order_id, "ref": f"{prefix}-{order_id}"}


def update_order(user_id: int, order_id: int, data: OrderUpdate):
    values, lines = _prepare(user_id, data)
    prefix = PrefixRepository().entity_prefix("order")
    if not orders.update(user_id, order_id, values, lines):
        return None
    return {"id": order_id, "ref": f"{prefix}-{order_id}", "revision": data.revision + 1}


def list_orders(user_id: int):
    prefix = PrefixRepository().entity_prefix("order")
    rows = orders.list_orders(user_id)
    for row in rows:
        row["ref"] = f"{prefix}-{row['id']}"
    return rows

from fastapi import HTTPException, status

from pyintapi.models.products import ProductInput, ProductLookupResponse, ProductSummary
from pyintdb.core.barcodes import compact_barcode, display_barcode
from pyintdb.repositories.prefix_repository import PrefixRepository
from pyintdb.core.weights import kilograms, litres, net_weight
from pyintdb.repositories.product_repository import ProductRepository


def list_products(category_ids: list[int] | None = None, deposit_cents: int | None = None) -> list[ProductSummary]:
    products = ProductRepository().list_all(category_ids, deposit_cents)
    prefix = PrefixRepository().product_prefix() if any(not product.get("issued_prefix") for product in products) else None
    return [_to_summary(product, prefix) for product in products]


def create_product(data: ProductInput) -> ProductSummary:
    product = ProductRepository().create(data.model_dump())
    return _to_summary(product)


def update_product(product_id: int, data: ProductInput) -> ProductSummary:
    values = data.model_dump()
    for key in ("subcategory_ids", "deposit", "properties", "nutrition", "default_shelf_life_days",
                "default_manufacturer", "category", "extra_data", "made_in"):
        if key not in data.model_fields_set:
            values.pop(key)
    product = ProductRepository().update(product_id, values)
    if product is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product was not found.",
        )
    return _to_summary(product)


def delete_product(product_id: int) -> None:
    if not ProductRepository().delete(product_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product was not found.")


def _to_summary(product: dict, prefix: str | None = None) -> ProductSummary:
    public_id = product.get("public_id") or f"{product.get('issued_prefix') or prefix or PrefixRepository().product_prefix()}-{product['id']}"
    mass = net_weight(product.get('qty_value'), product.get('unit_symbol'), product.get('extra_data') or {})
    return ProductSummary(
        weight_tracking=product.get("weight_tracking", False),
        class_prefix=product.get("class_prefix"),
        subcategory_ids=product.get("subcategory_ids", []),
        properties=product.get("properties", []),
        deposit=product.get("deposit"),
        nutrition=product.get("nutrition"),
        volume_l=litres(product.get("qty_value"), product.get("unit_symbol")),
        net_weight_kg=kilograms(*mass),
        id=product["id"],
        public_id=public_id,
        name=product["name"],
        brand=product.get("brand"),
        default_manufacturer=product.get("default_manufacturer"),
        category=product.get("category"),
        category_id=product.get("category_id"),
        identifiers=product.get("identifiers", []),
        identifier=compact_barcode(product["identifier"]) if product.get("identifier") else None,
        identifier_display=display_barcode(product.get("identifier"), product.get("identifier_type")),
        identifier_type=product.get("identifier_type"),
        unit_symbol=product.get("unit_symbol"),
        default_shelf_life_days=product.get("default_shelf_life_days"),
        qty_value=product.get("qty_value"),
        default_budget_ref=product.get("default_budget_ref"),
        made_in=product.get("made_in"),
        info=product.get("info"),
        note=product.get("note"),
        status_id=product["status_id"],
        extra_data=product.get("extra_data"),
    )


def get_product_by_identifier(identifier: str) -> ProductLookupResponse:
    product = ProductRepository().get_by_identifier(identifier)
    if product is None:
        return ProductLookupResponse(
            found=False,
            identifier=identifier,
            message="Product identifier was not found.",
        )

    return ProductLookupResponse(
        found=True,
        identifier=identifier,
        identifier_type=product.get("matched_type", product.get("identifier_type")),
        product=_to_summary(product),
    )

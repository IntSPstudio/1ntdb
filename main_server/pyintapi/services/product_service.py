from fastapi import HTTPException, status

from pyintapi.models.products import ProductInput, ProductLookupResponse, ProductSummary
from pyintdb.core.barcodes import compact_barcode, display_barcode
from pyintdb.repositories.product_repository import ProductRepository


def list_products() -> list[ProductSummary]:
    products = ProductRepository().list_all()
    return [_to_summary(product) for product in products]


def create_product(data: ProductInput) -> ProductSummary:
    product = ProductRepository().create(data.model_dump())
    return _to_summary(product)


def update_product(product_id: int, data: ProductInput) -> ProductSummary:
    product = ProductRepository().update(product_id, data.model_dump())
    if product is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product was not found.",
        )
    return _to_summary(product)


def delete_product(product_id: int) -> None:
    if not ProductRepository().delete(product_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product was not found.")


def _to_summary(product: dict) -> ProductSummary:
    public_id = product.get("public_id") or f"9001-{product['id']}"
    return ProductSummary(
        id=product["id"],
        public_id=public_id,
        name=product["name"],
        brand=product.get("brand"),
        category=product.get("category"),
        identifier=compact_barcode(product["identifier"]) if product.get("identifier") else None,
        identifier_display=display_barcode(product.get("identifier"), product.get("identifier_type")),
        identifier_type=product.get("identifier_type"),
        unit_symbol=product.get("unit_symbol"),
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
        identifier_type=product.get("identifier_type"),
        product=_to_summary(product),
    )

from fastapi import APIRouter, Depends

from pyintapi.core.auth import require_current_user, require_local_or_current_user
from pyintapi.models.products import ProductInput, ProductLookupResponse, ProductSummary
from pyintapi.services.product_service import (
    create_product,
    delete_product,
    get_product_by_identifier,
    list_products,
    update_product,
)

router = APIRouter(prefix="/api/products", tags=["products"], dependencies=[Depends(require_local_or_current_user)])


@router.get("", response_model=list[ProductSummary])
@router.get("/", response_model=list[ProductSummary])
def products() -> list[ProductSummary]:
    return list_products()


@router.post("", response_model=ProductSummary)
@router.post("/", response_model=ProductSummary)
def product_create(
    data: ProductInput,
    _user: dict = Depends(require_local_or_current_user),
) -> ProductSummary:
    return create_product(data)


@router.put("/{product_id}", response_model=ProductSummary)
def product_update(
    product_id: int,
    data: ProductInput,
    _user: dict = Depends(require_local_or_current_user),
) -> ProductSummary:
    return update_product(product_id, data)


@router.delete("/{product_id}", status_code=204, dependencies=[Depends(require_local_or_current_user)])
def product_delete(product_id: int) -> None:
    delete_product(product_id)


@router.get("/{identifier}", response_model=ProductLookupResponse)
def product_by_identifier(
    identifier: str,
    _user: dict = Depends(require_local_or_current_user),
) -> ProductLookupResponse:
    return get_product_by_identifier(identifier)

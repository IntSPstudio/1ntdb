from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import Field

from pyintapi.core.auth import require_local_or_current_user
from pyintapi.models.lookup import SearchInput
from pyintapi.models.products import ProductInput, ProductLookupResponse, ProductSummary
from pyintapi.services.product_service import (
    create_product,
    delete_product,
    get_product_by_identifier,
    list_products,
    update_product,
)
from pyintdb.repositories.product_details import product_options

router = APIRouter(prefix="/api/products", tags=["products"], dependencies=[Depends(require_local_or_current_user)])


@router.get("", response_model=list[ProductSummary])
@router.get("/", response_model=list[ProductSummary])
def products(
    category_id: Annotated[list[Annotated[int, Field(gt=0, le=2147483647)]] | None, Query(max_length=100)] = None,
    deposit_cents: Annotated[int | None, Query(gt=0, le=2147483647)] = None,
) -> list[ProductSummary]:
    return list_products(category_id, deposit_cents)


@router.get("/catalog/options")
def catalog_options() -> dict:
    return product_options()


@router.post("", response_model=ProductSummary)
@router.post("/", response_model=ProductSummary)
def product_create(
    data: ProductInput,
    _user: dict = Depends(require_local_or_current_user),
) -> ProductSummary:
    try:
        return create_product(data)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc


@router.put("/{product_id}", response_model=ProductSummary)
def product_update(
    product_id: int,
    data: ProductInput,
    _user: dict = Depends(require_local_or_current_user),
) -> ProductSummary:
    try:
        return update_product(product_id, data)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc


@router.delete("/{product_id}", status_code=204, dependencies=[Depends(require_local_or_current_user)])
def product_delete(product_id: int) -> None:
    delete_product(product_id)


@router.post("/lookup", response_model=ProductLookupResponse)
def product_lookup(data: SearchInput) -> ProductLookupResponse:
    return get_product_by_identifier(data.query)


@router.get("/{identifier}", response_model=ProductLookupResponse)
def product_by_identifier(
    identifier: str,
    _user: dict = Depends(require_local_or_current_user),
) -> ProductLookupResponse:
    return get_product_by_identifier(identifier)

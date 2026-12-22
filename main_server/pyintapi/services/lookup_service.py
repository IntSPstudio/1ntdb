import re

from dataclasses import asdict

from pyintapi.core.view_registry import BY_REFERENCE, VIEW_PREFIX
from pyintapi.models.lookup import LookupResponse, LookupTarget
from pyintdb.core.barcodes import compact_barcode
from pyintdb.repositories.prefix_repository import PrefixRepository
from pyintdb.repositories.product_repository import ProductRepository
from pyintdb.repositories.link_repository import LinkRepository

PUBLIC_REF_RE = re.compile(r"^\d{4}-\d+$")
LEGACY_REF_RE = re.compile(r"^\d{1,3}-\d+$")
GTIN_RE = re.compile(r"^\d{8,14}$")
OSP_CODE_RE = re.compile(r"^\d{9}$")


def classify_lookup_value(value: str) -> str:
    if PUBLIC_REF_RE.match(value):
        return "public_ref"
    if LEGACY_REF_RE.match(value):
        return "legacy_ref"
    if OSP_CODE_RE.match(value):
        return "osp_code"
    if GTIN_RE.match(compact_barcode(value)):
        return "product_identifier"
    return "unknown"


def lookup_value(value: str, *, user_id: int | None = None) -> LookupResponse:
    value_type = classify_lookup_value(value)
    if value_type == "product_identifier":
        product = ProductRepository().get_by_identifier(value)
        target = None
        if product:
            target = dict(database="products", table="products", id=product["id"],
                          ref=f"{product.get('issued_prefix') or PrefixRepository().product_prefix()}-{product['id']}", title=product["name"])
    else:
        target = LinkRepository().resolve(value, value_type, user_id=user_id)
        if target is None and (view := BY_REFERENCE.get(value)):
            # Local installations may have assigned this number before it was reserved.
            if PrefixRepository().get(VIEW_PREFIX) is None:
                navigation = asdict(view)
                navigation.pop("id")
                title = " / ".join(part for part in (view.workspace, view.mode, view.action) if part)
                return LookupResponse(found=True, input=value, type="view",
                                      target=LookupTarget(id=view.id, ref=value, title=title, navigation=navigation))

    if target is None:
        return LookupResponse(
            found=False,
            input=value,
            type=value_type,
            message="Lookup target was not found.",
        )

    return LookupResponse(
        found=True,
        input=value,
        type=value_type,
        target=LookupTarget(**target),
    )

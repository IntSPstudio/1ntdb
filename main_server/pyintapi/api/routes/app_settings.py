from fastapi import APIRouter, Depends, HTTPException

from pyintapi.core.auth import require_current_user
from pyintapi.models.app_settings import PublicAppSettings
from pyintapi.models.registry import CountryInput, PostalCodeInput, AddressInput, ContactInput, ProductCategoryInput, RegistryTypeInput
from pyintapi.services.settings_service import get_public_app_settings
from pyintdb.repositories.registry_repository import RegistryRepository
from pyintdb.repositories.prefix_repository import PrefixRepository
from pyintdb.repositories.settings_repository import SettingsRepository

router = APIRouter(prefix="/api/settings", tags=["settings"], dependencies=[Depends(require_current_user)])


@router.get("", response_model=PublicAppSettings)
def public_settings() -> PublicAppSettings:
    return get_public_app_settings()


@router.get("/locations")
def locations() -> list[dict]:
    return SettingsRepository().list_locations()


@router.get("/addresses")
def addresses() -> list[dict]:
    return RegistryRepository().list_addresses()


@router.get("/address-groups")
def address_groups() -> list[dict]:
    return RegistryRepository().list_address_groups()


@router.get("/address-types")
@router.get("/registry-types")
def address_types() -> list[dict]:
    return RegistryRepository().list_registry_types()


@router.post("/registry-types", status_code=201)
def create_registry_type(data: RegistryTypeInput) -> dict:
    return _save_registry_type(data)


@router.put("/registry-types/{type_id}")
def update_registry_type(type_id: int, data: RegistryTypeInput) -> dict:
    return _save_registry_type(data, type_id)


@router.delete("/registry-types/{type_id}", status_code=204)
def remove_registry_type(type_id: int) -> None:
    try:
        removed = RegistryRepository().remove_registry_type(type_id)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc
    if not removed:
        raise HTTPException(404, "Registry type was not found.")


def _save_registry_type(data: RegistryTypeInput, type_id: int | None = None) -> dict:
    try:
        saved = RegistryRepository().save_registry_type(data.display_name, type_id)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc
    if saved is None:
        raise HTTPException(404, "Registry type was not found.")
    return saved


@router.post("/addresses", status_code=201)
def create_address(data: AddressInput) -> dict:
    return _save_address(data)


@router.put("/addresses/{address_id}")
def update_address(address_id: int, data: AddressInput) -> dict:
    return _save_address(data, address_id)


@router.delete("/addresses/{address_id}", status_code=204)
def remove_address(address_id: int) -> None:
    if not RegistryRepository().remove_address(address_id):
        raise HTTPException(404, "Address was not found.")


def _save_address(data: AddressInput, address_id: int | None = None) -> dict:
    try:
        address = RegistryRepository().save_address(
            **data.model_dump(exclude={"show_in_search", "lat", "lon"}), address_id=address_id,
            coordinates=(data.lat, data.lon) if "lat" in data.model_fields_set else None,
            show_in_search=data.show_in_search if "show_in_search" in data.model_fields_set else None,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    if address is None:
        raise HTTPException(status_code=404, detail="Address was not found.")
    return address


@router.get("/contacts")
def contacts(user: dict = Depends(require_current_user)) -> list[dict]:
    return RegistryRepository().list_contacts(int(user["sub"]))


@router.get("/contacts/{contact_id}")
def contact_card(contact_id: int, user: dict = Depends(require_current_user)) -> dict:
    card = RegistryRepository().contact_card(int(user["sub"]), contact_id)
    if card is None:
        raise HTTPException(404, "Contact was not found.")
    return card


@router.post("/contacts", status_code=201)
def create_contact(data: ContactInput, user: dict = Depends(require_current_user)) -> dict:
    return _save_contact(data, user)


@router.put("/contacts/{contact_id}")
def update_contact(contact_id: int, data: ContactInput, user: dict = Depends(require_current_user)) -> dict:
    return _save_contact(data, user, contact_id)


@router.delete("/contacts/{contact_id}", status_code=204)
def remove_contact(contact_id: int, user: dict = Depends(require_current_user)) -> None:
    if not RegistryRepository().remove_contact(int(user["sub"]), contact_id):
        raise HTTPException(404, "Contact was not found.")


def _save_contact(data: ContactInput, user: dict, contact_id: int | None = None) -> dict:
    try:
        contact = RegistryRepository().save_contact(
            int(user["sub"]), data.name, data.email, data.phone, data.note, data.type_id,
            contact_id=contact_id, replace_type="type_id" in data.model_fields_set, kind=data.kind,
            show_in_search=data.show_in_search if "show_in_search" in data.model_fields_set else None,
            sections=data.model_dump(mode="json", include={"person", "organization", "context", "channels",
                                                          "addresses", "relations"}, exclude_unset=True),
        )
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    if contact is None:
        raise HTTPException(status_code=404, detail="Contact was not found.")
    return contact


@router.get("/product-categories")
def product_categories() -> list[dict]:
    return SettingsRepository().list_product_categories()


@router.get("/product-categories/records")
def product_category_records() -> list[dict]:
    return SettingsRepository().list_product_category_records()


@router.post("/product-categories/records", status_code=201)
def create_product_category(data: ProductCategoryInput) -> dict:
    return _save_product_category(data)


@router.put("/product-categories/records/{category_id}")
def update_product_category(category_id: int, data: ProductCategoryInput) -> dict:
    return _save_product_category(data, category_id)


@router.delete("/product-categories/records/{category_id}", status_code=204)
def remove_product_category(category_id: int) -> None:
    try:
        removed = SettingsRepository().remove_product_category(category_id)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc
    if not removed:
        raise HTTPException(404, "Product category was not found.")


def _save_product_category(data: ProductCategoryInput, category_id: int | None = None) -> dict:
    try:
        translations = {lang: getattr(data, f"name_{lang}") for lang in ("en", "fi")
                        if f"name_{lang}" in data.model_fields_set}
        result = SettingsRepository().save_product_category(
            data.name, data.code or None, data.parent_id, category_id, data.public_prefix,
            "public_prefix" in data.model_fields_set, translations,
        )
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    if result is None:
        raise HTTPException(404, "Product category was not found.")
    return result


@router.get("/prefixes")
def prefixes() -> list[dict]:
    return SettingsRepository().list_prefixes()


@router.get("/system-prefixes")
def system_prefixes() -> list[dict]:
    return [row for row in PrefixRepository().list_system() if row["status_id"] == 1]


def _save_geography(method, data, record_id=None):
    try:
        result = method(**data.model_dump(), record_id=record_id)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc
    if result is None:
        raise HTTPException(404, "Record was not found.")
    return result


@router.get("/countries")
def countries() -> list[dict]:
    return RegistryRepository().list_countries()


@router.post("/countries", status_code=201)
def create_country(data: CountryInput) -> dict:
    return _save_geography(RegistryRepository().save_country, data)


@router.put("/countries/{record_id}")
def update_country(record_id: int, data: CountryInput) -> dict:
    return _save_geography(RegistryRepository().save_country, data, record_id)


@router.get("/postal-codes")
def postal_codes() -> list[dict]:
    return RegistryRepository().list_postal_codes()


@router.post("/postal-codes", status_code=201)
def create_postal_code(data: PostalCodeInput) -> dict:
    return _save_geography(RegistryRepository().save_postal_code, data)


@router.put("/postal-codes/{record_id}")
def update_postal_code(record_id: int, data: PostalCodeInput) -> dict:
    return _save_geography(RegistryRepository().save_postal_code, data, record_id)

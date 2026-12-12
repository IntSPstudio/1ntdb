from pyintapi.core.settings import get_settings
from pyintapi.models.app_settings import PublicAppSettings
from pyintdb.repositories.user_repository import UserRepository


def get_public_app_settings() -> PublicAppSettings:
    settings = get_settings()
    return PublicAppSettings(
        app_name=settings.app_name,
        app_env=settings.app_env,
        db_backend=settings.db_backend,
        sqlite_data_dir=settings.sqlite_data_dir,
        db_host=settings.db_host,
        db_port=settings.db_port,
        db_system=settings.db_system,
        db_products=settings.db_products,
        db_fleet=settings.db_fleet,
        database_options=["sqlite", "mariadb"],
    )


def resolve_entry_currency(currency: str | None, user_id: int | None) -> str:
    if currency is None and user_id is not None:
        return UserRepository().get_preferences(user_id)["default_currency"]
    return currency or "EUR"

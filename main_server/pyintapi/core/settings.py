from functools import lru_cache
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "1ntdb"
    app_env: str = "development"
    app_secret_key: str = ""
    access_token_minutes: int = 120
    initial_admin_username: str = ""
    initial_admin_password: str = ""
    web_host: str = "127.0.0.1"
    web_port: int = 8000
    web_cert_file: str = ""
    web_key_file: str = ""

    prefix_preset: Literal["empty", "standard"] = "standard"
    # Existing .env files only installed categories for registered product classes.
    product_category_preset: Literal["empty", "standard", "registered"] = "registered"

    db_host: str = "localhost"
    db_port: int = 3306
    db_user: str = ""
    db_password: str = ""
    db_backend: str = "sqlite"
    sqlite_data_dir: str = "data"
    finland_address_file: str = "private-data/maps/finland-addresses.sqlite"
    finland_map_file: str = "private-data/maps/finland-shortbread-1.0.mbtiles"
    file_bank_dir: str = "private-data/file-bank"

    db_system: str = "system"
    db_main: str = "main"
    db_products: str = "products"
    db_fleet: str = "fleet"
    db_work: str = "work"
    db_osp: str = "osp"
    db_finance: str = "finance"
    db_miscellaneous: str = "miscellaneous"
    db_observations: str = "observations"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()

from pydantic import BaseModel


class PublicAppSettings(BaseModel):
    app_name: str
    app_env: str
    db_backend: str
    sqlite_data_dir: str
    db_host: str
    db_port: int
    db_system: str
    db_products: str
    db_fleet: str
    database_options: list[str]

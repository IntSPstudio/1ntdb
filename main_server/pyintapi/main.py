from pathlib import Path
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.responses import JSONResponse, FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

from pyintapi import __version__
from pyintapi.api.routes import orders, plugins, portal_map, project_categories, projects, timtra
from pyintapi.services import plugin_service
from pyintapi.api.routes import expenses, saved_views
from pyintapi.api.routes import file_bank
from pyintapi.api.routes import app_settings, auth, docart, finance, fleet, health, journal, lookup, products, stock, tasks, vin
from pyintapi.core.settings import get_settings
from pyintdb.repositories.fleet_repository import FleetSelectionError
from pyintdb.core.db import connect
from pyintdb.repositories.prefix_repository import MissingPrefix, PrefixRepository
from pyintdb.repositories.settings_repository import SettingsRepository
from pyintdb.repositories.user_repository import UserRepository

FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"


def create_app() -> FastAPI:
    settings = get_settings()

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        _app.state.plugins = plugin_service.discover(plugin_service.ROOT)
        connect(settings.db_system).close()
        SettingsRepository().initialize_product_categories()
        PrefixRepository().ensure_notebook_prefixes()
        UserRepository().ensure_initial_user()
        yield

    app = FastAPI(title=settings.app_name, version=__version__, lifespan=lifespan)
    @app.exception_handler(MissingPrefix)
    async def missing_prefix(request, exc):
        return JSONResponse(status_code=409, content={"detail": str(exc)})

    @app.exception_handler(FleetSelectionError)
    async def invalid_fleet_selection(request, exc):
        return JSONResponse(status_code=422, content={"detail": str(exc)})

    app.include_router(health.router)
    app.include_router(plugins.router)
    app.include_router(auth.router)
    app.include_router(products.router)
    app.include_router(saved_views.router)
    app.include_router(lookup.router)
    app.include_router(journal.router)
    app.include_router(portal_map.router)
    app.include_router(finance.router)
    app.include_router(orders.router)
    app.include_router(expenses.router)
    app.include_router(file_bank.router)
    app.include_router(fleet.router)
    app.include_router(vin.router)
    app.include_router(stock.router)
    app.include_router(app_settings.router)
    app.include_router(docart.router)
    app.include_router(tasks.router)
    app.include_router(project_categories.router)
    app.include_router(projects.router)
    app.include_router(timtra.router)

    @app.get("/api", include_in_schema=False)
    def api_home() -> RedirectResponse:
        return RedirectResponse(url="/docs")

    @app.get("/", include_in_schema=False)
    def default_portal() -> RedirectResponse:
        return RedirectResponse(url="/portal")

    if FRONTEND_DIR.exists():
        app.mount("/static", StaticFiles(directory=FRONTEND_DIR), name="static")

        @app.get("/app", include_in_schema=False)
        @app.get("/portal", include_in_schema=False)
        @app.get("/index", include_in_schema=False)
        @app.get("/data", include_in_schema=False)
        @app.get("/pdb", include_in_schema=False)
        @app.get("/prvex", include_in_schema=False)
        @app.get("/fleet", include_in_schema=False)
        @app.get("/fleet-menu", include_in_schema=False)
        @app.get("/workspace", include_in_schema=False)
        @app.get("/notebook", include_in_schema=False)
        @app.get("/ositium", include_in_schema=False)
        @app.get("/ositium/{book_id:int}", include_in_schema=False)
        @app.get("/ositium/{book_id:int}/{page_id:int}", include_in_schema=False)
        @app.get("/projects", include_in_schema=False)
        @app.get("/settings", include_in_schema=False)
        @app.get("/settings-menu", include_in_schema=False)
        @app.get("/settings/finance-accounts", include_in_schema=False)
        @app.get("/settings/payment-cards", include_in_schema=False)
        @app.get("/settings/addresses", include_in_schema=False)
        @app.get("/settings/contacts", include_in_schema=False)
        @app.get("/settings/countries", include_in_schema=False)
        @app.get("/settings/postal-codes", include_in_schema=False)
        @app.get("/settings/registry-types", include_in_schema=False)
        @app.get("/settings/stock-locations", include_in_schema=False)
        @app.get("/settings/main-classifications", include_in_schema=False)
        @app.get("/settings/product-subcategories", include_in_schema=False)
        @app.get("/settings/product-categories", include_in_schema=False)
        @app.get("/settings/fleet-types", include_in_schema=False)
        @app.get("/settings/fleet-brands", include_in_schema=False)
        @app.get("/settings/fleet-models", include_in_schema=False)
        @app.get("/settings/fleet-body-types", include_in_schema=False)
        @app.get("/settings/fleet-energy-sources", include_in_schema=False)
        @app.get("/settings/note-books", include_in_schema=False)
        @app.get("/settings/project-groups", include_in_schema=False)
        @app.get("/settings/project-classes", include_in_schema=False)
        @app.get("/settings/task-groups", include_in_schema=False)
        @app.get("/search", include_in_schema=False)
        @app.get("/search-menu", include_in_schema=False)
        @app.get("/logger", include_in_schema=False)
        @app.get("/timtra", include_in_schema=False)
        @app.get("/finance", include_in_schema=False)
        @app.get("/finance-menu", include_in_schema=False)
        def frontend_index() -> FileResponse:
            return FileResponse(FRONTEND_DIR / "index.html")

        @app.get("/inv", include_in_schema=False)
        @app.get("/prd", include_in_schema=False)
        def legacy_products_route() -> RedirectResponse:
            return RedirectResponse(url="/prvex", status_code=307)

    return app


app = create_app()

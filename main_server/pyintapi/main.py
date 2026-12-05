from pathlib import Path
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.responses import JSONResponse, FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

from pyintapi.api.routes import app_settings, auth, docart, fleet, health, lookup, products, stock, tasks, vin
from pyintapi.core.settings import get_settings
from pyintdb.repositories.fleet_repository import FleetSelectionError
from pyintdb.repositories.user_repository import UserRepository

FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"


def create_app() -> FastAPI:
    settings = get_settings()

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        UserRepository().ensure_initial_user()
        yield

    app = FastAPI(title=settings.app_name, version="0.1.0", lifespan=lifespan)
    @app.exception_handler(FleetSelectionError)
    async def invalid_fleet_selection(request, exc):
        return JSONResponse(status_code=422, content={"detail": str(exc)})

    app.include_router(health.router)
    app.include_router(auth.router)
    app.include_router(products.router)
    app.include_router(lookup.router)
    app.include_router(fleet.router)
    app.include_router(vin.router)
    app.include_router(stock.router)
    app.include_router(app_settings.router)
    app.include_router(docart.router)
    app.include_router(tasks.router)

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
        @app.get("/projects", include_in_schema=False)
        @app.get("/settings", include_in_schema=False)
        @app.get("/settings-menu", include_in_schema=False)
        @app.get("/settings/addresses", include_in_schema=False)
        @app.get("/settings/contacts", include_in_schema=False)
        @app.get("/settings/registry-types", include_in_schema=False)
        @app.get("/settings/stock-locations", include_in_schema=False)
        @app.get("/settings/product-categories", include_in_schema=False)
        @app.get("/settings/fleet-types", include_in_schema=False)
        @app.get("/settings/fleet-brands", include_in_schema=False)
        @app.get("/settings/fleet-models", include_in_schema=False)
        @app.get("/settings/fleet-body-types", include_in_schema=False)
        @app.get("/settings/fleet-energy-sources", include_in_schema=False)
        @app.get("/settings/note-books", include_in_schema=False)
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

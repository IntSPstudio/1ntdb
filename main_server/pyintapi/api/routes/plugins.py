import logging

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, StrictBool, ValidationError

from pyintapi.core.auth import require_current_user
from pyintapi.services.plugin_service import Plugin, activate, inventory
from pyintdb.repositories.plugin_repository import plugin_registry
from pyintdb.repositories.prefix_repository import PluginConflict
from pyintdb.repositories.user_repository import UserRepository


def require_admin(user: dict = Depends(require_current_user)):
    profile = UserRepository().get_profile(int(user["sub"]))
    if not profile or profile["role"] != "admin":
        raise HTTPException(403, "Administrator access required.")


router = APIRouter(prefix="/api/plugins", tags=["plugins"], dependencies=[Depends(require_admin)])
logger = logging.getLogger(__name__)


class Activation(BaseModel):
    enabled: StrictBool


def selected(request: Request, plugin_id: str) -> Plugin:
    plugin = request.app.state.plugins.get(plugin_id)
    if plugin is None:
        raise HTTPException(404, "Add-on not found.")
    return plugin


@router.get("")
def list_plugins(request: Request):
    return inventory(request.app.state.plugins)


@router.put("/{plugin_id}")
def toggle(data: Activation, plugin: Plugin = Depends(selected)):
    if data.enabled and not plugin.supported:
        raise HTTPException(409, "No compatible Portal component.")
    try:
        activate(plugin, data.enabled)
    except PluginConflict as exc:
        raise HTTPException(409, str(exc)) from exc
    except Exception as exc:
        logger.exception("Could not change activation of %s", plugin.id)
        raise HTTPException(409, "Activation failed. Check the server log and database setup.") from exc
    return {"enabled": data.enabled}


def active(plugin: Plugin = Depends(selected)):
    registration = plugin_registry().get(plugin.uuid, {})
    if not plugin.enabled(registration):
        raise HTTPException(404, "Add-on is not enabled.")
    return plugin, registration["prefixes"]


@router.get("/{plugin_id}/menu")
def menu(context=Depends(active)):
    plugin, _ = context
    return {"name": plugin.name, "items": list(plugin.menu.values())}


@router.get("/{plugin_id}/views/{view_id}")
def view(view_id: str, q: str = Query("", max_length=100), context=Depends(active)):
    plugin, prefixes = context
    if view_id not in plugin.menu:
        raise HTTPException(404, "Unknown add-on view.")
    try:
        return plugin.portal().view(view_id, q.strip(), prefixes=prefixes)
    except Exception as exc:
        logger.exception("Could not load view for %s", plugin.id)
        raise HTTPException(503, "Could not load add-on view.") from exc


@router.get("/{plugin_id}/views/{view_id}/{record_id}")
def record_detail(view_id: str, record_id: int, demo: bool = False, context=Depends(active)):
    plugin, prefixes = context
    item = plugin.menu.get(view_id)
    if not item or not item.detail or (demo and not (item.demo or item.demo_detail)):
        raise HTTPException(404, "Unknown add-on detail view.")
    if not 1 <= record_id <= 2147483647:
        raise HTTPException(422, "Invalid record ID.")
    try:
        result = plugin.portal().detail(view_id, record_id, demo=demo, prefixes=prefixes)
    except Exception as exc:
        logger.exception("Could not load detail for %s", plugin.id)
        raise HTTPException(503, "Could not load record details.") from exc
    if result is None:
        raise HTTPException(404, "Record not found.")
    return result


@router.post("/{plugin_id}/views/{view_id}", status_code=201)
def create_record(view_id: str, data: dict, context=Depends(active)):
    return save(view_id, data, None, context)


@router.put("/{plugin_id}/views/{view_id}/{record_id}")
def edit_record(view_id: str, record_id: int, data: dict, context=Depends(active)):
    return save(view_id, data, record_id, context)


def save(view_id: str, data: dict, record_id: int | None, context):
    plugin, prefixes = context
    item = plugin.menu.get(view_id)
    if not item or not (item.create if record_id is None else item.edit):
        raise HTTPException(405, "Action unavailable.")
    if record_id is not None and not 1 <= record_id <= 2147483647:
        raise HTTPException(422, "Invalid record ID.")
    try:
        return plugin.portal().save(view_id, data, record_id, prefixes=prefixes)
    except ValidationError as exc:
        raise HTTPException(422, exc.errors(include_input=False, include_context=False)) from exc
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Could not save record for %s", plugin.id)
        raise HTTPException(503, "Could not save add-on record.") from exc


@router.get("/{plugin_id}/records")
def records(context=Depends(active), q: str = Query("", max_length=100), demo: bool = False):
    plugin, prefixes = context
    try:
        if plugin.portal_version == "portal-v2":
            return plugin.portal().records(q.strip(), demo, prefixes=prefixes)
        return plugin.portal().records(q.strip(), demo)
    except Exception as exc:
        logger.exception("Could not read records for %s", plugin.id)
        raise HTTPException(503, "Could not read add-on records.") from exc

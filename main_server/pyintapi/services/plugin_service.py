"""Discover local manifests without importing add-on code."""

from dataclasses import dataclass
from importlib.util import module_from_spec, spec_from_file_location
import logging
from pathlib import Path
import re
import sys
from threading import RLock
import tomllib
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, TypeAdapter

from pyintdb.repositories.plugin_repository import disable_plugin, plugin_registry
from pyintdb.repositories.prefix_repository import PrefixRepository

ROOT = Path(__file__).resolve().parents[2] / "plugins"
logger = logging.getLogger(__name__)
_load_lock = RLock()


class MenuItem(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str = Field(pattern=r"^[a-z][a-z0-9_]{0,62}$")
    title: tuple[str, str]
    description: tuple[str, str]
    create: tuple[str, str] | None = None
    edit: tuple[str, str] | None = None
    notice: tuple[str, str] | None = None
    source: str | None = None
    source_key: str = Field(default="id", pattern=r"^[a-z][a-z0-9_]{0,62}$")
    nested: bool = False
    source_field: str | None = Field(default=None, pattern=r"^[a-z][a-z0-9_]{0,62}$")
    demo: bool = False
    demo_detail: bool = False
    detail: bool = False


menu_adapter = TypeAdapter(list[MenuItem])


@dataclass(frozen=True)
class Plugin:
    id: str
    uuid: str
    name: str
    version: str
    supported: bool
    folder: Path
    database: str
    entities: dict[str, str]
    portal_version: str
    menu: dict[str, MenuItem]
    details: dict

    def enabled(self, registration: dict) -> bool:
        return (self.supported and registration.get("active_version") == self.version
                and self.entities.keys() <= registration["prefixes"].keys())

    def portal(self):
        # Load the discovered entry file directly, independent of sys.path.
        entry = self.folder / "portal.py"
        if entry.resolve() != entry:
            raise ImportError("Unexpected plugin location")
        key = f"_1ntdb_plugin_{self.uuid.replace('-', '')}"
        with _load_lock:
            if key in sys.modules:
                return sys.modules[key]
            spec = spec_from_file_location(key, entry, submodule_search_locations=[str(self.folder)])
            if spec is None or spec.loader is None:
                raise ImportError("Missing Portal entry point")
            module = module_from_spec(spec)
            sys.modules[key] = module
            try:
                spec.loader.exec_module(module)
                if any(item.detail for item in self.menu.values()) and not callable(getattr(module, "detail", None)):
                    raise ImportError("Missing Portal detail handler")
                if self.menu and not all(callable(getattr(module, name, None)) for name in ("view", "save")):
                    raise ImportError("Missing Portal menu handlers")
                if not callable(getattr(module, "activate", None)) or not callable(getattr(module, "records", None)):
                    raise ImportError("Invalid Portal component")
            except BaseException:
                del sys.modules[key]
                raise
            return module


def _identifier(value: str) -> str:
    if not re.fullmatch(r"[a-z][a-z0-9_]{0,62}", value):
        raise ValueError("Invalid database, table or entity key.")
    return value


def discover(root: Path) -> dict[str, Plugin]:
    plugins = {}
    seen = set()
    duplicates = set()
    try:
        folders = sorted(root.iterdir()) if root.is_dir() and root.resolve() == root else []
    except (OSError, RuntimeError):
        logger.warning("Cannot scan plugin directory")
        return plugins
    for folder in folders:
        key = folder.name
        if not re.fullmatch(r"[a-z][a-z0-9_]{0,30}", key):
            continue
        try:
            path = folder / "addon.toml"
            if not path.is_file() or path.resolve() != path or path.stat().st_size > 65536:
                continue
            with path.open("rb") as stream:
                manifest = tomllib.load(stream)
            info = manifest["addon"]
            identity = UUID(info["uuid"])
            if identity.version != 4 or str(identity) != info["uuid"].lower():
                raise ValueError("Expected UUIDv4.")
            name, version = info["name"], info["version"]
            if info["id"] != key or not isinstance(name, str) or not 1 <= len(name.strip()) <= 100:
                raise ValueError
            if not isinstance(version, str) or not re.fullmatch(r"[0-9][a-zA-Z0-9.+_-]{0,39}", version):
                raise ValueError
            references = manifest.get("references", {})
            if set(references) - {"entities"}:
                raise ValueError("Prefixes are assigned by Core.")
            entities = {}
            for entity, target in references.get("entities", {}).items():
                if set(target) != {"table"}:
                    raise ValueError("Declare only the target table.")
                entities[_identifier(entity)] = _identifier(target["table"])
            database = _identifier(manifest["database"]["name"]) if entities else ""
            entry = folder / "portal.py"
            portal_version = manifest.get("components", {}).get("portal", "")
            items = menu_adapter.validate_python(manifest.get("portal", {}).get("menu", []))
            menu = {item.id: item for item in items}
            if len(menu) != len(items) or any(
                (item.nested and not item.source) or
                (item.source and (item.source not in menu or not item.source_field or not item.create))
                for item in items
            ):
                raise ValueError("Invalid Portal menu")
            supported = (portal_version in ("portal-v1", "portal-v2")
                         and entry.is_file() and entry.resolve() == entry)
            if identity in seen:
                duplicates.add(str(identity))
                logger.warning("Duplicate plugin UUID for %s. All copies disabled.", key)
            seen.add(identity)
            details = {
                "description": str(info.get("description", "")), "author": str(info.get("author", "")),
                "database": str(manifest.get("database", {}).get("name", "")), "entities": entities,
                "components": {k: v for k, v in manifest.get("components", {}).items()
                               if k in ("portal", "api", "cli") and isinstance(v, str)},
                "permissions": TypeAdapter(list[str]).validate_python(manifest.get("permissions", {}).get("available", [])),
                "views": [item.title for item in items],
            }
            plugins[key] = Plugin(key, str(identity), name, version, supported, folder,
                                  database, entities, portal_version, menu, details)
        except (OSError, RuntimeError, ValueError, KeyError, TypeError, AttributeError):
            logger.warning("Skipping invalid plugin manifest for %s", key)
    return {key: p for key, p in plugins.items() if p.uuid not in duplicates}


def inventory(plugins: dict[str, Plugin]) -> list[dict]:
    registry = plugin_registry() if plugins else {}
    return [dict(id=p.id, uuid=p.uuid, name=p.name, version=p.version, supported=p.supported, **p.details,
                 namespace=registry.get(p.uuid, {}).get("namespace_key"),
                 active_version=registry.get(p.uuid, {}).get("active_version"),
                 prefixes=registry.get(p.uuid, {}).get("prefixes", {}),
                 enabled=p.enabled(registry.get(p.uuid, {})))
            for p in plugins.values()]


def activate(plugin: Plugin, enabled: bool) -> None:
    if enabled:
        if not plugin.supported:
            raise ValueError("This add-on has no compatible Portal component.")
        plugin.portal().activate()
        PrefixRepository().activate_plugin(plugin.uuid, plugin.id, plugin.version, plugin.database, plugin.entities)
    else:
        disable_plugin(plugin.uuid)

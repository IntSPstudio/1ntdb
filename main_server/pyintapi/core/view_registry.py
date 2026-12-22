"""System destinations used by reference lookup and the CLI inventory."""

from dataclasses import dataclass

VIEW_PREFIX = "9030"


@dataclass(frozen=True)
class ViewDestination:
    id: int
    surface: str
    workspace: str
    mode: str
    action: str = "open"
    requires: str | None = None

    @property
    def ref(self) -> str:
        return f"{VIEW_PREFIX}-{self.id}"


# Development ranges for each surface are listed in docs/PREFIX_REGISTRY.md.
VIEWS = (
    ViewDestination(1001, "portal", "dashboard", ""),
    ViewDestination(1002, "portal", "timtra", ""),
    ViewDestination(1003, "portal", "search", ""),
    ViewDestination(1004, "portal", "settings", ""),
    ViewDestination(1005, "portal", "data", ""),
    ViewDestination(1006, "portal", "finance", ""),
    ViewDestination(1007, "portal", "search", "scan"),
    ViewDestination(1008, "portal", "map", ""),
    ViewDestination(1009, "portal", "calendar", ""),
    ViewDestination(1500, "portal", "finance", "orders"),
    ViewDestination(1501, "portal", "finance", "new-order", "create"),
    ViewDestination(1502, "portal", "finance", "pending"),
    ViewDestination(1503, "portal", "finance", "orders", "edit", "order_id"),
    ViewDestination(1504, "portal", "finance", "expense", "create"),
    ViewDestination(1505, "portal", "finance", "expense", "edit", "expense_id"),
    ViewDestination(1510, "portal", "finance", "receipts"),
    ViewDestination(1511, "portal", "finance", "receipts", "create"),
    ViewDestination(1512, "portal", "finance", "receipts", "edit", "receipt_id"),
    ViewDestination(1039, "portal", "files", ""),
    ViewDestination(1010, "portal", "logger", "main"),
    ViewDestination(1011, "portal", "logger", "task"),
    ViewDestination(1012, "portal", "logger", "list"),
    ViewDestination(1013, "portal", "logger", "events"),
    ViewDestination(1020, "portal", "notebook", "books"),
    ViewDestination(1021, "portal", "notebook", "book", requires="book_id"),
    ViewDestination(1022, "portal", "notebook", "page", requires="book_id,page_id"),
    ViewDestination(1030, "portal", "menu", "Main"),
    ViewDestination(1031, "portal", "menu", "Workspace"),
    ViewDestination(1032, "portal", "menu", "Projects"),
    ViewDestination(1520, "portal", "menu", "Projects", "open-project"),
    ViewDestination(1521, "portal", "menu", "Projects", "create"),
    ViewDestination(1522, "portal", "menu", "Projects", "edit", "project_id"),
    ViewDestination(1523, "portal", "menu", "Projects", "list"),
    ViewDestination(1033, "portal", "menu", "Finance"),
    ViewDestination(1034, "portal", "menu", "Search"),
    ViewDestination(1035, "portal", "menu", "PDB"),
    ViewDestination(1036, "portal", "plugins", "", requires="plugin_id"),
    ViewDestination(1037, "portal", "plugins", "menu", requires="plugin_id"),
    ViewDestination(1038, "portal", "plugins", "list", requires="plugin_id,view_id"),
    ViewDestination(1050, "portal", "plugins", "form", "create", "plugin_id,view_id"),
    ViewDestination(1051, "portal", "plugins", "form", "edit", "plugin_id,view_id,record_id"),
    ViewDestination(1052, "portal", "plugins", "detail", "detail", "plugin_id,view_id,record_id"),
    ViewDestination(1040, "portal", "settings", "registry"),
    ViewDestination(1041, "portal", "settings", "preferences"),
    ViewDestination(1042, "portal", "settings", "user"),
    ViewDestination(1043, "portal", "settings", "database"),
    ViewDestination(1044, "portal", "settings", "system"),
    ViewDestination(1045, "portal", "settings", "addons"),
    ViewDestination(1100, "portal", "products", "overview"),
    ViewDestination(1101, "portal", "products", "catalog"),
    ViewDestination(1102, "portal", "products", "catalog", "create"),
    ViewDestination(1103, "portal", "products", "catalog", "detail", "product_id"),
    ViewDestination(1104, "portal", "products", "catalog", "edit", "product_id"),
    ViewDestination(1110, "portal", "products", "inventory"),
    ViewDestination(1111, "portal", "products", "inventory", "detail", "stock_item_id"),
    ViewDestination(1112, "portal", "products", "stock-new"),
    ViewDestination(1113, "portal", "products", "prices"),
    ViewDestination(1114, "portal", "products", "storage-list"),
    ViewDestination(1115, "portal", "products", "manage"),
    ViewDestination(1116, "portal", "products", "price-history"),
    ViewDestination(1200, "portal", "fleet", "home"),
    ViewDestination(1201, "portal", "fleet", "database"),
    ViewDestination(1202, "portal", "fleet", "new", "create"),
    ViewDestination(1203, "portal", "fleet", "new", "edit", "vehicle_id"),
    ViewDestination(1204, "portal", "fleet", "vehicle-detail", requires="vehicle_id"),
    ViewDestination(1205, "portal", "fleet", "manage"),
    ViewDestination(1210, "portal", "fleet", "vin"),
    ViewDestination(1211, "portal", "fleet", "vin-new"),
    ViewDestination(1212, "portal", "fleet", "vin-edit", requires="vin_ref"),
    ViewDestination(1220, "portal", "fleet", "fuel"),
    ViewDestination(1221, "portal", "fleet", "fuel-log"),
    ViewDestination(1222, "portal", "fleet", "fuel-prices"),
    ViewDestination(1223, "portal", "fleet", "odometer"),
    ViewDestination(1224, "portal", "fleet", "odometer-log"),
    ViewDestination(2000, "prvex", "prvex", "overview"),
    ViewDestination(2001, "prvex", "prvex", "overview", "search", "query"),
    ViewDestination(2002, "prvex", "prvex", "catalog"),
    ViewDestination(2003, "prvex", "prvex", "catalog", "detail", "product_id"),
    ViewDestination(2004, "prvex", "prvex", "catalog", "create"),
    ViewDestination(2005, "prvex", "prvex", "catalog", "edit", "product_id"),
    ViewDestination(2010, "prvex", "prvex", "inventory"),
    ViewDestination(2011, "prvex", "prvex", "inventory", "detail", "stock_item_id"),
    ViewDestination(2012, "prvex", "prvex", "stock-new"),
    ViewDestination(2013, "prvex", "prvex", "weight-update"),
    ViewDestination(2014, "prvex", "prvex", "prices"),
    ViewDestination(2015, "prvex", "prvex", "settings"),
    ViewDestination(6020, "ositium", "notebook", "books"),
    ViewDestination(6021, "ositium", "notebook", "book", requires="book_id"),
    ViewDestination(6022, "ositium", "notebook", "page", requires="book_id,page_id"),
)


def registry_views(base, mode, editable=True):
    yield ViewDestination(base, "portal", "registry", mode)
    if editable:
        yield ViewDestination(base + 1, "portal", "registry", mode, "create")
        yield ViewDestination(base + 2, "portal", "registry", mode, "edit", "record_id")


VIEWS += (
    *registry_views(1300, "addresses"),
    *registry_views(1310, "contacts"),
    *registry_views(1320, "registry-types"),
    *registry_views(1330, "stock-locations"),
    ViewDestination(1333, "portal", "registry", "stock-locations", "detail", "record_id"),
    *registry_views(1340, "main-classifications", editable=False),
    *registry_views(1350, "product-categories"),
    *registry_views(1360, "product-subcategories"),
    *registry_views(1370, "task-groups"),
    *registry_views(1380, "note-books"),
    *registry_views(1390, "countries"),
    *registry_views(1395, "postal-codes"),
    *registry_views(1400, "fleet-types"),
    *registry_views(1410, "fleet-brands"),
    *registry_views(1420, "fleet-models"),
    *registry_views(1430, "fleet-body-types"),
    *registry_views(1440, "fleet-energy-sources"),
    *registry_views(1450, "finance-accounts"),
    *registry_views(1460, "payment-cards"),
    *registry_views(1470, "project-groups"),
    *registry_views(1480, "project-classes"),
)

BY_REFERENCE = {view.ref: view for view in VIEWS}

const state = {
  view: "dashboard",
  activeSection: "home",
  products: [],
  savedViews: [],
  productCategories: [],
  stockLocations: [],
  stock: [],
  prices: [],
  locations: [],
  units: [],
  vehicles: [],
  vins: [],
  settings: null,
  editingProductId: null,
  editingVehicleId: null,
  editingVin: null,
  username: "",
  profile: null,
  accessToken: localStorage.getItem("1ntdb-access-token") || sessionStorage.getItem("1ntdb-access-token") || "",
  preferences: { theme: "light", time_zone: "UTC" },
  productsSettings: false,
  scannedProduct: null,
  productEditorOpen: false,
  selectedProductId: null,
  selectedPdbRecordId: null,
  selectedVehicleId: null,
  fleetMode: "home",
  productsMode: "overview",
  lookupQuery: "",
  prvexQuery: "",
  prvexAddress: localStorage.getItem("1ntdb-prvex-address") || "",
  prvexGrouping: localStorage.getItem("1ntdb-prvex-grouping") || "shelf",
  selectedPrvexProductId: null,
  selectedStockId: null,
  standaloneTimtra: false,
  fuelRecords: [],
  authenticatedAt: null,
  openWorkspaces: [{ id: "dashboard", view: "dashboard", mode: "", label: "Home" }],
  activeWorkspaceId: "dashboard",
  nextWorkspaceId: 1,
  splitView: false,
  secondaryWorkspaceId: "",
  menuGroup: "",
  financeMode: "",
  registryMode: "addresses",
  registryReturnMode: "",
  notebookMode: "books",
  taskGroupId: null,
};

const views = {
  map: { code: "9030-1008", title: "Map", menu: [], actions: [] },
  dashboard: {
    code: "HOME",
    title: "Home",
    menu: ["Link", "Time tracking", "Calendar"],
    actions: [],
  },
  calendar: { code: "CAL", get title() { return settingsText("Calendar", "Kalenteri"); }, menu: [], actions: [] },
  data: { code: "DATA", title: "Data", menu: [], actions: [] },
  products: {
    code: "PDB",
    title: "Products",
    menu: [],
    actions: [["New product", () => resetProductForm()]],
  },
  prvex: { code: "PRVEX", title: "Prvex", menu: [], actions: [] },
  fleet: {
    code: "FLT",
    title: "Fleet",
    menu: ["Log odometer", "Add refueling", "Add service", "Settings"],
    actions: [],
  },
  settings: {
    code: "SYS",
    title: "Settings",
    menu: [],
    actions: [],
  },
  registry: { code: "SYS", title: "Registry", menu: [], actions: [] },
  plugins: { code: "ADD", title: "Add-ons", menu: [], actions: [] },
  notebook: { code: "DOC", title: "Notebook", menu: [], actions: [] },
  search: { code: "SRCH", title: "Search", menu: ["Main", "Scan"], actions: [] },
  logger: { code: "LOG", title: "Logger", menu: ["Main", "Task", "List", "Note"], actions: [] },
  timtra: { code: "TMS", title: "Time tracking", menu: ["Log in", "Start", "Event", "Log out", "Stop", "Ready", "Project", "State"], actions: [] },
  files: { code: "FILES", title: "File bank", menu: [], actions: [] },
  finance: { code: "FICO", title: "Finance", menu: [], actions: [] },
};

const notebookBooksPath = "/api/docart/books";
const registryTypesPath = "/api/settings/registry-types";
const taskGroupsPath = "/api/tasks/groups";
const viewSections = { calendar: "work", map: "search", files: "work", dashboard: "home", data: "data", products: "pdb", prvex: "pocket", fleet: "fleet", timtra: "home", logger: "work", notebook: "work", search: "search", settings: "settings", registry: "settings", finance: "finance" };
const contextItems = {
  home: [["Home", "dashboard"], ["Timtra", "timtra"]],
  work: [["Logger", "logger"], ["Tasks", "logger", "task"], ["Notebook", "notebook", "books"], ["File bank", "files"], ["Projects", "menu", "Projects"], ["Calendar", "calendar", "", "Kalenteri"]],
  data: [],
  pdb: [["PDB menu", "products", "overview"], ["Inventory", "products", "inventory"]],
  fleet: [["Fleet menu", "fleet", "home"], ["Database", "fleet", "database"], ["VIN", "fleet", "vin"], ["Refuelings", "fleet", "fuel-log"], ["Fuel prices", "fleet", "fuel-prices"]],
  finance: [["Add expense", "finance", "expense"], ["Orders", "finance", "orders"], ["New order", "finance", "new-order"], ["Pending confirmation", "finance", "pending"], ["Transactions", "finance"], ["Receipt bank", "finance", "receipts"], ["Budgets", null, "planned"]],
  search: [["Lookup", "search"], ["Advanced search", null, "planned"], ["Scan", "search", "scan"]],
  settings: [],
};

function settingsText(english, finnish) {
  return state.profile?.language === "fi" ? finnish : english;
}

function directoryLabel(group) {
  const finnish = { Calendar: "Kalenteri", Main: "Etusivu", Fleet: "Ajoneuvot", Workspace: "Työtila", Projects: "Projektit", Finance: "Talous", Search: "Haku", Settings: "Asetukset" };
  return settingsText(group, finnish[group] || group);
}

const fleetRegistryLabels = {
  types: ["Vehicle types", "Ajoneuvotyypit"],
  brands: ["Brands", "Merkit"],
  models: ["Models", "Mallit"],
  "body-types": ["Body types", "Korityypit"],
  "energy-sources": ["Energy sources", "Käyttövoimat"],
};

function registryTitle(mode) {
  const labels = {
    countries: settingsText("Countries", "Maat"),
    "postal-codes": settingsText("Postal codes", "Postinumerot"),
    addresses: settingsText("Addresses", "Osoitteet"),
    contacts: settingsText("Contacts", "Kontaktit"),
    "registry-types": settingsText("Types", "Tyypit"),
    "stock-locations": settingsText("Stock locations", "Varastopaikat"),
    "finance-accounts": settingsText("Bank accounts and cash", "Pankkitilit ja käteinen"),
    "payment-cards": settingsText("Payment cards", "Maksukortit"),
    "main-classifications": settingsText("Main classifications", "Pääluokittelut"),
    "product-subcategories": settingsText("Product subcategories", "Tuotteiden alaluokat"),
    "product-categories": settingsText("Product classifications", "Tuoteluokittelut"),
    "project-groups": settingsText("Project groups", "Projektiryhmät"),
    "project-classes": settingsText("Project classes", "Projektiluokat"),
    "task-groups": settingsText("Task Groups", "Tehtäväryhmät"),
    "note-books": settingsText("Manage Books", "Hallitse kirjoja"),
  };
  return labels[mode] || (fleetRegistryLabels[mode?.slice(6)] && settingsText(...fleetRegistryLabels[mode.slice(6)]));
}

const contentGrid = document.querySelector("#content-grid");
const railMenu = document.querySelector("#rail-menu");
const railFavorites = document.querySelector("#rail-favorites");
const mobileNavMenu = document.querySelector("#mobile-nav-menu");
const viewCode = document.querySelector("#view-code");
const viewTitle = document.querySelector("#view-title");
const quickActions = document.querySelector("#quick-actions");
const notice = document.querySelector("#notice");
const backendPill = document.querySelector("#backend-pill");
const loginStatus = document.querySelector("#login-status");
const navTabs = document.querySelectorAll(".nav-tab");
const mobileMenuToggle = document.querySelector("#mobile-menu-toggle");
const mobileMenuBackdrop = document.querySelector("#mobile-menu-backdrop");
const mobilePageTitle = document.querySelector("#mobile-page-title");
const mobileIndexDate = document.querySelector("#mobile-index-date");
const directory = document.querySelector("#app-directory");
const directoryItems = document.querySelector("#directory-items");
const directoryFilter = document.querySelector("#directory-filter");
document.documentElement.dataset.theme = "light";

const directoryGroups = [
  ["Main", [["Home", "dashboard"], ["Timtra", "timtra"]]],
  ["Fleet", contextItems.fleet],
  ["Workspace", contextItems.work],
  ["PDB", contextItems.pdb],
  ["Projects", [["Project management", "menu", "Projects"], ["Add-ons", "menu", "Projects"], ["Timtra", "timtra"]]],
  ["Finance", contextItems.finance],
  ["Search", contextItems.search],
  ["Settings", contextItems.settings],
];


const settingsSections = [
  ["registry", "Registry", "Rekisterit"], ["preferences", "Preferences", "Käyttöliittymä"],
  ["user", "User", "Käyttäjä"], ["database", "Database", "Tietokanta"], ["system", "System", "Järjestelmä"],
  ["addons", "Add-ons", "Lisäosat"]
];
const fleetActions = [
  ["open-vehicle", "Open vehicle", "Avaa ajoneuvo"],
  ["fuel", "Add refueling", "Lisää tankkaus"], ["odometer", "Update odometer", "Päivitä kilometrit"],
  ["station-prices", "Record station prices", "Kirjaa asemahinnat"],
];
const fleetManageActions = [
  ["new", "Add vehicle", "Lisää ajoneuvo"], ["vin-new", "Add VIN record", "Lisää VIN-tietue"],
];
const fleetOther = [
  ["fuel-log", "All refuelings", "Kaikki tankkaukset"], ["database", "Vehicle database", "Ajoneuvotietokanta"],
  ["vin", "VIN database", "VIN-tietokanta"], ["manage", "Manage", "Hallinta"],
];
const expandedDirectoryGroups = new Set();

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function addressChoiceLabel(address) {
  return [address.name, address.address1, address.city].filter(Boolean).join(" · ");
}

function showNotice(message, type = "info") {
  notice.textContent = message;
  notice.className = `notice ${type}`;
  notice.hidden = false;
  window.setTimeout(() => {
    notice.hidden = true;
  }, 4200);
}

async function api(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (state.accessToken) headers.Authorization = `Bearer ${state.accessToken}`;
  const response = await fetch(path, {
    ...options,
    headers,
  });
  if (!response.ok) {
    const body = await response.text();
    let message = body || `Request failed: ${response.status}`;
    try { message = JSON.parse(body).detail || message; } catch {}
    if (Array.isArray(message)) message = message.map(issue => [issue.loc?.slice(1).join("."),issue.msg].filter(Boolean).join(" · ")).join("\n");
    throw Object.assign(new Error(message), { status: response.status });
  }
  if (response.status === 204) return null;
  return response.json();
}

async function loadAll() {
  if (standaloneOsitium) {
    const token = state.accessToken;
    const preferences = await api("/api/auth/preferences").catch(() => ({}));
    if (token !== state.accessToken) return;
    state.preferences = preferences;
    applyInterfacePreferences();
    const tab = state.openWorkspaces[0];
    tab.view = state.view = "notebook";
    tab.notebook = mountOsitium(document.querySelector("#ositium"), {
      api, path: notebookBooksPath, t: settingsText, renderSheet: renderNotebookSheet,
    });
    return;
  }
  if (state.standaloneTimtra) {
    state.preferences = await api("/api/auth/preferences");
    applyInterfacePreferences();
    render();
    return;
  }
  const session = state.accessToken;
  const [products, vehicles, settings, vins, stock, prices, locations, units, preferences, fuelRecords, categories, stockLocations, fleetLookups, prefixes, catalogOptions, savedViews] = await Promise.all([
    api("/api/products"),
    api("/api/fleet/vehicles"),
    api("/api/settings"),
    api("/api/vin"),
    api("/api/stock"),
    api("/api/stock/prices"),
    api("/api/stock/price-locations"),
    api("/api/stock/units"),
    api("/api/auth/preferences"),
    api("/api/fleet/fuel"),
    api("/api/settings/product-categories/records"),
    api("/api/stock/locations"),
    api("/api/fleet/lookups"),
    api("/api/settings/system-prefixes"),
    api("/api/products/catalog/options"),
    api("/api/saved-views").catch(error => {
      if (error.status === 401 || error.status === 403) throw error;
      return null;
    }),
  ]);
  if (state.accessToken !== session) return;
  state.favoritesUnavailable = savedViews === null;
  state.savedViews = savedViews || [];
  for (const tab of state.openWorkspaces) {
    if (tab.content?.querySelector("[data-favorite-menu], .product-list")) tab.content = null;
  }
  state.catalogOptions = catalogOptions;
  state.products = products;
  state.entityPrefixes = new Map(prefixes.map(row => [row.entity_name, row.prefix]));
  state.productClasses = prefixes.filter(row => row.database_name === "products" && row.table_name === "products");
  setCategoryRecords(categories);
  state.stockLocations = stockLocations;
  refreshStockLocationChoices();
  state.fleetLookups = fleetLookups;
  state.vehicles = vehicles;
  state.settings = settings;
  state.vins = vins;
  state.stock = stock; state.prices = prices;
  for (const tab of state.openWorkspaces) {
    if (["products", "prvex"].includes(tab.view) && ["inventory", "storage-list", "price-history"].includes(tab.mode)) tab.content = null;
  }
  state.locations = locations;
  state.units = units;
  state.fuelRecords = fuelRecords;
  state.preferences = preferences;
  applyInterfacePreferences();
  if (backendPill) backendPill.textContent = settings.db_backend;
  render();
}

function applyInterfacePreferences() {
  document.querySelector("#current-date").textContent = homeDateLabel();
  document.documentElement.dataset.theme = state.preferences.theme || "light";
}

const workspaceSnapshotKeys = ["scannedProduct", "productsMode", "fleetMode", "loggerMode", "productsSettings", "productEditorOpen", "editingVehicleId", "editingProductId", "editingVin", "selectedProductId", "selectedPdbRecordId", "selectedStockId", "selectedVehicleId", "prvexQuery", "selectedPrvexProductId", "registryReturnMode"];

function rememberActiveWorkspace() {
  const tab = state.openWorkspaces.find(item => item.id === state.activeWorkspaceId);
  if (!tab) return;
  tab.view = state.view;
  tab.mode = workspaceModeFor(state.view);
  tab.snapshot = Object.fromEntries(workspaceSnapshotKeys.map(key => [key, state[key]]));
  if (state.view === "map") {
    stopPortalMap();
    tab.content = null;
    return;
  }
  if (contentGrid.childNodes.length) {
    tab.content = document.createDocumentFragment();
    while (contentGrid.firstChild) tab.content.append(contentGrid.firstChild);
  }
}

function restoreWorkspace(tab) {
  state.view = tab.view;
  if (tab.view === "finance") state.financeMode = tab.mode || "";
  state.activeSection = viewSections[tab.view] || "home";
  if (tab.snapshot) Object.assign(state, tab.snapshot);
  if (tab.view === "settings") state.settingsMode = tab.mode || "";
  if (tab.mode) {
    if (tab.view === "registry") state.registryMode = tab.mode;
    if (tab.view === "notebook") state.notebookMode = tab.mode;
    if (tab.view === "menu") state.menuGroup = tab.mode;
    if (tab.view === "plugins") state.pluginId = tab.mode;
    if (tab.view === "fleet") state.fleetMode = tab.mode;
    if (["products", "prvex"].includes(tab.view)) state.productsMode = tab.mode;
    if (tab.view === "logger") state.loggerMode = tab.mode;
  }
}

function workspaceModeFor(view) {
  if (view === "finance") return state.financeMode;
  if (view === "settings") return state.settingsMode || "";
  if (view === "menu") return state.menuGroup;
  if (view === "plugins") return state.pluginId;
  if (view === "registry") return state.registryMode;
  if (view === "notebook") return state.notebookMode;
  if (view === "fleet") return state.fleetMode;
  if (["products", "prvex"].includes(view)) return state.productsMode;
  if (view === "logger") return state.loggerMode || "main";
  return "";
}

function activateWorkspace(id) {
  if (id === state.activeWorkspaceId) return;
  const previousId = state.activeWorkspaceId;
  rememberActiveWorkspace();
  const tab = state.openWorkspaces.find(item => item.id === id);
  if (!tab) return;
  state.activeWorkspaceId = id;
  if (state.splitView && previousId && previousId !== id && state.openWorkspaces.some(item => item.id === previousId)) state.secondaryWorkspaceId = previousId;
  restoreWorkspace(tab);
  render();
}

function closeWorkspace(id, returnId) {
  if (!releaseNotebooks(state.openWorkspaces.filter(tab => tab.id === id))) return;
  if (state.secondaryWorkspaceId === id) state.secondaryWorkspaceId = "";
  if (id === state.activeWorkspaceId) rememberActiveWorkspace();
  state.openWorkspaces = state.openWorkspaces.filter(tab => tab.id !== id);
  if (state.activeWorkspaceId === id) {
    const tab = state.openWorkspaces.find(item => item.id === returnId) || state.openWorkspaces.at(-1);
    if (tab) { state.activeWorkspaceId = ""; activateWorkspace(tab.id); }
    else { state.activeWorkspaceId = ""; state.splitView = false; render(); }
    return;
  }
  renderChrome();
  renderSplitPane();
}

function workspaceBack(view, mode) {
  const active = state.openWorkspaces.find(tab => tab.id === state.activeWorkspaceId);
  const origin = active?.backOrigin;
  if (active && !browserDisplay.isMobile()) {
    closeWorkspace(active.id, origin?.id);
    return;
  }
  switchView(origin?.view || view, origin ? origin.mode : mode, { addTab: false });
  if (active) active.backOrigin = origin?.parent;
}

function switchView(view, mode, options = {}) {
  if (view === "search" && mode === "scan") {
    if (state.view !== "search") switchView("search");
    if (state.view === "search") openScanner("portal", runPortalSearch);
    return;
  }
  if (view === "notebook" && browserDisplay.isMobile()) {
    window.location.assign(ositiumUrl(mode));
    return;
  }
  const source = state.openWorkspaces.find(tab => tab.id === state.activeWorkspaceId);
  const stockDetail = options.stockId != null;
  const tracksOrigin = stockDetail || (view === "fleet" && mode === "vehicle-detail") || view === "registry" || (view === "settings" && mode);
  const origin = tracksOrigin && source && (stockDetail || view !== state.view || mode !== workspaceModeFor(view))
    ? { id: source.id, view: state.view, mode: workspaceModeFor(state.view), parent: source.backOrigin }
    : undefined;
  const reuseWorkspace = !stockDetail && (options.addTab === false || browserDisplay.isMobile());
  if (reuseWorkspace) {
    const active = state.openWorkspaces.find(tab => tab.id === state.activeWorkspaceId);
    if (active) {
      if (!releaseNotebooks([active])) return;
      active.content = null;
      if (view !== "logger" || mode !== "task") delete active.completedInTaskWindow;
    }
  } else rememberActiveWorkspace();
  if (["products", "prvex"].includes(view) && !["products", "prvex"].includes(state.view)) { state.productsMode = "overview"; state.selectedPdbRecordId = null; state.productsSettings = false; state.productEditorOpen = false; }
  if (view === "fleet" && state.view !== "fleet") { state.fleetMode = "home"; state.editingVehicleId = null; }
  if (["products", "prvex"].includes(view) && mode === "new") { state.editingProductId = null; state.productEditorOpen = true; state.productsSettings = false; }
  if (view === "settings") state.settingsMode = mode || "";
  if (view === "menu") state.menuGroup = mode || "";
  if (view === "plugins") state.pluginId = mode;
  if (view === "finance") state.financeMode = mode || "";
  if (view === "registry") {
    state.registryMode = mode;
    state.registryReturnMode = options.registryReturnMode || "";
  }
  if (view === "notebook") state.notebookMode = mode || "books";
  if (["products", "prvex"].includes(view) && ["overview", "inventory", "catalog", "stock-new", "weight-update", "prices", "price-history", "settings", "storage-list", "manage"].includes(mode)) { state.productsMode = mode; state.selectedPdbRecordId = null; state.productsSettings = false; state.productEditorOpen = false; }
  if (view === "fleet" && ["home", "manage", "odometer-log", "database", "vehicle-detail", "vin", "vin-new", "new", "fuel", "fuel-log", "fuel-prices", "odometer"].includes(mode)) {
    state.fleetMode = mode;
    if (mode === "new") state.editingVehicleId = null;
    if (mode === "vin-new") state.editingVin = null;
  }
  state.view = view;
  state.activeSection = viewSections[view] || state.activeSection;
  if (view === "logger") state.loggerMode = mode || "main";
  const labels = { dashboard: "Home", fleet: mode === "fuel" ? "Add refueling" : mode === "fuel-log" ? "Refuelings" : mode === "database" ? "Vehicles" : mode === "vin" ? "VIN database" : mode === "new" ? "Vehicle form" : "Fleet", products: mode === "catalog" ? "Catalog" : mode === "inventory" ? "Inventory" : "PDB", prvex: mode === "catalog" ? "Catalog" : mode === "inventory" ? "Inventory" : "Prvex", logger: mode === "task" ? "Tasks" : "Logger", timtra: "Timtra", finance: "Finance", search: "Search", settings: "Settings", data: "Data" };
  if (reuseWorkspace) {
    state.view = view;
    if (!state.openWorkspaces.some(tab => tab.id === state.activeWorkspaceId)) {
      const id = `workspace-${state.nextWorkspaceId++}`;
      state.openWorkspaces.push({ id, view, mode: mode || "", label: labels[view] || views[view]?.title || view });
      state.activeWorkspaceId = id;
    }
  } else {
    const workspaceMode = workspaceModeFor(view);
    const existing = state.openWorkspaces.find(tab => tab.view === view && tab.stockId === options.stockId &&
      (view !== "products" || !["catalog", "inventory"].includes(workspaceMode) || (tab.favoriteId === options.favorite?.id &&
        !(options.favorite && tab.content?.querySelector("#product-form")))) &&
      tab.searchRecordId === options.recordId && (tab.mode || "") === workspaceMode &&
      (view !== "registry" || (tab.snapshot?.registryReturnMode || "") === state.registryReturnMode));
    if (existing) {
      state.activeWorkspaceId = existing.id;
      restoreWorkspace(existing);
    } else {
      const id = `workspace-${state.nextWorkspaceId++}`;
      const code = "";
      const label = view === "menu" ? `${mode} menu` : labels[view] || views[view]?.title || view;
      state.openWorkspaces.push({ id, code, view, mode: workspaceMode, label });
      state.activeWorkspaceId = id;
    }
  }
  const destination = state.openWorkspaces.find(tab => tab.id === state.activeWorkspaceId);
  destination.searchRecordId = options.recordId;
  if (reuseWorkspace) {
    delete destination.favoriteId;
    delete destination.catalogFilters;
  }
  if (options.favorite) {
    destination.favoriteId = options.favorite.id;
    destination.catalogFilters = options.favorite.filters;
    destination.content = null;
    state.selectedPdbRecordId = null;
    state.productEditorOpen = state.productsSettings = false;
  }
  if (options.recordId != null) {
    destination.content = null;
    if (view === "products") {
      state.selectedPdbRecordId = options.recordId;
      state.productsSettings = state.productEditorOpen = false;
    }
    if (view === "registry") destination.openRegistryId = options.recordId;
  }
  if (stockDetail) {
    destination.stockId = options.stockId;
    destination.content = null;
    state.selectedPdbRecordId = state.selectedStockId = options.stockId;
  } else if (reuseWorkspace) delete destination.stockId;
  if (origin || !tracksOrigin) destination.backOrigin = origin;
  if (view === "fleet" && mode === "vehicle-detail" && options.vehicleId != null) {
    state.selectedVehicleId = options.vehicleId;
    state.openWorkspaces.find(tab => tab.id === state.activeWorkspaceId).content = null;
  }
  render();
}

function renderChrome() {
  const ositium = document.querySelector("#open-ositium");
  ositium.hidden = state.view !== "notebook" || !state.activeWorkspaceId;
  ositium.href = ositiumUrl(state.notebookMode);
  ositium.textContent = settingsText("Open Ositium in a separate tab ↗", "Avaa Ositium uuteen välilehteen ↗");
  const view = views[state.view] || views.dashboard;
  document.querySelector(".directory-heading strong").textContent = settingsText("Application menu", "Sovellusvalikko");
  document.querySelector("#directory-toggle").ariaLabel = settingsText("Open application menu", "Avaa sovellusvalikko");
  document.querySelector("#directory-toggle").title = settingsText("Application menu", "Sovellusvalikko");
  document.querySelector("#directory-close").ariaLabel = settingsText("Close menu", "Sulje valikko");
  document.querySelector('label[for="directory-filter"]').textContent = settingsText("Filter menu", "Suodata valikkoa");
  directoryFilter.placeholder = settingsText("Filter menu…", "Suodata valikkoa…");
  directory.ariaLabel = settingsText("Application menu", "Sovellusvalikko");
  viewCode.textContent = state.view === "menu" ? state.menuGroup.toUpperCase() : view.code;
  viewTitle.textContent = state.view === "menu" ? `${state.menuGroup} menu` : state.view === "prvex" ? ({ overview: "Prvex", catalog: settingsText("Product catalog", "Tuotekatalogi"), inventory: settingsText("Inventory & balances", "Varasto ja saldot"), "stock-new": settingsText("Add inventory item", "Lisää varastotuote") }[state.productsMode] || "Prvex") : state.view === "settings" ? workspaceLabel("settings", state.settingsMode) : view.title;
  if (state.view === "registry") viewTitle.textContent = registryTitle(state.registryMode);
  if (state.view === "notebook") viewTitle.textContent = workspaceLabel("notebook");
  if (state.view === "logger") viewTitle.textContent = workspaceLabel("logger", state.loggerMode);
  if (state.view === "fleet" && ["home", "manage", "odometer-log", "fuel-prices"].includes(state.fleetMode)) viewTitle.textContent = workspaceLabel("fleet", state.fleetMode);

  quickActions.innerHTML = "";
  view.actions.forEach(([label, handler]) => {
    if (state.view === "products" && !state.productsSettings) return;
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", handler);
    quickActions.appendChild(button);
  });

  railFavorites.innerHTML = "";
  const sideRail = document.querySelector(".side-rail");
  const favoritesPanel = document.querySelector("#favorites-panel");
  const menuPanel = document.querySelector("#menu-panel");
  const datePanel = document.querySelector("#date-panel");
  const favoritesHeading = document.querySelector("#favorites-heading");
  const hasActiveWorkspace = state.openWorkspaces.some(tab => tab.id === state.activeWorkspaceId);
  const isDashboard = state.view === "dashboard" && hasActiveWorkspace;
  const hasFavorites = isDashboard;
  const hasDate = isDashboard;
  const hasMenu = isDashboard;
  const fullFleetView = state.view === "fleet" && ["database", "vehicle-detail", "vin", "fuel-log", "fuel-prices", "odometer-log"].includes(state.fleetMode);
  const pdbDetailOpen = state.view === "products" && ["inventory", "catalog"].includes(state.productsMode) && state.selectedPdbRecordId !== null;
  const fullProductView = ["products", "prvex"].includes(state.view) && ["inventory", "catalog", "price-history"].includes(state.productsMode) && !pdbDetailOpen && !state.productEditorOpen;
  const fullTableView = fullFleetView || fullProductView;
  const formFocus = pdbDetailOpen || (["products", "prvex"].includes(state.view) && (state.productEditorOpen || ["stock-new", "weight-update", "prices"].includes(state.productsMode))) || (state.view === "fleet" && ["new", "vin-new", "vin-edit", "odometer", "fuel", "database", "vin"].includes(state.fleetMode));
  favoritesPanel.hidden = !isDashboard && !hasFavorites;
  datePanel.hidden = !hasDate;
  menuPanel.hidden = !hasMenu;
  sideRail.hidden = !isDashboard;
  const workspace = document.querySelector(".workspace");
  workspace.classList.toggle("rail-hidden", !isDashboard);
  workspace.classList.toggle("time-tracking-view", state.view === "timtra");
  workspace.classList.toggle("dashboard-workspace", isDashboard);
  workspace.classList.toggle("data-workspace", state.view === "data");
  workspace.classList.toggle("finance-workspace", state.view === "finance");
  workspace.classList.toggle("fleet-full-workspace", fullTableView);
  document.body.classList.toggle("fleet-fullscreen", fullTableView);
  document.body.classList.toggle("prvex-mode", state.view === "prvex");
  document.body.classList.toggle("timtra-standalone", state.standaloneTimtra);
  document.querySelector("#global-search-input").placeholder = state.view === "prvex"
    ? settingsText("Search by name, EAN/UPC, or 1NT-ID…", "Hae nimellä, EAN/UPC-koodilla tai 1NT-ID:llä…")
    : settingsText("Search by name, text or 1NT-ID…", "Hae nimellä, tekstillä tai 1NT-ID:llä…");
  document.querySelector('label[for="command-input"]').textContent = settingsText("Command line", "Komentorivi");
  document.querySelector("#command-input").placeholder = settingsText("Command line unavailable", "Komentorivi pois käytöstä");
  workspace.classList.toggle("form-focus", formFocus);
  workspace.classList.toggle("split-workspace", state.splitView);
  document.querySelector("#split-pane").hidden = !state.splitView;
  const displayName = state.profile?.display_name || state.username;
  document.querySelector("#mobile-username").textContent = displayName || "Preview user";
  document.querySelector(".mobile-avatar").textContent = (displayName || "1").slice(0, 1).toUpperCase();
  if (isDashboard) {
    favoritesHeading.textContent = "Shortcuts";
    sideRail.append(datePanel, menuPanel, favoritesPanel);
  } else {
    favoritesHeading.textContent = "Favorites";
    sideRail.append(favoritesPanel, menuPanel, datePanel);
  }
  // Home shortcuts stay empty until their contents are defined.
  railMenu.innerHTML = "";
  const menuItems = state.view === "products" ? []
    : state.view === "fleet" && state.fleetMode === "database" ? ["Back"]
      : state.view === "fleet" && state.fleetMode === "vin-new" ? ["Back to VINs", "Back"]
    : state.view === "fleet" && state.fleetMode.startsWith("vin") ? ["Back"]
      : view.menu;
  menuItems.forEach((item, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = item === "Link" ? "1NT-Link" : directoryLabel(item);
    button.addEventListener("click", () => {
      handleMenuAction(item);
      closeMobileMenu();
    });
    railMenu.appendChild(button);
  });

  navTabs.forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.section === state.activeSection);
  });

  renderDirectory();
  const contextNav = document.querySelector("#context-nav");
  contextNav.innerHTML = (contextItems[state.activeSection] || []).map(([label, target, mode]) => {
    if (target === "calendar") label = views.calendar.title;
    let active = target === state.view && mode !== "scan";
    if (target === "logger") active = active && (mode ? mode === state.loggerMode : state.loggerMode === "main");
    if (target === "fleet") active = active && (!mode || mode === state.fleetMode);
    if (target === "products") active = active && (mode === state.productsMode || (!mode && state.productsMode === "overview"));
    if (target === "finance") active = active && (mode || "") === state.financeMode;
    const planned = mode === "planned";
    return `<button type="button" class="context-tab${active ? " active" : ""}${planned ? " context-planned" : ""}" ${target ? `data-context-view="${target}"` : ""} ${mode && !planned ? `data-context-mode="${mode}"` : ""} ${planned ? "data-context-planned" : ""}>${escapeHtml(label)}${planned ? `<small>Later</small>` : ""}</button>`;
  }).join("");
  contextNav.querySelectorAll("[data-context-view]").forEach((button) => button.addEventListener("click", () => switchView(button.dataset.contextView, button.dataset.contextMode)));
  contextNav.querySelectorAll("[data-context-planned]").forEach((button) => button.addEventListener("click", () => showNotice(`${button.textContent.replace("Later", "").trim()} is planned for a later release.`)));

  const workspaceTabs = document.querySelector("#workspace-tabs");
  workspaceTabs.innerHTML = state.openWorkspaces.map(tab => {
    const label = tab.view === "settings" ? directoryLabel("Settings") : tab.view === "registry" ? registryTitle(tab.mode) : tab.label;
    return `<div class="workspace-tab${tab.id === state.activeWorkspaceId ? " active" : ""}"><button type="button" data-workspace-id="${escapeHtml(tab.id)}">${escapeHtml(label)}</button><button type="button" class="workspace-tab-close" aria-label="${settingsText("Close", "Sulje")} ${escapeHtml(label)}" data-close-workspace="${escapeHtml(tab.id)}">×</button></div>`;
  }).join("") + `<div class="workspace-tab-actions"><button type="button" data-close-all>Close all</button><button type="button" data-split-toggle>${state.splitView ? "Split: on" : "Split"}</button></div>`;
  workspaceTabs.querySelectorAll("[data-workspace-id]").forEach(button => button.addEventListener("click", () => activateWorkspace(button.dataset.workspaceId)));
  workspaceTabs.querySelectorAll("[data-close-workspace]").forEach(button => button.addEventListener("click", event => {
    event.stopPropagation();
    const id = button.dataset.closeWorkspace;
    closeWorkspace(id);
  }));
  workspaceTabs.querySelector("[data-close-all]").addEventListener("click", () => {
    if (!releaseNotebooks(state.openWorkspaces)) return;
    if (state.activeWorkspaceId) rememberActiveWorkspace();
    state.openWorkspaces = [];
    state.activeWorkspaceId = "";
    state.secondaryWorkspaceId = "";
    state.splitView = false;
    state.view = "dashboard";
    state.activeSection = "home";
    render();
  });
  workspaceTabs.querySelector("[data-split-toggle]").addEventListener("click", () => {
    state.splitView = !state.splitView;
    if (state.splitView) state.secondaryWorkspaceId = state.openWorkspaces.find(tab => tab.id !== state.activeWorkspaceId)?.id || "";
    else state.secondaryWorkspaceId = "";
    render();
  });
  const splitSelect = document.querySelector("#split-workspace-select");
  splitSelect.innerHTML = state.openWorkspaces.filter(tab => tab.id !== state.activeWorkspaceId).map(tab => `<option value="${escapeHtml(tab.id)}" ${tab.id === state.secondaryWorkspaceId ? "selected" : ""}>${escapeHtml(tab.label)}</option>`).join("");
  splitSelect.disabled = !splitSelect.options.length;
  if (!splitSelect.value && splitSelect.options.length) state.secondaryWorkspaceId = splitSelect.value;
  splitSelect.onchange = () => { state.secondaryWorkspaceId = splitSelect.value; render(); };
  document.querySelector("#focus-split-workspace").disabled = !state.secondaryWorkspaceId;
  document.querySelector("#focus-split-workspace").onclick = () => { if (state.secondaryWorkspaceId) activateWorkspace(state.secondaryWorkspaceId); };

  mobileNavMenu.innerHTML = "";
  const mobilePages = directoryGroups.map(([label]) => [label, label]);
  mobilePages.forEach(([label, target]) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = directoryLabel(label);
    if (state.view === target) button.classList.add("active");
    button.addEventListener("click", () => {
      if (label === "Settings") switchView("settings", undefined, { addTab: false });
      else if (label === "Fleet") switchView("fleet", "home", { addTab: false });
      else switchView("menu", label, { addTab: false });
      closeMobileMenu();
    });
    mobileNavMenu.appendChild(button);
  });
  const mobileContextMenu = document.querySelector("#mobile-context-menu");
  const mobileContextHeading = document.querySelector("#mobile-context-heading");
  mobileContextHeading.textContent = `${view.title} section`;
  mobileContextMenu.innerHTML = (contextItems[state.activeSection] || []).map(([label, target, mode]) => {
    if (target === "calendar") label = views.calendar.title;
    const active = target === state.view && (target === "calendar" || (target === "fleet" && (!mode || mode === state.fleetMode)) || (target === "products" && mode === state.productsMode) || (target === "logger" && (mode ? mode === state.loggerMode : state.loggerMode === "main")) || (target === "finance" && (mode || "") === state.financeMode) || target === "notebook");
    return `<button type="button" class="${active ? "active" : ""}" ${target ? `data-mobile-view="${target}"` : ""} ${mode && mode !== "planned" ? `data-mobile-mode="${mode}"` : ""} ${mode === "planned" ? "data-mobile-planned" : ""}>${escapeHtml(label)}</button>`;
  }).join("");
  mobileContextMenu.querySelectorAll("[data-mobile-view]").forEach(button => button.addEventListener("click", () => { switchView(button.dataset.mobileView, button.dataset.mobileMode); closeMobileMenu(); }));
  mobileContextMenu.querySelectorAll("[data-mobile-planned]").forEach(button => button.addEventListener("click", () => showNotice(`${button.textContent} is planned for a later release.`)));
  const pageLabels = { calendar: views.calendar.title, dashboard: "Home", data: "Data", products: "PDB", fleet: "Fleet", settings: "Settings", registry: registryTitle(state.registryMode), notebook: workspaceLabel("notebook"), search: "Search", logger: workspaceLabel("logger", state.loggerMode), timtra: "Timtra", finance: "FiCo" };
  mobilePageTitle.textContent = state.view === "settings" ? directoryLabel("Settings") : pageLabels[state.view] || "Index";
  if (state.view === "registry") mobilePageTitle.textContent = registryTitle(state.registryMode);
  mobileIndexDate.textContent = state.view === "dashboard" ? homeDateLabel() : "";
}

function isoWeek(date) {
  const thursday = new Date(date);
  thursday.setUTCDate(thursday.getUTCDate() + 4 - (thursday.getUTCDay() || 7));
  const jan1 = Date.UTC(thursday.getUTCFullYear(), 0, 1);
  return Math.ceil(((thursday - jan1) / 86400000 + 1) / 7);
}

// Use local calendar dates like Home, with UTC midnight for DST-safe arithmetic.
function calendarDate(date = new Date()) {
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
}

function homeDateLabel(date = new Date()) {
  return `${displayWallTime(wallTime(date, dateTimeFormat("local")).slice(0,10))} (VK ${isoWeek(calendarDate(date))})`;
}

function calendarWeeks(year, month) {
  const first = new Date(Date.UTC(year, month, 1));
  const offset = (first.getUTCDay() + 6) % 7;
  const length = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return Array.from({ length: Math.ceil((offset + length) / 7) }, (_, row) =>
    Array.from({ length: 7 }, (_, column) => new Date(Date.UTC(year, month, 1 - offset + row * 7 + column))));
}

function renderCalendar() {
  const t = settingsText;
  const locale = t("en-GB", "fi-FI");
  const monthLabel = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" });
  const dateLabel = new Intl.DateTimeFormat(locale, { dateStyle: "full", timeZone: "UTC" });
  const days = t(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], ["Ma", "Ti", "Ke", "To", "Pe", "La", "Su"]);
  contentGrid.innerHTML = `<section class="month-calendar" lang="${locale}">
    <div class="month-toolbar">
      <button type="button" data-month="today">${t("Today", "Tänään")}</button>
      <button type="button" data-month="-1" aria-label="${t("Previous month", "Edellinen kuukausi")}">‹</button>
      <button type="button" data-month="1" aria-label="${t("Next month", "Seuraava kuukausi")}">›</button>
      <h2 aria-live="polite"></h2>
    </div>
    <table>
      <colgroup><col class="month-week"><col span="7"></colgroup>
      <thead><tr><th scope="col" aria-label="${t("Week", "Viikko")}">${t("Wk", "Vk")}</th>
        ${days.map(day => `<th scope="col">${day}</th>`).join("")}</tr></thead>
      <tbody></tbody>
    </table>
  </section>`;
  const panel = contentGrid.querySelector(".month-calendar");
  const table = panel.querySelector("table");
  let month = calendarDate();
  month.setUTCDate(1);
  function draw() {
    const today = calendarDate();
    const label = monthLabel.format(month);
    panel.querySelector("h2").textContent = label;
    table.setAttribute("aria-label", label);
    const weeks = calendarWeeks(month.getUTCFullYear(), month.getUTCMonth());
    panel.querySelector("tbody").innerHTML = weeks.map(week => `<tr>
      <th scope="row">${isoWeek(week[0])}</th>
      ${week.map(day => `<td class="${day.getUTCMonth() === month.getUTCMonth() ? "" : "outside-month"}">
        <time datetime="${day.toISOString().slice(0, 10)}" aria-label="${dateLabel.format(day)}"${+day === +today ? ' aria-current="date"' : ""}>${day.getUTCDate()}</time>
      </td>`).join("")}</tr>`).join("");
  }
  panel.querySelectorAll("[data-month]").forEach(button => {
    button.onclick = () => {
      if (button.dataset.month === "today") {
        month = calendarDate();
        month.setUTCDate(1);
      } else {
        month.setUTCMonth(month.getUTCMonth() + Number(button.dataset.month));
      }
      draw();
    };
  });
  draw();
}

function renderDirectory() {
  const query = directoryFilter.value.trim().toLocaleLowerCase();
  const matches = text => text.toLocaleLowerCase().includes(query);
  directoryItems.replaceChildren();
  for (const [group, defaults] of directoryGroups) {
    const label = directoryLabel(group);
    const entries = group === "Settings" || group === "Fleet"
      ? (group === "Settings" ? settingsSections : fleetActions).map(([id,en,fi]) =>
        [settingsText(en,fi), group === "Settings" ? "settings" : "fleet", id, en + " " + fi])
      : group === "PDB" ? [
          [settingsText("Open product", "Avaa tuote"), "products", "open-stock", "open product avaa tuote"],
          [settingsText("Update product price", "Päivitä tuotteen hinta"), "products", "prices", "price hinta"],
          [settingsText("Inventory", "Inventaario"), "products", "inventory", "inventory inventaario varasto"],
        ] : group === "Finance"
          ? ["Add expense", "Pending confirmation", "New order", "Receipt bank"]
              .map(title => defaults.find(([name]) => name === title)).filter(Boolean)
          : defaults;
    const groupMatch = matches(group + " " + label);
    const children = entries.filter(([name,,, keywords]) => groupMatch || matches(name + " " + (keywords || "")));
    if (!groupMatch && !children.length) continue;
    const section = document.createElement("section");
    section.className = "directory-group";
    const expanded = expandedDirectoryGroups.has(group) || Boolean(query && !groupMatch);
    section.innerHTML = `<div class="directory-group-row"><button type="button" class="directory-group-title" data-directory-group>${escapeHtml(label)}</button>
      <button type="button" class="directory-expand" aria-label="${escapeHtml(settingsText("Submenu", "Alavalikko") + " · " + label)}"
        aria-controls="directory-sub-${group}" aria-expanded="${expanded}">›</button></div>
      <div class="directory-sub" id="directory-sub-${group}" ${expanded ? "" : "hidden"}></div>`;
    directoryItems.append(section);
    section.querySelector("[data-directory-group]").onclick = () => {
      closeDirectory();
      if (group === "Settings") switchView("settings");
      else if (group === "Fleet") switchView("fleet","home");
      else if (group === "PDB") switchView("products","overview");
      else switchView("menu",group);
    };
    const list = section.querySelector(".directory-sub");
    const toggle = section.querySelector(".directory-expand");
    toggle.onclick = () => {
      list.hidden = !list.hidden;
      toggle.setAttribute("aria-expanded", String(!list.hidden));
      if (list.hidden) expandedDirectoryGroups.delete(group);
      else expandedDirectoryGroups.add(group);
    };
    for (const [name,view,mode] of children) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = view === "calendar" ? views.calendar.title : name;
      button.disabled = !view || mode === "planned";
      button.onclick = () => {
        closeDirectory();
        if (group === "Fleet" && mode === "open-vehicle") {
          openFleetVehiclePicker();
        } else if (group === "Fleet" && mode === "station-prices") {
          switchView("fleet","home");
          openStationPriceDialog();
        } else if (group === "PDB" && mode === "open-stock") {
          switchView("products", "overview");
          contentGrid.querySelector("#stock-picker").showModal();
        } else {
          if (group === "PDB" && mode === "prices") state.selectedProductId = null;
          switchView(view, mode);
        }
      };
      list.append(button);
    }
  }
}

function openDirectory() {
  directory.classList.add("open");
  directory.setAttribute("aria-hidden", "false");
  document.querySelector("#directory-toggle").setAttribute("aria-expanded", "true");
  document.querySelector("#directory-backdrop").hidden = false;
  directoryItems.querySelector("[data-directory-group]")?.focus({ preventScroll: true });
}

function closeDirectory() {
  directory.classList.remove("open");
  directory.setAttribute("aria-hidden", "true");
  document.querySelector("#directory-toggle").setAttribute("aria-expanded", "false");
  document.querySelector("#directory-backdrop").hidden = true;
}

function selectMainView(view) {
  if (view === "products") { state.productsMode = "overview"; state.selectedPdbRecordId = null; state.productsSettings = false; state.productEditorOpen = false; }
  switchView(view, view === "fleet" ? "home" : undefined);
}

function setMobileMenuOpen(open) {
  document.querySelector(".workspace").classList.toggle("mobile-menu-open", open);
  mobileMenuToggle.setAttribute("aria-expanded", String(open));
  mobileMenuToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  mobileMenuBackdrop.hidden = !open;
}

function closeMobileMenu() { setMobileMenuOpen(false); }

function handleMenuAction(item) {
  if (state.view === "dashboard") {
    if (item === "Link") switchView("search");
    else if (item === "Time tracking") switchView("timtra");
    else if (item === "Calendar") switchView("calendar");
  } else if (state.view === "products") {
    if (item === "Add to inventory") { state.productsMode="stock-new"; render(); }
    else if (item === "Price history") { state.productsMode="prices"; render(); }
    else if (item === "Check identifier") switchView("search");
    else if (item === "Settings") {
      state.productsMode = "";
      state.productsSettings = true;
      state.productEditorOpen = false;
      render();
    } else if (item === "Back") { state.productsSettings = false; state.productEditorOpen = false; render(); }
    else if (item === "Create new product" || item === "Link to new identifier") { state.productEditorOpen = true; state.editingProductId = null; render(); }
    else if (item === "Create temporary") showNotice("Temporary product records are not part of this first version.");
  } else if (state.view === "fleet") {
    if (item === "Settings") switchView("settings");
    else if (item === "Database") switchView("fleet", "database");
    else if (item === "VIN's") switchView("fleet", "vin");
    else if (item === "Log odometer") switchView("fleet", "odometer");
    else if (item === "Add refueling") switchView("fleet", "fuel");
    else if (item === "Add service") showNotice("Service records are planned for a later version.");
    else if (item === "Add new") switchView("fleet", "new");
    else if (item === "Add") { state.editingVin=null; state.fleetMode = "vin-new"; render(); }
    else if (item === "Back to VINs") { state.fleetMode = "vin"; render(); }
    else if (item === "Back") { state.fleetMode = "home"; render(); }
  } else if (state.view === "timtra") {
    contentGrid.querySelector(`[data-timtra="${item}"]`)?.click();
  } else if (state.view === "logger") {
    if (item === "Main") { state.loggerMode = "main"; renderLogger("main"); }
    else if (item === "Task" || item === "List") { state.loggerMode = item.toLowerCase(); renderLogger(item.toLowerCase()); }
    else showNotice("Note entry is not available in this version.");
  } else if (state.view === "search") {
    if (item === "Scan") switchView("search", "scan");
    else document.querySelector("#search-value")?.focus();
  }
}

function renderDashboard() {
  contentGrid.innerHTML = `
    <div class="home-dashboard">
      <section class="home-card home-summary">
        <p class="eyebrow">PERSONAL WORKSPACE</p>
        <div class="home-todo-heading">
          <h2>Home</h2>
          <button type="button" class="home-text-link" data-home-calendar>${settingsText("Open calendar", "Avaa kalenteri")} →</button>
        </div>
        <p>Welcome to your 1ntdb workspace. Open an area from the application menu.</p>
      </section>
      <section class="home-card home-todo">
        <div class="home-todo-heading">
          <h2>To Do</h2>
          <button type="button" class="home-text-link" data-home-tasks>Open task list →</button>
        </div>
        <p>Your personal task list will appear here.</p>
      </section>
    </div>
  `;
  contentGrid.querySelector('[data-home-calendar]').onclick = () => switchView("calendar");
  contentGrid.querySelector('[data-home-tasks]').addEventListener('click', () => switchView('logger', 'task'));
}
function displayWallTime(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(value);
  if (!match) return value ?? "";
  const [,year,month,day,hour,minute,second] = match;
  const dates = {dmy_dot: `${day}.${month}.${year}`, ymd_dash: `${year}-${month}-${day}`, mdy_slash: `${month}/${day}/${year}`};
  const date = dates[state.preferences.date_format] || dates.dmy_dot;
  if (!hour) return date;
  if (state.preferences.time_format === "12h") return `${date} ${Number(hour) % 12 || 12}:${minute} ${Number(hour) < 12 ? "AM" : "PM"}`;
  return date + " " + hour + ":" + minute + (state.preferences.time_format === "24h_seconds" ? ":" + (second || "00") : "");
}

function trackedTime(value) {
  if (value == null || value === "") return "";
  if (typeof value === "string" && !/^\d{4}-\d{2}-\d{2}[T ]/.test(value)) return displayWallTime(value);
  const instant = new Date(value);
  if (!Number.isFinite(instant.getTime())) return String(value);
  return displayWallTime(wallTime(instant, dateTimeFormat(state.preferences.time_zone)));
}

function displayTimeElement(value) {
  return `<time data-display-time="${escapeHtml(value ?? "")}">${escapeHtml(trackedTime(value))}</time>`;
}

function dateTimeFormat(timeZone) {
  const options = { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" };
  try {
    return new Intl.DateTimeFormat("en-GB", { ...options, timeZone: timeZone === "local" ? undefined : timeZone || "UTC" });
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" });
  }
}

function wallTime(value, formatter) {
  const parts = Object.fromEntries(formatter.formatToParts(value).map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}`;
}

function utcCandidates(localTime, formatter) {
  const wallMillis = Date.parse(`${localTime}Z`);
  if (!Number.isFinite(wallMillis)) return [];
  const day = 86400000;
  const samples = [wallMillis - day, wallMillis, wallMillis + day];
  const offsets = new Set(samples.map(sample => Date.parse(`${wallTime(sample, formatter)}Z`) - sample));
  return [...offsets].map(offset => wallMillis - offset)
    .filter(instant => wallTime(instant, formatter) === localTime).sort((a, b) => a - b);
}

function fuelWallTime(value, formatter) {
  if (!value) return "";
  const stored = String(value);
  const displayed = stored.endsWith("Z") ? wallTime(Date.parse(stored), formatter) : stored;
  return displayed.replace("T", " ").slice(0, 19);
}

function fuelRecordTime(value, formatter) {
  return displayWallTime(fuelWallTime(value, formatter));
}

function barcodeQuery(value) {
  const isbn = value.replace(/[-\s]/g, "").toUpperCase();
  if (!/^\d{4}-\d+$/.test(value) && scannedIdentifierType(isbn).startsWith("isbn")) return isbn;
  const digits = value.replace(/\s/g, "");
  return /^\d+$/.test(digits) && [8, 12, 13, 14].includes(digits.length) ? digits : value;
}

function visibleIdentifier(product) {
  return product.identifier_display?.replaceAll(" ", "\u00a0") || product.identifier;
}

function scannedIdentifierType(code, format = "") {
  const isbn = code.replace(/[- ]/g, "").toUpperCase();
  if (/^\d{9}[\dX]$/.test(isbn) &&
      [...isbn].reduce((sum, digit, i) => sum + (digit === "X" ? 10 : Number(digit)) * (10 - i), 0) % 11 === 0) return "isbn10";
  const gtin = /^\d+$/.test(isbn) && [8, 12, 13, 14].includes(isbn.length) &&
    [...isbn].reverse().reduce((sum, digit, i) => sum + Number(digit) * (i % 2 ? 3 : 1), 0) % 10 === 0;
  if (gtin && isbn.length === 13 && /^(978|979(?!0))/.test(isbn)) return "isbn13";
  const formats = {ean_13: "ean13", ean_8: "ean8", upc_a: "upca", upc_e: "upce"};
  if (format && format !== "unknown") return formats[format] || format;
  return gtin ? {8: "ean8", 12: "upca", 13: "ean13", 14: "gtin14"}[isbn.length] : "other";
}

function productSearchControl(field) {
  return `<div><label>${settingsText("Product", "Tuote")}<input type="search" autocomplete="off" placeholder="${settingsText("Name, barcode or 1NT-ID", "Nimi, viivakoodi tai 1NT-ID")}" required></label><input type="hidden" name="${field}"><div data-product-choices class="price-product-choices"></div></div>`;
}

function productPriceForm() {
  const t = settingsText;
  const now = wallTime(Date.now(), dateTimeFormat(state.preferences.time_zone)).slice(0, 16);
  return `<section class="panel">
    <h2>${t("Record a price", "Lisää hinta")}</h2>
    <form id="price-form" class="editor-form">
      <label>${t("Store location", "Kaupan sijainti")}
        <select name="location_ref">
          <option value="">${t("No location", "Ei sijaintia")}</option>
          ${state.locations.map(location => `<option value="${location.id}">${escapeHtml(location.name)}${location.city ? ` · ${escapeHtml(location.city)}` : ""}</option>`).join("")}
        </select>
      </label>
      <label>${t("Date and time", "Päivämäärä ja kellonaika")}
        <input name="price_date" type="datetime-local" value="${now}" required>
      </label>
      ${productSearchControl("product_id")}
      <div class="price-amount">
        <label>${t("Price", "Hinta")}<input name="price" type="number" step="0.01" required></label>
        <label>${t("Currency", "Valuutta")}<select name="currency" required>${currencyOptions()}</select></label>
      </div>
      <label>${t("Info", "Lisätiedot")}<input name="info"></label>
      <label>${t("Unit price", "Vertailuhinta")}<output data-price-comparison>—</output></label>
      <div class="form-actions">
        <button type="submit">${t("Save price", "Tallenna hinta")}</button>
        <button type="button" class="cancel-product-flow">${t("Back", "Takaisin")}</button>
      </div>
    </form>
  </section>`;
}

function formatUnitPrice(value, currency, unit) {
  if (value == null) return "—";
  return `${Number(value).toLocaleString(settingsText("en-GB", "fi-FI"), { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false })} ${currency === "EUR" ? "€" : currency}/${unit}`;
}

function historicalUnitPrice(row) {
  return row.price_per_l != null ? formatUnitPrice(row.price_per_l, row.currency, "l")
    : formatUnitPrice(row.price_per_kg, row.currency, "kg");
}

function wireProductSearch(form, selectedId) {
  const search = form.querySelector("[type=search]");
  const choices = form.querySelector("[data-product-choices]");
  const id = form.elements.product_id || form.elements.product_ref;
  function refreshPriceComparison() {
    const product = state.products.find(row => String(row.id) === id.value);
    const amount = product?.volume_l ?? product?.net_weight_kg;
    const price = form.elements.price.valueAsNumber;
    form.querySelector("[data-price-comparison]").textContent = amount > 0 && Number.isFinite(price)
      ? formatUnitPrice(price / amount, form.elements.currency.value, product.volume_l ? "l" : "kg") : "—";
  }
  function refreshPriceHint() {
    const { location_ref, currency, price } = form.elements;
    // The price list is ordered by observation time, newest first.
    const previous = id.value && location_ref.value && state.prices.find(row =>
      String(row.product_id) === id.value && String(row.location_ref) === location_ref.value &&
      row.currency === currency.value
    );
    price.placeholder = previous ? `${previous.price} ${previous.currency}` : "";
    refreshPriceComparison();
  }
  if (form.elements.price) {
    form.elements.location_ref.addEventListener("change", refreshPriceHint);
    form.elements.currency.addEventListener("change", refreshPriceHint);
    form.elements.price.addEventListener("input", refreshPriceComparison);
  }
  function select(product) {
    id.value = id.name === "product_ref" ? product.public_id : product.id;
    if (form.elements.class_prefix) setClassification(form, product);
    if (form.elements.quantity) {
      form.elements.manufacturer.value = product.default_manufacturer || "";
      selectOrigins(form, product.extra_data?.raw_material_countries, product.made_in || "");
      showWeightFields(form, product.weight_tracking);
      form.elements.quantity.value = product.qty_value ?? "";
      form.elements.quantity_unit.value = product.unit_symbol || "";
      form.elements.measured_weight.value = product.extra_data?.gross_weight ?? "";
      form.elements.weight_unit.value = defaultWeightUnit(product);
      form.elements.tare_weight.value = product.extra_data?.tare_weight ?? "";
      form.dataset.weightUnit = form.elements.weight_unit.value;
    }
    if (form.elements.price) refreshPriceHint();
    search.value = product.name + " · " + product.public_id;
    search.setCustomValidity("");
    choices.replaceChildren();
  }
  const current = state.products.find(product => product.id === selectedId);
  if (current) select(current);
  search.oninput = () => {
    id.value = "";
    if (form.elements.quantity) {
      showWeightFields(form, false);
      selectOrigins(form, [], "");
    }
    if (form.elements.price) refreshPriceHint();
    search.setCustomValidity(settingsText("Choose a matching product.", "Valitse tuote hakutuloksista."));
    const query = barcodeQuery(search.value.trim()).toLocaleLowerCase();
    choices.replaceChildren();
    if (!query) return;
    const matches = state.products.filter(product => [product.name, product.brand, ...productCodes(product), product.public_id]
      .some(value => String(value || "").toLocaleLowerCase().includes(query)));
    if (matches.length === 1 && [...productCodes(matches[0]), matches[0].public_id].some(value => value?.toLocaleLowerCase() === query.toLocaleLowerCase())) {
      select(matches[0]);
      return;
    }
    for (const product of matches.slice(0, 15)) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "table-action";
      button.textContent = [product.name, product.brand, visibleIdentifier(product), product.public_id].filter(Boolean).join(" · ");
      button.onclick = () => select(product);
      choices.append(button);
    }
    if (!matches.length) choices.textContent = settingsText("No matching products.", "Tuotteita ei löytynyt.");
  };
}

const classificationNames = {
    contact: "Yhteystiedot",
    document: "Asiakirjat",
    order: "Tilaukset",
    location: "Paikat ja osoitteet",
    correspondence: "Kirjeenvaihto ja tiedotteet",
    task: "Tehtävät",
    journal_entry: "Päiväkirjamerkinnät",
    notebook: "Muistikirjat",
    finance_flow: "FiCo-maksutapahtumat",
    budget: "Budjetit",
    receipt: "Kuitit",
    vehicle: "Kaluston ajoneuvot",
    vin_data: "VIN-tiedot",
    vehicle_component: "Ajoneuvojen komponentit",
    vehicle_product: "Kaluston tarviketietueet",
    oil_and_chemical: "Öljyt ja kemikaalit",
    fuel_log: "Tankkaukset",
    vehicle_service: "Ajoneuvojen huollot",
    odometer_log: "Matkamittarilukemat",
    product: "Tuotekatalogin yhteinen tuotetunnus",
    stock_item: "Varastossa olevat yksilöt ja erät",
    stock_weight_log: "Varaston painohistoria",
    stock_quantity_log: "Varaston määrähistoria",
    stock_location: "Varastopaikat",
    electrical_accessory: "Sähkö- ja liitäntätarvikkeet",
    electrical_consumable: "Paristot, lamput ja muut sähkökulutustarvikkeet",
    electronic_component: "Elektroniikan komponentit",
    literature: "Kirjat, lehdet ja muu kirjallisuus",
    entertainment: "Pelit ja fyysiset mediat",
    furniture: "Huonekalut",
    office_product: "Toimistotarvikkeet ja -laitteet",
    outdoor_equipment: "Ulkoilu- ja urheiluvälineet",
    hand_tool: "Käsityökalut",
    power_tool: "Sähkötyökalut",
    specialized_tool: "Erikoistyökalut",
    paint: "Maalit ja aerosolit",
    cleaning_product: "Puhdistustuotteet",
    clothing_and_linen: "Vaatteet ja kodintekstiilit",
    food_and_drinks: "Ruoka ja juomat",
    vehicle_and_equipment_parts: "Ajoneuvojen ja kaluston osat ja tarvikkeet",
    food_log: "Ruokapäiväkirja",
    pharmacy_product: "Apteekkituotteet",
    home_appliance: "Kodinkoneet",
    hygiene_product: "Hygieniatuotteet",
    makeup: "Kosmetiikka",
    kitchen_accessory: "Keittiötarvikkeet ja pienkoneet",
    storage_equipment: "Säilytyskalusteet ja -tarvikkeet",
    pet_food: "Lemmikkien ruoat",
    pet_item: "Lemmikkitarvikkeet",
    filter: "Suodattimet",
    iot_device: "IoT-laitteet ja anturit",
    computer_part: "Tietokoneen osat",
    computer_peripheral: "Tietokoneen oheislaitteet",
    network_equipment: "Verkkolaitteet",
    audio_equipment: "Äänilaitteet",
    computer: "Tietokoneet, puhelimet ja tabletit",
    project: "Projektit",
    building_material: "Rakennusmateriaalit",
    electrical_wire: "Sähköasennusjohdot",
    fastener: "Ruuvit, pultit ja muut kiinnikkeet",
    specialized_equipment: "Erikois- ja mittalaitteet",
    key_or_card: "Avaimet ja kortit",
    mounting_accessory: "Telineet ja kiinnitystarvikkeet",
    garden: "Puutarhatarvikkeet",
    oppor_draw_ticket: "Arvontaliput",
    product_log: "Tuotetietojen loki",
    vehicle_log: "Ajoneuvotietojen loki",
    event_log: "Järjestelmätapahtumat",
  };

function classificationControls(multiple = false) {
  const options = new Map((state.productClasses || []).filter(row => row.status_id !== 4).map(row =>
    [row.prefix, classLabel(row)]));
  for (const row of state.productCategories) if (row.public_prefix) options.set(row.public_prefix, localizedLabel(row));
  return `<label>${settingsText("Main class (prefix)", "Pääluokka (etuliite)")}<select name="class_prefix">
    <option value="">${settingsText("Catalog default", "Katalogin oletus")}</option>
    ${[...options].sort().map(([prefix, name]) => `<option value="${escapeHtml(prefix)}">${prefix} · ${escapeHtml(name)}</option>`).join("")}
    </select></label>${multiple ? catalogCategoryPicker() : `<label>${settingsText("Subcategory", "Alakategoria")}<input name="subcategory" maxlength="150" list="subcategory-choices"></label>
    <datalist id="subcategory-choices"></datalist>`}`;
}

function setClassification(form, product) {
  const categories = state.productCategories;
  const category = categories.find(row => row.id === product?.category_id);
  let root = category;
  const visited = new Set();
  while (root?.parent_id && !visited.has(root.id)) {
    visited.add(root.id);
    root = categories.find(row => row.id === root.parent_id);
  }
  const select = form.elements.class_prefix;
  const input = form.elements.subcategory;
  const catalog = state.productClasses?.find(row => row.entity_name === "product");
  select.value = root?.public_prefix || product?.public_id?.split("-")[0] || catalog?.prefix || "";
  const refresh = () => {
    const root = categories.find(row => row.public_prefix === select.value);
    const children = root ? categories.filter(row => row.parent_id === root.id) : [];
    form.querySelector("#subcategory-choices").replaceChildren(...children.map(row => new Option(localizedLabel(row))));
    input.disabled = !select.value;
  };
  refresh();
  input.value = category && category !== root ? localizedLabel(category) : "";
  form.dataset.originalPrefix = select.value;
  form.dataset.originalSubcategory = input.value;
  select.onchange = () => { input.value = ""; refresh(); };
}

function defaultWeightUnit(product) {
  return product?.extra_data?.gross_weight_unit ||
    (["g", "kg", "lb", "lbs", "oz", "mg"].includes(product?.unit_symbol) ? product.unit_symbol : "g");
}

function parseWeight(text, defaultUnit) {
  const match = /^([0-9]+(?:[.,][0-9]{1,3})?)\s*(mg|kg|g|lbs?|oz)?$/i.exec(String(text).trim());
  if (!match) throw new Error(settingsText("Enter a weight such as 1000g or 10 lbs.", "Anna paino yksikköineen, esimerkiksi 1000 g tai 10 lb."));
  return { measured_weight: Number(match[1].replace(",", ".")), weight_unit: (match[2]?.toLowerCase() || defaultUnit)?.replace(/^lbs$/, "lb") };
}

function manufacturerField(name, label, value = "") {
  const values = new Set(state.products.flatMap(row => [row.brand, row.default_manufacturer]).filter(Boolean));
  return `<label>${label}<input name="${name}" list="manufacturer-options" maxlength="150" value="${escapeHtml(value)}"></label>
    <datalist id="manufacturer-options">${[...values].sort().map(value => `<option value="${escapeHtml(value)}"></option>`).join("")}</datalist>`;
}

function originField(value = "") {
  return `<label>${settingsText("Made in","Valmistusmaa")}<select name="made_in">
    <option value="">—</option>${value ? `<option selected value="${escapeHtml(value)}">${escapeHtml(value)}</option>` : ""}
  </select></label>`;
}

function extraFields(fields, item = {}) {
  return `<details class="pdb-other"><summary>${settingsText("Other", "Muut")}</summary><div class="pdb-fields">
    ${fields}
    <div class="pdb-origins"><label>${settingsText("Raw material origins","Raaka-aineiden alkuperämaat")}
      <select data-add-origin><option value="">${settingsText("Add a country…","Lisää maa…")}</option></select></label>
      <div data-origin-chips></div></div>
    <label class="pdb-wide">${settingsText("Info", "Lisätiedot")}<input name="info" maxlength="10000" value="${escapeHtml(item.info)}"></label>
  </div></details>
  <label class="pdb-wide">${settingsText("Note", "Muistiinpano")}<textarea name="note" maxlength="10000">${escapeHtml(item.note)}</textarea></label>`;
}

function productCountries(registered) {
  const locale = settingsText("en","fi");
  const names = new Intl.DisplayNames([locale], {type:"region"});
  // Include territories without language suggestions in the contact registry.
  const codes = [...Object.keys(countryLocaleLanguages), "AQ","BV","EH","GS","HM","TF"];
  const countries = new Map(codes.map(code => [code, names.of(code)]));
  for (const row of registered) countries.set(row.code, localizedLabel(row) || countries.get(row.code));
  return [...countries].sort((a,b) => a[1].localeCompare(b[1],locale)).map(([code,name]) => [code,code+" · "+name]);
}

function selectOrigins(form, codes, madeIn = form.elements.made_in.value) {
  const select = form.elements.made_in;
  const labels = form.countryLabels || new Map();
  const current = String(madeIn || "").trim();
  const match = [...labels.keys()].find(code => code === current.toUpperCase() ||
    labels.get(code).slice(code.length + 3).toLowerCase() === current.toLowerCase());
  if (current && !match && ![...select.options].some(option => option.value === current)) {
    select.add(new Option(current,current));
  }
  select.value = match || current;
  const selected = new Set(Array.isArray(codes) ? codes : []);
  const chips = form.querySelector("[data-origin-chips]");
  const add = form.querySelector("[data-add-origin]");
  function refresh() {
    chips.replaceChildren();
    for (const code of selected) {
      const field = document.createElement("input");
      field.type = "hidden";
      field.name = "raw_origins";
      field.value = code;
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "table-action";
      remove.textContent = (labels.get(code) || code) + " ×";
      remove.onclick = () => { selected.delete(code); refresh(); };
      chips.append(field,remove);
    }
    for (const option of add.options) option.disabled = selected.has(option.value);
    add.value = "";
  }
  add.onchange = () => { if (add.value) selected.add(add.value); refresh(); };
  refresh();
}

async function loadCountries(form) {
  function populate(rows) {
    const madeIn = form.elements.made_in.value;
    const codes = new FormData(form).getAll("raw_origins");
    const labels = productCountries(rows);
    form.countryLabels = new Map(labels);
    const add = form.querySelector("[data-add-origin]");
    add.length = 1;
    form.elements.made_in.length = 1;
    for (const [code,label] of labels) {
      add.add(new Option(label,code));
      form.elements.made_in.add(new Option(label,code));
    }
    selectOrigins(form,codes,madeIn);
  }
  populate([]);
  try { populate(await api("/api/settings/countries")); }
  catch (error) { showNotice(error.message, "error"); }
}

function showWeightFields(form, enabled) {
  for (const key of ["gross_weight","gross_weight_unit","measured_weight","weight_unit","tare_weight"]) {
    const field = form.elements[key];
    if (!field) continue;
    field.disabled = !enabled;
    field.closest("label").hidden = !enabled;
  }
}

function productForm(product = {}) {
  return `<form class="editor-form pdb-fields" id="product-form">
    <input type="hidden" name="id" value="${escapeHtml(product.id || "")}">
    ${classificationControls(true)}
    <label>${settingsText("Name", "Nimi")}<input required name="name" value="${escapeHtml(product.name)}"></label>
    <label>${settingsText("Brand", "Tuotemerkki")}<input name="brand" value="${escapeHtml(product.brand)}"></label>
    ${identifierEditor(product)}
    <div class="pdb-wide quantity-row">
      <label>${settingsText("Quantity", "Määrä")}<input name="qty_value" type="number" step="0.001" value="${escapeHtml(product.qty_value)}"></label>
      ${quantityUnitField("unit_symbol", product.unit_symbol)}
      <label class="tracking-choice"><input type="checkbox" name="weight_tracking" ${product.weight_tracking ? "checked" : ""}><span>${settingsText("Weight tracking","Painon<wbr>seuranta")}</span></label>
    </div>
    <label class="pdb-start">${settingsText("Packaged weight", "Paino pakkauksineen")}<input type="number" min="0" step="0.001" name="gross_weight" value="${escapeHtml(product.extra_data?.gross_weight ?? "")}"></label>
    ${tareWeightField(product.extra_data?.tare_weight)}
    <label>${settingsText("Weight unit", "Painoyksikkö")}<select name="gross_weight_unit">${["g","kg","mg","lb","oz"].map(unit => `<option ${unit === defaultWeightUnit(product) ? "selected" : ""}>${unit}</option>`).join("")}</select></label>
    <label data-food-only>${settingsText("Default shelf life (days)", "Oletussäilyvyys (päivää)")}<input name="default_shelf_life_days" type="number" min="0" step="1" value="${escapeHtml(product.default_shelf_life_days ?? "")}"></label>
    ${manufacturerField("default_manufacturer", settingsText("Default manufacturer", "Oletusvalmistaja"), product.default_manufacturer)}
    ${catalogDetailFields(product)}
    ${extraFields(`${originField(product.made_in)}<label>${settingsText("Default budget 1NT-ID", "Oletusbudjetin 1NT-ID")}<input name="default_budget_ref" value="${escapeHtml(product.default_budget_ref)}"></label>`, product)}
    <div class="form-actions pdb-wide"><button>${product.id ? settingsText("Save product", "Tallenna tuote") : settingsText("Add product", "Lisää tuote")}</button>
      <button type="button" id="product-cancel">${settingsText("Cancel", "Peruuta")}</button></div>
  </form>`;
}

function stockOtherFields() {
  return extraFields(`<label>${settingsText("Status", "Tila")}<select name="status_id">${stockStatuses().map(([id,label]) =>
    `<option value="${id}" ${id === 1 ? "selected" : ""}>${label}</option>`).join("")}</select></label>
    <label>${settingsText("Condition", "Kunto")}<input name="condition_name" maxlength="100"></label>${originField()}`);
}

function stockDates() {
  return `<label>${settingsText("Expiration date", "Päiväys")}<input type="date" name="expiry_date"></label>
    <label>${settingsText("Expiration type", "Päiväyksen tyyppi")}<select name="expiry_type"><option value="">—</option>
      <option value="best_before">${settingsText("Best before", "Parasta ennen")}</option><option value="use_by">${settingsText("Use by", "Viimeinen käyttöpäivä")}</option></select></label>`;
}

function stockFormMarkup(edit = false) {
  return `<form class="editor-form pdb-fields" id="${edit ? "stock-edit" : "stock-form"}">
    ${edit ? "" : productSearchControl("product_ref") + classificationControls()}
    ${stockIdentityInput("purchased_at")}
    ${edit ? "" : `<label>${settingsText("Quantity", "Määrä")}<input name="quantity" type="number" step="0.001"></label>
      ${quantityUnitField("quantity_unit")}`}
    ${stockDates()}
    ${edit ? "" : `<label class="pdb-start">${settingsText("Packaged weight", "Paino pakkauksineen")}<input name="measured_weight"></label>`}
    ${tareWeightField()}
    ${edit ? "" : `<label>${settingsText("Weight unit", "Painoyksikkö")}<select name="weight_unit">${["g","kg","mg","lb","oz"].map(unit => `<option>${unit}</option>`).join("")}</select></label>`}
    ${stockIdentityInput("manufactured_at")}
    ${manufacturerField("manufacturer", settingsText("Manufacturer", "Valmistaja"))}
    ${stockIdentityInput("packaged_at")}
    ${edit ? "" : stockLocationControl()}
    ${stockIdentityInput("batch_number")}${stockIdentityInput("serial_number")}
    ${stockOtherFields()}
    <div class="form-actions pdb-wide"><button>${edit ? settingsText("Save", "Tallenna") : settingsText("Add to inventory", "Lisää varastoon")}</button>
      <button type="button" ${edit ? 'onclick="this.closest(&quot;dialog&quot;).close()"' : 'class="cancel-product-flow"'}>${settingsText("Cancel", "Peruuta")}</button></div>
  </form>`;
}

function readStockFields(form, payload) {
  for (const [name] of stockIdentityFields) payload[name] ||= null;
  payload.expiry_date ||= null;
  payload.expiry_type ||= null;
  payload.status_id = Number(payload.status_id);
  payload.raw_material_countries = new FormData(form).getAll("raw_origins");
  delete payload.raw_origins;
}

function stockLocationLabel(location) {
  const t = settingsText;
  const address = location.address_name || (location.location_ref
    ? t("Address unavailable", "Osoite ei ole käytettävissä") : t("Without an address", "Ilman osoitetta"));
  return `${location.name} · ${address}`;
}

function stockItemLocation(item) {
  const location = state.stockLocations.find(row => row.id === item.stock_location_id);
  return location ? stockLocationLabel(location) : item.stock_location;
}

function stockLocationOptions(required, address = "") {
  const locations = state.stockLocations.filter(location => !address || String(location.address_id) === address);
  const t = settingsText;
  return `<option value="">${required ? t("Choose a stock location", "Valitse varastopaikka") : t("No stock location", "Ei varastopaikkaa")}</option>
    ${locations.map(location => `<option value="${location.id}">${escapeHtml(stockLocationLabel(location))}</option>`).join("")}
    ${required && !address ? `<option value="name">${t("Enter a location name…", "Syötä varastopaikan nimi…")}</option>` : ""}`;
}

function stockLocationControl(selectedId, required = false) {
  const inPrvex = state.view === "prvex";
  const address = inPrvex ? state.prvexAddress : "";
  return `<label>${settingsText("Stock location", "Varastopaikka")}<select name="stock_location_id" data-stock-location-select data-prvex-location="${inPrvex}" data-selected-id="${selectedId ?? ""}" ${required ? "required" : ""}>${stockLocationOptions(required, address)}</select></label>`;
}

function stockLocationForm(item, className = "") {
  return `<form class="location-form ${className}" data-stock-id="${item.id}">
    ${stockLocationControl(item.stock_location_id, true)}
    <label data-stock-location-name hidden>${settingsText("Location name", "Varastopaikan nimi")}<input name="location" maxlength="150"></label>
    <button type="submit">${settingsText("Save location", "Tallenna varastopaikka")}</button>
  </form>`;
}

function refreshStockLocationChoices() {
  const roots = [contentGrid, ...state.openWorkspaces.map(tab => tab.content).filter(Boolean)];
  for (const root of roots) {
    root.querySelectorAll("[data-stock-location-select]").forEach(select => {
      const current = select.value;
      const address = select.dataset.prvexLocation === "true" ? state.prvexAddress : "";
      select.innerHTML = stockLocationOptions(select.required, address);
      select.value = [...select.options].some(option => option.value === current) ? current : "";
    });
  }
}

function pdbTables() {
  const t = settingsText;
  return [
    ["inventory", t("Inventory", "Oma varasto")],
    ["storage-list", registryTitle("stock-locations")],
    ["catalog", t("Catalog", "Katalogi")],
    ["manage", t("Manage", "Hallinta")],
  ];
}

function stockPicker() {
  const t = settingsText;
  return `<dialog id="stock-picker" class="station-price-dialog" aria-labelledby="stock-picker-heading"><form method="dialog" class="editor-form">
    <h2 class="span-2" id="stock-picker-heading">${t("Open product", "Avaa tuote")}</h2>
    ${state.stock.length ? `<label class="span-2">${t("Product", "Tuote")}<select name="stock" autofocus>${state.stock.map(item => `<option value="${item.id}">${escapeHtml([item.product_name, item.public_ref, stockItemLocation(item)].filter(Boolean).join(" · "))}</option>`).join("")}</select></label>`
      : `<p class="span-2">${t("Inventory is empty.", "Inventaario on tyhjä.")}</p>`}
    <div class="form-actions"><button ${state.stock.length ? "" : "disabled"}>${t("Open", "Avaa")}</button><button type="button" onclick="this.closest('dialog').close()">${t("Cancel", "Peruuta")}</button></div></form></dialog>`;
}

function renderPdbMenu() {
  const t = settingsText;
  const tables = pdbTables();
  return `<div class="settings-groups" data-favorite-menu lang="${t("en", "fi")}">
    ${favoriteTiles([1101, 1110])}
    <section class="settings-group settings-group-1">
      <h3>${t("Actions", "Toiminnot")}</h3>
      <div class="settings-tiles">
        <button type="button" class="settings-tile" data-open-stock>${t("Open product", "Avaa tuote")}</button>
        <button type="button" class="settings-tile" data-products-launch="prices">${t("Update product price", "Päivitä tuotteen hinta")}</button>
      </div>${stockPicker()}
    </section>
    <section class="settings-group settings-group-2">
      <h3>${t("Other", "Muut")}</h3>
      <div class="settings-tiles">${tables.map(([mode, label]) => `
        <button type="button" class="settings-tile" data-products-launch="${mode}"><span>${label}</span><span class="settings-tile-arrow" aria-hidden="true">›</span></button>`).join("")}</div>
    </section>
  </div>`;
}

function renderPdbPriceHistory() {
  const t = settingsText;
  const headings = [
    t("Date and time", "Päivämäärä ja aika"), t("Product", "Tuote"), t("Brand", "Tuotemerkki"),
    "1NT-ID", t("Store", "Kauppa"), t("Price", "Hinta"), t("Currency", "Valuutta"),
    t("Unit price", "Vertailuhinta"), t("Info", "Lisätiedot"),
  ];
  const products = new Map(state.products.map(product => [product.id, product]));
  const stores = new Map(state.locations.map(store => [String(store.id), [store.name, store.city].filter(Boolean).join(" · ")]));
  const priceFormat = new Intl.NumberFormat(t("en-GB", "fi-FI"), { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });
  const rows = state.prices.map(row => {
    const product = products.get(row.product_id);
    const store = stores.get(String(row.location_ref)) || row.location_ref;
    const cells = [displayWallTime(row.price_date), row.product_name, product?.brand, product?.public_id,
      store, priceFormat.format(row.price), row.currency, historicalUnitPrice(row), row.info];
    return `<tr>${cells.map((value, index) => {
      const date = index === 0 ? ` data-filter-date="${escapeHtml(row.price_date?.slice(0, 10))}"` : "";
      return `<td data-label="${headings[index]}"${date}>${escapeHtml(value || "—")}</td>`;
    }).join("")}</tr>`;
  });
  return `<section class="panel fleet-list-view" lang="${t("en", "fi")}">
    <div class="fleet-list-heading">
      <h2>${workspaceLabel("products", "price-history")}</h2>
      <button type="button" class="table-action" data-products-launch="manage">${t("Back to Manage", "Takaisin hallintaan")}</button>
    </div>
    ${filterGrid(headings, rows, t("No prices recorded yet.", "Hintoja ei ole vielä kirjattu."))}
  </section>`;
}

const stockIdentityFields = [
  ["batch_number", "Batch number", "Eränumero", "text"],
  ["serial_number", "Serial number", "Sarjanumero", "text"],
  ["packaged_at", "Packaging date", "Pakkauspäivä", "date"],
  ["manufactured_at", "Manufacturing date", "Valmistuspäivä", "date"],
  ["purchased_at", "Purchase date", "Ostopäivä", "date"],
];

function stockIdentityInput(name) {
  const [, en, fi, type] = stockIdentityFields.find(field => field[0] === name);
  return `<label>${settingsText(en, fi)}<input name="${name}" type="${type}" ${type === "text" ? 'maxlength="120"' : ""}></label>`;
}

function expiryTypeLabel(item) {
  return { best_before: settingsText("Best before", "Parasta ennen"), use_by: settingsText("Use by", "Viimeinen käyttöpäivä") }[item.expiry_type] || "—";
}

function stockIdentityFacts(item) {
  return stockIdentityFields.filter(([name]) => item[name]).map(([name, en, fi, type]) =>
    [settingsText(en, fi), type === "date" ? displayWallTime(item[name]) : item[name]]);
}

function renderProducts() {
  const editing = state.products.find((item) => item.id === state.editingProductId);
  const pdbList = state.productsMode === "inventory" ? state.stock : state.products;
  const pdbRecord = state.view === "products" && ["inventory", "catalog"].includes(state.productsMode)
    ? pdbList.find(item => item.id === state.selectedPdbRecordId)
    : null;
  contentGrid.innerHTML = state.productsSettings && state.productEditorOpen ? state.view === "prvex" ? `<section class="panel prvex-list-panel"><div class="prvex-list-heading"><button type="button" class="prvex-back" id="prvex-edit-back">← ${settingsText("Back to catalog", "Takaisin katalogiin")}</button><span class="prvex-tag">${editing?.public_id ? `1NT-ID ${escapeHtml(editing.public_id)}` : settingsText("NEW", "UUSI")}</span></div><h2>${editing ? escapeHtml(editing.name) : settingsText("New product", "Uusi tuote")}</h2>${productForm(editing)}</section>` : `<section class="panel"><h3>${editing ? escapeHtml(editing.name) : settingsText("New product", "Uusi tuote")}</h3>${productForm(editing)}</section>`
    : pdbRecord ? renderPdbRecord(pdbRecord)
    : state.productsMode === "overview" ? state.view === "prvex" ? renderPrvexOverview() : renderPdbMenu()
    : state.productsMode === "inventory" ? state.view === "prvex" ? renderPrvexInventory() : renderPdbList(true)
    : state.productsMode === "catalog" ? state.view === "prvex" ? renderPrvexCatalog() : renderPdbList(false)
    : state.productsMode === "price-history" ? renderPdbPriceHistory()
    : state.productsMode === "manage" ? `<div class="settings-groups" lang="${settingsText("en", "fi")}">
      <section class="settings-group settings-group-2">
        <h3>${settingsText("Other", "Muut")}</h3>
        <div class="settings-tiles">
          <button type="button" class="settings-tile" data-manage-favorites ${state.favoritesUnavailable ? "disabled" : ""}>${settingsText("Manage favorites", "Hallitse suosikkeja")}</button>
          <button type="button" class="settings-tile" data-products-launch="price-history"><span>${workspaceLabel("products", "price-history")}</span><span class="settings-tile-arrow" aria-hidden="true">›</span></button>
          <button type="button" class="settings-tile" id="pdb-add-product"><span>${settingsText("Add product to catalog", "Lisää tuote katalogiin")}</span><span class="settings-tile-arrow" aria-hidden="true">›</span></button>
        </div>
      </section></div>`
    : state.productsMode === "storage-list" ? `<section class="panel"><h2>Storage locations</h2>${prvexGroupedRows(state.stock, item => [item.stock_location_id || "", stockItemLocation(item) || "Unassigned"], item => item.product_name, item => `<button class="prvex-compact-row" data-location-item="${item.id}">${escapeHtml(item.product_name)} · ${escapeHtml(item.public_ref)}</button>`, "Inventory is empty.")}<button data-products-launch="storage">Manage storage locations</button></section>`
    : state.productsMode === "stock-new" ? `<section class="panel"><h2>${settingsText("Add to inventory", "Lisää varastoon")}</h2>${stockFormMarkup()}</section>`
    : state.productsMode === "weight-update" ? renderPrvexWeightUpdate()
    : state.productsMode === "prices" ? productPriceForm()
    : state.productsMode === "settings" && state.view === "prvex" ? renderPrvexSettings()
    : state.productsSettings ? `
    <section class="panel"><h2>Settings</h2><p>Shared product descriptions are managed here. Personal inventory is recorded separately.</p><h3>Product records</h3>${productTable()}</section>
  ` : `
    <section class="panel"><h2>Main · my inventory</h2>${stockTable()}</section>`;
  bindCatalogFilters(contentGrid);
  if (state.view === "products") {
    const open = favorite => switchView("products", favorite.view_number === 1110 ? "inventory" : "catalog", {favorite});
    contentGrid.querySelectorAll("[data-favorite]").forEach(button => button.onclick = () => {
      const item = favoritesFor([1101, 1110]).find(row => row.id === Number(button.dataset.favorite));
      if (item) open(item);
    });
    contentGrid.querySelector("[data-manage-favorites]")?.addEventListener("click", () => manageFavorites([1101, 1110], open));
  }
  if (state.productsMode === "price-history") wireColumnFilters();
  contentGrid.querySelectorAll("[data-location-item]").forEach(button => button.onclick = () => {
    switchView(state.view, "inventory", { stockId: Number(button.dataset.locationItem) });
  });
  contentGrid.querySelectorAll("[data-edit-stock]").forEach(button => button.onclick = () => {
    const item = state.stock.find(row => row.id === Number(button.dataset.editStock));
    const dialog = contentGrid.querySelector("#edit-stock-dialog");
    dialog.dataset.id = item.id;
    const editor = dialog.querySelector("form");
    editor.querySelector("details").open = false;
    for (const key of ["manufacturer", "condition_name", "expiry_date", "expiry_type"]) {
      editor.elements[key].value = item[key] ?? "";
    }
    selectOrigins(editor, item.raw_material_countries, item.made_in || "");
    showWeightFields(editor, item.weight_tracking);
    if (!editor.dataset.initialized) {
      editor.dataset.initialized = "true";
      loadCountries(editor);
    }
    for (const [name] of stockIdentityFields) dialog.querySelector("form").elements[name].value = item[name] ?? "";
    dialog.querySelector("[name=tare_weight]").value = item.tare_weight ?? "";
    dialog.querySelector("[data-tare-unit]").textContent = item.weight_unit || "";
    dialog.querySelector("[name=status_id]").value = item.status_id;
    dialog.querySelector("[name=note]").value = item.note || "";
    dialog.querySelector("[name=info]").value = item.info || "";
    dialog.showModal();
  });
  contentGrid.querySelector("#edit-stock-dialog form")?.addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const details = Object.fromEntries(new FormData(form));
    readStockFields(form, details);
    if ("tare_weight" in details) details.tare_weight = details.tare_weight === "" ? null : Number(details.tare_weight);
    try {
      await api(`/api/stock/${form.closest("dialog").dataset.id}/details`, { method: "PUT", body: JSON.stringify(details) });
      form.closest("dialog").close();
      await loadAll();
    } catch (error) { showNotice(productFormError(error), "error"); }
  });
  contentGrid.querySelector("[data-open-stock]")?.addEventListener("click", () => contentGrid.querySelector("#stock-picker").showModal());
  contentGrid.querySelector("#stock-picker form")?.addEventListener("submit", event => {
    event.preventDefault();
    const id = Number(event.currentTarget.elements.stock.value);
    event.currentTarget.closest("dialog").close();
    switchView(state.view, "inventory", { stockId: id });
  });
  if (state.productsSettings && state.productEditorOpen) wireProductForm();
  contentGrid.querySelectorAll("[data-products-launch]").forEach(button => button.addEventListener("click", () => {
    const mode = button.dataset.productsLaunch;
    if (mode === "storage" || mode === "categories") {
      const storage = mode === "storage";
      switchView("registry", storage ? "stock-locations" : "product-categories",
        { registryReturnMode: storage ? "overview" : "catalog" });
    } else {
      if (mode === "prices") state.selectedProductId = null;
      switchView("products", mode);
    }
    viewTitle.tabIndex = -1;
    viewTitle.focus();
  }));
  contentGrid.querySelectorAll("[data-prvex-product]").forEach(button => button.addEventListener("click", () => {
    state.selectedPrvexProductId = Number(button.dataset.prvexProduct);
    if (state.productsMode === "catalog") { state.editingProductId = state.selectedPrvexProductId; state.productsSettings = true; state.productEditorOpen = true; }
    render();
  }));
  contentGrid.querySelectorAll("[data-product-stock]").forEach(button => button.onclick = () => {
    switchView(state.view, "inventory", { stockId: Number(button.dataset.productStock) });
  });
  contentGrid.querySelectorAll("[data-product-dialog]").forEach(button => {
    button.onclick = () => contentGrid.querySelector(`#${button.dataset.productDialog}`).showModal();
  });
  contentGrid.querySelectorAll("[data-prvex-stock]").forEach(button => button.addEventListener("click", () => { switchView(state.view, "inventory", { stockId: Number(button.dataset.prvexStock) }); }));
  contentGrid.querySelectorAll("[data-prvex-action]").forEach(button => button.addEventListener("click", () => {
    const action = button.dataset.prvexAction;
    if (action === "open-item") { document.querySelector("#stock-picker").showModal(); return; }
    if (action === "inventory") state.selectedStockId = null;
    if (action === "scan") { document.querySelector("#prvex-scanner").click(); return; }
    if (action === "create-scanned") {
      state.editingProductId = null;
      state.productsSettings = true;
      state.productEditorOpen = true;
      render();
      const editor = contentGrid.querySelector("#product-form");
      editor.querySelector("[data-code]").value = state.scannedProduct.identifier;
      editor.querySelector("[data-kind]").value = state.scannedProduct.type;
      editor.elements.name.focus();
      return;
    }
    if (action === "new-product") { state.productsMode = "catalog"; state.productEditorOpen = true; state.productsSettings = true; state.editingProductId = null; render(); return; }
    if (action === "prices") state.selectedProductId = null;
    switchView("prvex", action);
  }));
  document.querySelector("#prvex-back")?.addEventListener("click", () => { state.selectedPrvexProductId = null; render(); });
  document.querySelector("#prvex-product-price")?.addEventListener("click", () => { state.selectedProductId = state.selectedPrvexProductId; state.productsMode = "prices"; render(); });
  document.querySelector("#prvex-edit-back")?.addEventListener("click", () => { state.productsSettings = false; state.productEditorOpen = false; state.editingProductId = null; state.selectedPrvexProductId = null; render(); });
  document.querySelector("#weight-update-form")?.addEventListener("submit", async event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try { await api(`/api/stock/${form.get("stock_item_id")}/weight`, { method: "POST", body: JSON.stringify({ ...parseWeight(form.get("measured_weight"), form.get("weight_unit") || state.stock.find(item => item.id === Number(form.get("stock_item_id")))?.weight_unit || "g"), note: form.get("note") || null }) }); await loadAll(); showNotice("Weight entry saved.", "success"); }
    catch (error) { showNotice(error.message, "error"); }
  });
  const weightSelect = contentGrid.querySelector("#weight-stock-select");
  if (weightSelect) {
    const refreshHint = () => {
      const item = state.stock.find(row => row.id === Number(weightSelect.value));
      weightSelect.form.elements.measured_weight.placeholder = weightHint(item);
      weightSelect.form.elements.weight_unit.value = item?.weight_unit || "g";
    };
    refreshHint();
    weightSelect.addEventListener("change", refreshHint);
  }
  document.querySelector("#stock-search")?.addEventListener("input", event => {
    const query = event.target.value.trim().toLocaleLowerCase();
    document.querySelectorAll("#weight-stock-select option").forEach(option => { option.hidden = Boolean(query && !option.textContent.toLocaleLowerCase().includes(query)); });
  });
  contentGrid.querySelectorAll("[data-open-pdb-record]").forEach(button => button.addEventListener("click", () => {
    if (state.productsMode === "inventory") return switchView(state.view, "inventory", { stockId: Number(button.dataset.openPdbRecord) });
    state.selectedPdbRecordId = Number(button.dataset.openPdbRecord);
    render();
    contentGrid.querySelector("#pdb-record-heading")?.focus();
  }));
  contentGrid.querySelector("#pdb-record-back")?.addEventListener("click", () => {
    const id = state.selectedPdbRecordId;
    state.selectedPdbRecordId = null;
    render();
    contentGrid.querySelector(`[data-open-pdb-record="${id}"]`)?.focus();
  });
  const stockBack = contentGrid.querySelector("[data-stock-back]");
  if (stockBack) {
    stockBack.onclick = () => {
      const active = state.openWorkspaces.find(tab => tab.id === state.activeWorkspaceId);
      if (active?.stockId) closeWorkspace(active.id, active.backOrigin?.id);
      else { state.selectedStockId = state.selectedPdbRecordId = null; render(); }
    };
    loadProductWeights(stockBack.closest("[data-stock-summary]"));
  }
  contentGrid.querySelectorAll("[data-stock-panel]").forEach(button => button.onclick = async () => {
    const index = Number(button.dataset.stockPanel);
    contentGrid.querySelectorAll("[data-stock-panel]").forEach(b => b.setAttribute("aria-pressed", String(b === button)));
    contentGrid.querySelectorAll("[data-stock-pane]").forEach(p => p.hidden = Number(p.dataset.stockPane) !== index);
    if (index < 4) return;
    const pane = contentGrid.querySelector(`[data-stock-pane="${index}"]`);
    const list = document.createElement("ul");
    pane.querySelector("ul")?.remove();
    pane.append(list);
    try {
      const rows = await api(`/api/stock/${pdbRecord.id}/${index === 5 ? "status" : "location"}-history`);
      const location = id => state.stockLocations.find(row => row.id === id)?.name || id || "—";
      for (const row of rows) {
        const li = document.createElement("li");
        li.textContent = index === 5
          ? `${displayWallTime(row.changed_at)} · ${stockStatuses().find(([id]) => id === row.status_id)?.[1] || row.status_id}`
          : `${row.happened_at} · ${location(row.from_location_id)} → ${location(row.to_location_id)}`;
        list.append(li);
      }
      if (!rows.length) list.textContent = "No entries yet.";
    } catch (error) { list.textContent = error.message; }
  });
  wireProductRows();
  document.querySelector("#product-cancel")?.addEventListener("click",cancelProductWorkflow);
  document.querySelectorAll(".cancel-product-flow").forEach(button=>button.addEventListener("click",cancelProductWorkflow));
  contentGrid.querySelectorAll("[data-stock-location-select]").forEach(select => {
    if ([...select.options].some(option => option.value === select.dataset.selectedId)) select.value = select.dataset.selectedId;
  });
  document.querySelector("#stock-form")?.addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const payload = Object.fromEntries(new FormData(form));
    if (!payload.class_prefix || (payload.class_prefix === form.dataset.originalPrefix && payload.subcategory === form.dataset.originalSubcategory)) {
      delete payload.class_prefix;
      delete payload.subcategory;
    }
    readStockFields(form, payload);
    payload.quantity = payload.quantity ? Number(payload.quantity) : null;
    payload.stock_location_id = payload.stock_location_id ? Number(payload.stock_location_id) : null;
    try {
      if ("measured_weight" in payload) {
        if (payload.measured_weight.trim()) Object.assign(payload, parseWeight(payload.measured_weight, payload.weight_unit || "g"));
        else payload.measured_weight = null;
        payload.tare_weight = payload.tare_weight === "" ? null :
          convertPackageWeight(payload.tare_weight, form.dataset.weightUnit || payload.weight_unit, payload.weight_unit);
      }
      await api("/api/stock", { method: "POST", body: JSON.stringify(payload) });
      state.productsMode = "inventory";
      state.selectedStockId = null;
      await loadAll();
      showNotice(settingsText("Inventory item added.", "Tuote lisätty varastoon."), "success");
    } catch (error) { showNotice(productFormError(error), "error"); }
  });
  document.querySelector("#pdb-add-inventory")?.addEventListener("click", () => switchView("products", "stock-new"));
  document.querySelector("#pdb-add-product")?.addEventListener("click",()=>{state.productsMode="catalog";state.productEditorOpen=true;state.productsSettings=true;state.editingProductId=null;render();});
  const priceForm = contentGrid.querySelector("#price-form");
  if (priceForm) wireProductSearch(priceForm, state.selectedProductId);
  const stockForm = contentGrid.querySelector("#stock-form");
  if (stockForm) {
    showWeightFields(stockForm, false);
    loadCountries(stockForm);
    wireProductSearch(stockForm, state.view === "prvex" ? state.selectedPrvexProductId : null);
    stockForm.elements.weight_unit.addEventListener("change", () => {
      const fields = stockForm.elements;
      const unit = fields.weight_unit.value.trim().toLowerCase() || "g";
      const previous = stockForm.dataset.weightUnit || "g";
      try {
        const gross = fields.measured_weight.value.trim() ? parseWeight(fields.measured_weight.value, previous) : null;
        const tare = fields.tare_weight.value;
        const newGross = gross ? convertPackageWeight(gross.measured_weight, gross.weight_unit, unit) : "";
        const newTare = tare === "" ? "" : convertPackageWeight(tare, previous, unit);
        fields.measured_weight.value = newGross;
        fields.tare_weight.value = newTare;
        fields.weight_unit.value = stockForm.dataset.weightUnit = unit;
      } catch (error) {
        fields.weight_unit.value = previous;
        showNotice(error.message, "error");
      }
    });
  }
  priceForm?.addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget);const payload=Object.fromEntries(f.entries());if (!payload.product_id) return;state.selectedProductId=Number(payload.product_id);payload.product_id=state.selectedProductId;payload.price_date=payload.price_date.replace("T"," ")+":00";payload.price=Number(payload.price);try{await api("/api/stock/prices",{method:"POST",body:JSON.stringify(payload)});await loadAll();state.productsMode="prices";showNotice("Price record saved.","success");}catch(err){showNotice(err.message,"error");}});
  document.querySelectorAll(".weight-form").forEach(form=>form.addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(form);try{const payload={...parseWeight(f.get("measured_weight"), f.get("weight_unit") || "g"),note:f.get("note")};await api(`/api/stock/${form.dataset.stockId}/weight`,{method:"POST",body:JSON.stringify(payload)});await loadAll();showNotice("Weight updated and added to history.","success");}catch(err){showNotice(err.message,"error");}}));
  contentGrid.querySelectorAll(".location-form").forEach(form => {
    const select = form.elements.stock_location_id;
    const locationName = form.elements.location;
    select.onchange = () => {
      const useName = select.value === "name";
      locationName.closest("label").hidden = !useName;
      locationName.required = useName;
      if (useName) locationName.focus();
    };
    form.onsubmit = async event => {
      event.preventDefault();
      const data = select.value === "name" ? { location: locationName.value.trim() } : { stock_location_id: Number(select.value) };
      try {
        await api(`/api/stock/${form.dataset.stockId}/location`, { method: "PUT", body: JSON.stringify(data) });
        await loadAll();
        showNotice(settingsText("Location saved and added to movement history.", "Varastopaikka tallennettiin ja lisättiin siirtohistoriaan."), "success");
      } catch (error) {
        showNotice(error.message, "error");
      }
    };
  });
  contentGrid.querySelector("#prvex-address")?.addEventListener("change", event => {
    state.prvexAddress = event.target.value;
    localStorage.setItem("1ntdb-prvex-address", state.prvexAddress);
    state.selectedStockId = null;
    for (const tab of state.openWorkspaces) {
      if (tab.view === "prvex" && ["inventory", "settings"].includes(tab.mode)) tab.content = null;
    }
    refreshStockLocationChoices();
    render();
    contentGrid.querySelector("#prvex-address")?.focus();
  });
  contentGrid.querySelector("#prvex-grouping")?.addEventListener("change", event => {
    state.prvexGrouping = event.target.value;
    localStorage.setItem("1ntdb-prvex-grouping", state.prvexGrouping);
    for (const tab of state.openWorkspaces) {
      if (tab.view === "prvex" && tab.mode === "inventory") tab.content = null;
    }
    render();
    contentGrid.querySelector("#prvex-grouping")?.focus();
  });
  if (state.productsMode === "settings" && state.view === "prvex") wirePrvexSettings();
}

function renderPrvexWeightUpdate() {
  if (!state.stock.some(item => item.weight_tracking)) return `<p>${settingsText("No items with weight tracking.", "Ei punnittavia tuotteita.")}</p>`;
  return `<section class="panel prvex-list-panel"><span class="prvex-tag">INVENTORY FUNCTION</span><h2>Update weight</h2><form id="weight-update-form" class="editor-form"><label>Find stock item<input id="stock-search" type="search" placeholder="${settingsText("Search by product name or 1NT-ID", "Hae tuotteen nimellä tai 1NT-ID:llä")}"></label><label>Product or stock item<select id="weight-stock-select" name="stock_item_id" required>${state.stock.filter(item => item.weight_tracking).map(item=>{const product=state.products.find(row=>row.id===item.product_id);return `<option value="${item.id}" ${item.id === state.selectedStockId ? "selected" : ""}>${escapeHtml(item.product_name)} · ${escapeHtml(product?.public_id || "")} · ${escapeHtml(item.public_ref)}</option>`;}).join("")}</select></label><label>Weight<input name="measured_weight" required></label><label>Weight unit<input name="weight_unit" readonly></label><label class="span-2">Note<input name="note" placeholder="Optional"></label><div class="form-actions span-2"><button>Save weight</button><button type="button" class="cancel-product-flow">Cancel</button></div></form></section>`;
}

function stockStatuses() {
  const t = settingsText;
  return [
    [0, t("Inactive", "Ei aktiivinen")], [1, t("Active", "Aktiivinen")],
    [2, t("In use", "Käytössä")], [3, t("On hold", "Odottaa")],
    [6, t("Expired", "Vanhentunut")], [12, t("Refunded", "Hyvitetty")],
    [13, t("Sold", "Myyty")], [15, t("Gifted", "Lahjoitettu")],
    [16, t("Consumed", "Käytetty loppuun")],
  ];
}

function inventoryAddressSelect(controlId, selected) {
  const addresses = new Map(state.stockLocations.filter(location => location.address_id)
    .map(location => [String(location.address_id), location.address_name || `Address ${location.address_id}`]));
  if (selected && !addresses.has(selected)) {
    addresses.set(selected, "Address unavailable");
  }
  const options = [...addresses].sort((a, b) => a[1].localeCompare(b[1]));
  return `<select id="${controlId}" aria-label="Stock location address">
    <option value="">All addresses</option>
    ${options.map(([id, name]) => `<option value="${escapeHtml(id)}" ${id === selected ? "selected" : ""}>${escapeHtml(name)}</option>`).join("")}
  </select>`;
}

function prvexAddressControl() {
  return `<label>Stock location address${inventoryAddressSelect("prvex-address", state.prvexAddress)}</label>`;
}

function inventoryGroupingSelect(id, selected) {
  return `<select id="${id}" aria-label="Group by"><option value="shelf">Stock location</option>
    <option value="category" ${selected === "category" ? "selected" : ""}>Product category</option>
    ${id === "portal-grouping" ? `<option value="none" ${selected === "none" ? "selected" : ""}>${settingsText("No grouping","Ei ryhmittelyä")}</option>` : ""}</select>`;
}

function prvexGroupedRows(items, groupBy, nameOf, renderRow, emptyMessage) {
  if (!items.length) return `<p class="prvex-empty">${emptyMessage}</p>`;
  const groups = new Map();
  for (const item of items) {
    const [key, label] = groupBy(item);
    if (!groups.has(key)) groups.set(key, { label, items: [] });
    groups.get(key).items.push(item);
  }
  const compare = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
  return [...groups.values()].sort((a, b) => compare(a.label, b.label)).map(group => `
    <section class="prvex-list-group">
      <h3>${escapeHtml(group.label)}</h3>
      <div class="prvex-compact-list">${group.items.sort((a, b) => compare(nameOf(a), nameOf(b))).map(renderRow).join("")}</div>
    </section>`).join("");
}

function catalogFacts(product) {
  if (!product) return `<p>${settingsText("Catalog record unavailable.", "Katalogitietoa ei löytynyt.")}</p>`;
  const labels = {
    default_manufacturer: "Default manufacturer", public_id: "1NT-ID", name: "Name", brand: "Brand", identifier: "Identifier",
    identifier_display: "Display identifier", identifier_type: "Identifier type", qty_value: "Package quantity",
    unit_symbol: settingsText("Quantity unit", "Määräyksikkö"), default_shelf_life_days: "Default shelf life (days)", made_in: "Made in",
    default_budget_ref: "Default budget reference", info: "Info", note: "Note", status_id: "Status ID",
    category_id: "Category ID", id: "Catalog record ID",
  };
  if (!isFoodClass(product.class_prefix)) delete labels.default_shelf_life_days;
  const fields = Object.entries(labels).map(([key, label]) => [label, key === "unit_symbol" ? quantityUnitLabel(product[key]) : product[key]]);
  fields.push(...structuredFacts(product));
  const extraLabels = { tare_weight: "Empty package weight", gross_weight: "Packaged weight", gross_weight_unit: "Weight unit", raw_material_countries: "Raw material origins" };
  for (const [key, value] of Object.entries(product.extra_data || {})) {
    if (!Object.hasOwn(extraLabels, key) || (!product.weight_tracking && key !== "raw_material_countries")) continue;
    fields.push([extraLabels[key], Array.isArray(value) && value.every(item => typeof item === "string")
      ? value.join(", ") : value && typeof value === "object" ? JSON.stringify(value) : value]);
  }
  return `<dl class="prvex-facts">${fields.map(([label, value]) =>
    `<dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value == null || value === "" ? "—" : value)}</dd>`).join("")}</dl>`;
}

function inventoryGroupBy(locations, address, byCategory) {
  const categories = new Map(state.products.map(product => [product.id, primaryCategory(product)]));
  return item => {
    if (byCategory) {
      const category = primaryCategory(item) || categories.get(item.product_id) || "";
      return [category, category || "Uncategorized"];
    }
    const location = locations.get(item.stock_location_id);
    const label = location && !address ? stockLocationLabel(location) :
      location?.name || item.stock_location || "No stock location";
    return [item.stock_location_id ?? item.stock_location ?? "", label];
  };
}

function renderPrvexInventory() {
  const locations = new Map(state.stockLocations.map(location => [location.id, location]));
  const items = state.stock.filter(item => !state.prvexAddress ||
    String(locations.get(item.stock_location_id)?.address_id) === state.prvexAddress);
  const selected = state.stock.find(item => item.id === state.selectedStockId);
  if (selected) return `<section class="panel prvex-list-panel" data-stock-summary="${selected.id}">${productHeading(selected)}<small>${escapeHtml(selected.public_ref)}</small><dl class="prvex-facts"><dt>Quantity</dt><dd>${escapeHtml(selected.current_quantity)} ${escapeHtml(quantityUnitLabel(selected.quantity_unit || ""))}</dd><dt>${selected.expiry_estimated ? "Estimated expiry date" : "Expiry date"}</dt><dd>${escapeHtml(selected.expiry_date || "—")}</dd>${selected.weight_tracking ? `<dt>Measured weight</dt><dd>${escapeHtml(selected.measured_weight)} ${escapeHtml(selected.weight_unit || "")}<small data-weight-change></small></dd>${selected.contents_weight != null ? `<dt>${settingsText("Remaining contents", "Sisältöä jäljellä")}</dt><dd>${escapeHtml(contentsWeight(selected))}</dd>` : ""}` : ""}<dt>Location</dt><dd>${escapeHtml(stockItemLocation(selected) || "Not set")}</dd><dt>Manufacturer</dt><dd>${escapeHtml(selected.manufacturer)}</dd><dt>Expiration type</dt><dd>${expiryTypeLabel(selected)}</dd><dt>Condition</dt><dd>${escapeHtml(selected.condition_name || "Not set")}</dd><dt>Note</dt><dd>${escapeHtml(selected.note || "")}</dd>${stockIdentityFacts(selected).map(([label,value]) => `<dt>${label}</dt><dd>${escapeHtml(value)}</dd>`).join("")}<dt>Lifecycle status</dt><dd>${escapeHtml(stockStatuses().find(([id])=>id===Number(selected.status_id))?.[1] || "Unknown")}</dd></dl>
    <div class="prvex-item-actions">
${selected.weight_tracking ? `      <button type="button" data-product-dialog="stock-weight-dialog">${settingsText("Update weight", "Päivitä paino")}</button>` : ""}
      <button type="button" data-product-dialog="stock-catalog-dialog">Data</button>
    </div>
${selected.weight_tracking ? `    <dialog id="stock-weight-dialog" class="station-price-dialog" aria-labelledby="stock-weight-title">
      <h2 id="stock-weight-title">${settingsText("Update weight", "Päivitä paino")}</h2>${weightForm(selected)}
      <details><summary>${settingsText("Weight history", "Painohistoria")}</summary><div data-weight-history></div></details>
      <form method="dialog"><button>${settingsText("Close", "Sulje")}</button></form>
    </dialog>
` : ""}    <dialog id="stock-catalog-dialog" class="station-price-dialog" aria-labelledby="stock-catalog-title">
      <h2 id="stock-catalog-title">${settingsText("Catalog data", "Katalogitiedot")}</h2>
      ${catalogFacts(state.products.find(product => product.id === selected.product_id))}
      <form method="dialog"><button>${settingsText("Close", "Sulje")}</button></form>
    </dialog></section>`;
  const byCategory = state.prvexGrouping === "category";
  const groupBy = inventoryGroupBy(locations, state.prvexAddress, byCategory);
  const renderRow = item => {
    const locationLabel = byCategory ? (state.prvexAddress ?
      locations.get(item.stock_location_id)?.name : stockItemLocation(item)) || "No stock location" : "";
    const status = stockStatuses().find(([id]) => id === Number(item.status_id))?.[1] || "Unknown status";
    return `<button class="prvex-compact-row" type="button" data-prvex-stock="${item.id}"><span class="compact-main"><strong>${escapeHtml(item.public_ref)} · ${escapeHtml(item.product_name)}</strong><small>${escapeHtml(locationLabel)} · ${escapeHtml(stockStatuses().find(([id])=>id===Number(item.status_id))?.[1] || "Unknown status")}</small></span><span>${escapeHtml(item.current_quantity)} ${escapeHtml(quantityUnitLabel(item.quantity_unit || ""))}</span><span class="compact-arrow">›</span></button>`;
  };
  return `<section class="panel prvex-list-panel">
    <div class="prvex-list-heading"><h2>My inventory</h2></div>
    <div class="prvex-list-controls">
      ${prvexAddressControl()}
      <label>Group by${inventoryGroupingSelect("prvex-grouping", state.prvexGrouping)}</label>
    </div>
    ${prvexGroupedRows(items, groupBy, item => item.product_name, renderRow,
      state.prvexAddress ? "No inventory items at this address." : "Inventory is empty.")}
  </section>`;
}

function renderPrvexCatalog() {
  const selected = state.products.find(product => product.id === state.selectedPrvexProductId);
  if (selected) {
    const prices = state.prices.filter(price => price.product_id === selected.id);
    const stock = state.stock.filter(item => item.product_id === selected.id);
    const inventory = stock.map(item => `<button type="button" class="prvex-compact-row" data-product-stock="${item.id}"><strong>${escapeHtml(item.public_ref)}</strong><span>${escapeHtml(stockItemLocation(item))}</span><span>${escapeHtml(item.current_quantity)} ${escapeHtml(quantityUnitLabel(item.quantity_unit))}</span></button>`).join("");
    return `<section class="panel prvex-list-panel"><div class="prvex-list-heading"><button class="prvex-back" id="prvex-back">← Back</button><span class="prvex-tag">1NT-ID ${escapeHtml(selected.public_id)}</span></div><h2>${escapeHtml(selected.name)}</h2><dl class="prvex-facts"><dt>Brand</dt><dd>${escapeHtml(selected.brand)}</dd>${structuredFacts(selected).map(([label, value]) => `<dt>${label}</dt><dd>${escapeHtml(value)}</dd>`).join("")}${identifierFacts(selected).map(([label, value]) => `<dt>${label}</dt><dd>${escapeHtml(value)}</dd>`).join("")}<dt>Package</dt><dd>${escapeHtml(selected.qty_value)} ${escapeHtml(quantityUnitLabel(selected.unit_symbol))}</dd><dt>Made in</dt><dd>${escapeHtml(selected.made_in)}</dd><dt>Info</dt><dd>${escapeHtml(selected.info)}</dd><dt>Note</dt><dd>${escapeHtml(selected.note)}</dd></dl><div class="prvex-detail-actions"><button class="table-action" id="prvex-product-price" type="button">Price history</button><button type="button" class="table-action" data-prvex-action="stock-new">${settingsText("Add to inventory", "Lisää varastoon")}</button></div><h3>${settingsText("Inventory", "Varasto")} (${stock.length})</h3>${inventory || settingsText("No inventory items.", "Ei varastokappaleita.")}${prices.length ? `<h3>Recent prices</h3><div class="prvex-compact-list">${prices.map(price=>`<div class="prvex-compact-row"><span>${escapeHtml(state.locations.find(location=>String(location.id)===String(price.location_ref))?.name || price.location_ref || "No location")}</span><span>${escapeHtml(price.price)} ${escapeHtml(price.currency)}${price.price_per_l != null || price.price_per_kg != null ? ` · ${escapeHtml(historicalUnitPrice(price))}` : ""}</span><span>${escapeHtml(displayWallTime(price.price_date))}</span></div>`).join("")}</div>` : ""}</section>`;
  }
  const renderRow = product => `<button class="prvex-compact-row catalog-row" type="button" data-prvex-product="${product.id}"><span class="compact-main"><strong>${escapeHtml(product.name)}</strong><small>${escapeHtml(product.brand || "")} · ${escapeHtml(categoryLabels(product))}</small></span><span>${escapeHtml(visibleIdentifier(product) || product.public_id)}</span><span class="compact-arrow">›</span></button>`;
  return `<section class="panel prvex-list-panel">
    <div class="prvex-list-heading"><h2>Product catalog</h2><span class="list-count">${state.products.length} products</span></div>
    ${catalogFilters()}
    ${prvexGroupedRows(state.products, product => [primaryCategory(product), primaryCategory(product) || "Uncategorized"],
      product => product.name, renderRow, "Product catalog is empty.")}
  </section>`;
}

function renderPrvexSettings() {
  return `<section class="panel prvex-settings-panel"><div class="prvex-list-heading"><div><span class="prvex-tag">PRVEX</span><h2>Settings</h2></div><button type="button" class="table-action" id="prvex-settings-home">Done</button></div><section class="prvex-setting-group"><h3>Appearance</h3><label>Portal theme<select id="prvex-theme-select"><option value="light">Light</option><option value="dark">Dark</option></select></label><p class="muted">PRVEX follows the theme used by the portal.</p></section><section class="prvex-setting-group"><h3>Inventory</h3>${prvexAddressControl()}</section></section>`;
}

function wirePrvexSettings() {
  const themeSelect = document.querySelector("#prvex-theme-select");
  if (themeSelect) {
    themeSelect.value = state.preferences.theme || "light";
    themeSelect.addEventListener("change", async () => {
      document.documentElement.dataset.theme = themeSelect.value;
      try { state.preferences = await api("/api/auth/preferences", { method: "PUT", body: JSON.stringify({ theme: themeSelect.value }) }); }
      catch (error) { showNotice(error.message, "error"); }
    });
  }
  document.querySelector("#prvex-settings-home")?.addEventListener("click", () => switchView("prvex", "overview", { addTab: false }));
}

function renderPrvexOverview() {
  const query = state.prvexQuery.trim().toLocaleLowerCase();
  const products = query && !state.scannedProduct ? state.products.filter(p => [p.name, p.brand, categoryLabels(p), ...productCodes(p), p.public_id].some(v => String(v || "").toLocaleLowerCase().includes(query))) : [];
  const selected = state.products.find(p => p.id === state.selectedPrvexProductId);
  if (selected) return renderPrvexCatalog();
  if (query) return `<section class="prvex-view"><div class="prvex-form-heading"><button class="prvex-back" id="prvex-back">← Home</button><div><span class="prvex-tag">SEARCH RESULTS</span><h2>${escapeHtml(state.prvexQuery)}</h2></div></div><div class="prvex-results">${products.map(p => `<button type="button" class="prvex-result" data-prvex-product="${p.id}"><span class="prvex-result-icon">${escapeHtml((p.name || "?").slice(0,1).toUpperCase())}</span><span><strong>${escapeHtml(p.name)}</strong><small>${escapeHtml(p.brand || categoryLabels(p) || "Product")} · ${escapeHtml(visibleIdentifier(p) || p.public_id)}</small></span><b>›</b></button>`).join("") || `<div class="prvex-empty">${settingsText("No matching product was found.", "Tuotetta ei löytynyt.")}${state.scannedProduct ? `<button type="button" class="table-action" data-prvex-action="create-scanned">${settingsText("Add to catalog", "Lisää katalogiin")}</button>` : ""}</div>`}</div></section>`;
  const tile = (title, subtitle, badge, color, action, icon) => `<button class="prvex-tile ${color}" type="button" data-prvex-action="${action}"><span class="prvex-tile-top"><span class="prvex-tile-icon">${icon}</span><small>${badge}</small></span><span><strong>${title}</strong><small class="prvex-tile-subtitle">${subtitle}</small></span></button>`;
  return `<section class="prvex-view prvex-shortcuts">${stockPicker()}
    <section class="prvex-action-section"><h2><i class="section-navy"></i>Inventory // My stock & lifecycle</h2><div class="prvex-tile-grid">${tile("Open product", "Select an inventory item", "INV", "tile-blue", "open-item", "▣")}${tile("Open inventory", "Location, quantity and status", "INV", "tile-navy", "inventory", "◫")}${tile("Price history", "Record a price", "CAT", "tile-navy", "prices", "€")}${tile("Add to inventory", "Record a new stock item", "INV", "tile-green", "stock-new", "+")}</div></section>
    <section class="prvex-action-section"><h2><i class="section-gray"></i>Category // Product catalog</h2><div class="prvex-tile-grid">${tile("Open catalog", "Open or edit a product", "CAT", "tile-gray", "catalog", "▣")}${tile("Create product", "Add a new catalog record", "CAT", "tile-gray", "new-product", "+")}</div></section>
  </section>`;
}

function productHeading(record) {
  const product = state.products.find(row => row.id === record.product_id);
  const barcode = product && visibleIdentifier(product);
  return `<div class="vehicle-summary-heading"><h2>${escapeHtml(record.product_name)}</h2>
    <button class="table-action" type="button" data-stock-back>${settingsText("Back", "Takaisin")}</button></div>
    ${barcode ? `<small class="product-barcode">${escapeHtml(barcode)}</small>` : ""}`;
}

const gramsPerUnit = { mg: 0.001, g: 1, kg: 1000, lb: 453.59237, lbs: 453.59237, oz: 28.349523125 };

function convertPackageWeight(value, source, target) {
  if (source === target) return Number(value);
  if (!Object.hasOwn(gramsPerUnit, source) || !Object.hasOwn(gramsPerUnit, target)) {
    throw new Error(settingsText("Choose a supported weight unit.", "Valitse tuettu painoyksikkö."));
  }
  return Number((Number(value) * gramsPerUnit[source] / gramsPerUnit[target]).toFixed(3));
}

function tareWeightField(value = "") {
  return `<label>${settingsText("Empty package weight", "Pakkauksen tyhjäpaino")} <span data-tare-unit></span><input type="number" min="0" step="0.001" name="tare_weight" value="${escapeHtml(value ?? "")}"></label>`;
}

function contentsWeight(item) {
  if (item.contents_weight < 0) return settingsText("Check package weight", "Tarkista pakkauksen paino");
  return `${item.contents_weight} ${item.weight_unit || ""}`.trim();
}

function weightChange(current, previous) {
  if (current?.measured_weight == null || previous?.measured_weight == null) return "";
  const unit = current.weight_unit?.toLowerCase();
  const oldUnit = previous.weight_unit?.toLowerCase();
  if (!Object.hasOwn(gramsPerUnit, unit) || !Object.hasOwn(gramsPerUnit, oldUnit)) return "";
  const difference = Number((current.measured_weight - previous.measured_weight * gramsPerUnit[oldUnit] / gramsPerUnit[unit]).toFixed(6));
  if (!Number.isFinite(difference)) return "";
  const amount = Math.abs(difference).toLocaleString(undefined, { maximumFractionDigits: 6 });
  return `${difference < 0 ? "−" : difference > 0 ? "+" : ""}${amount} ${unit}`;
}

async function loadProductWeights(summary) {
  const history = summary?.querySelector("[data-weight-history]");
  if (!history) return;
  const change = summary.querySelector("[data-weight-change]");
  const t = settingsText;
  try {
    const rows = await api(`/api/stock/${summary.dataset.stockSummary}/weight-history`);
    const delta = weightChange(rows[0], rows[1]);
    if (delta) change.textContent = `${t("Change", "Muutos")} ${delta}`;
    history.innerHTML = rows.length ? `<table class="data-table"><thead><tr><th>${t("Date", "Päiväys")}</th><th>${t("Weight", "Paino")}</th><th>${t("Change", "Muutos")} (Δ)</th></tr></thead><tbody>
      ${rows.map((row, i) => `<tr><td>${displayTimeElement(row.measured_at)}</td><td>${escapeHtml(row.measured_weight)} ${escapeHtml(row.weight_unit || "")}</td><td>${escapeHtml(weightChange(row, rows[i + 1]) || "—")}</td></tr>`).join("")}</tbody></table>` : t("No entries yet.", "Ei vielä punnituksia.");
  } catch (error) { history.textContent = error.message; }
}

function weightHint(record) {
  const value = record?.last_weighed_value ?? record?.measured_weight;
  if (value == null) return "";
  const unit = record.last_weighed_value != null ? record.last_weighed_unit : record.weight_unit;
  return [value, unit].filter(value => value != null && value !== "").join(" ");
}

function weightForm(record) {
  if (!record.weight_tracking) return "";
  return `<form class="weight-form" data-stock-id="${record.id}"><label>Weight<input name="measured_weight" placeholder="${escapeHtml(weightHint(record))}" required></label><input type="hidden" name="weight_unit" value="${escapeHtml(record.weight_unit || "g")}"><label>Note<input name="note"></label><button>Save weight</button></form>`;
}

function renderPdbRecord(record) {
  const inventory = state.productsMode === "inventory";
  const name = inventory ? record.product_name : record.name;
  const fields = inventory ? [
    ["Product 1NT-ID", record.product_ref || state.products.find(product => product.id === record.product_id)?.public_id],
    ["Quantity", [record.current_quantity, quantityUnitLabel(record.quantity_unit)].filter(value => value != null && value !== "").join(" ")],
    [record.expiry_estimated ? "Estimated expiry date" : "Expiry date", record.expiry_date],
    ...(record.weight_tracking ? [
    ["Weight", [record.measured_weight, record.weight_unit].filter(value => value != null).join(" ")],
    ...(record.tare_weight != null ? [[settingsText("Empty package weight", "Pakkauksen tyhjäpaino"), `${record.tare_weight} ${record.weight_unit || ""}`]] : []),
    ...(record.contents_weight != null ? [[settingsText("Remaining contents", "Sisältöä jäljellä"), contentsWeight(record)]] : []),
    ] : []),
    ["Location", stockItemLocation(record)],
    ["Status", stockStatuses().find(([id]) => id === record.status_id)?.[1]],
    ["Manufacturer", record.manufacturer], ["Condition", record.condition_name],
    ["Expiration type", expiryTypeLabel(record)], ...stockIdentityFacts(record),
  ] : [
    ["1NT-ID", record.public_id], ["Brand", record.brand], ...structuredFacts(record),
    ...identifierFacts(record),
    ["Package", [record.qty_value, quantityUnitLabel(record.unit_symbol)].filter(value => value != null && value !== "").join(" ")],
    ["Made in", record.made_in], ["Budget 1NT-ID", record.default_budget_ref],
    ["Default manufacturer", record.default_manufacturer],
    ...(record.weight_tracking ? [
    ["Packaged weight", weightHint({measured_weight: record.extra_data?.gross_weight, weight_unit: record.extra_data?.gross_weight_unit})],
    ["Empty package weight", weightHint({measured_weight: record.extra_data?.tare_weight, weight_unit: record.extra_data?.gross_weight_unit})],
    ] : []),
    ["Raw material origins", record.extra_data?.raw_material_countries?.join(", ")],
  ];
  fields.push(["Info", record.info], ["Note", record.note]);
  const facts = fields.map(([label, value]) => `<dt>${label}</dt><dd>${escapeHtml(value ?? "-")}${inventory && label === "Weight" ? '<small data-weight-change></small>' : ""}</dd>`).join("");
  if (inventory) {
    const product = state.products.find(row => row.id === record.product_id);
    const panels = ["Data", record.weight_tracking && "Update weight", "Change location", record.weight_tracking && "Weight history", "Location history", settingsText("Status history", "Tilahistoria")];
    return `<section class="product-workspace" data-stock-summary="${record.id}"><aside class="panel">${productHeading(record)}<small>${escapeHtml(record.public_ref)}</small><dl class="prvex-facts">${facts}</dl>
      <div class="history-choices product-choices">${panels.map((label,i) => !label ? "" : `<button data-stock-panel="${i}" aria-pressed="${i===0}">${label}</button>`).join("")}</div></aside>
      <section class="panel" aria-live="polite">${panels.map((label,i) => !label ? "" : `<section data-stock-pane="${i}" ${i ? "hidden" : ""}><h2>${label}</h2>${[
        `<dl class="prvex-facts">${[["Catalog ID", product?.public_id],["Brand", product?.brand],["Identifier", product && visibleIdentifier(product)],["Made in", record.made_in],["Raw material origins", record.raw_material_countries?.join(", ")],["Info", product?.info]].map(([key,value]) => `<dt>${key}</dt><dd>${escapeHtml(value || "—")}</dd>`).join("")}</dl>`,
        weightForm(record), stockLocationForm(record), '<div data-weight-history></div>', "", ""
      ][i]}</section>`).join("")}</section></section>`;
  }
  return `<section class="panel prvex-list-panel">
    <button type="button" class="table-action" id="pdb-record-back">${inventory ? "Back to inventory" : "Back to catalog"}</button>
    <h2 id="pdb-record-heading" tabindex="-1">${escapeHtml(name)}</h2>
    <dl class="prvex-facts">${facts}</dl>
    <div class="form-actions"><button type="button" class="table-action" data-edit-product="${record.id}">Edit</button>
      <button type="button" class="table-action danger-action" data-delete-product="${record.id}">Delete</button></div>
  </section>`;
}

function cancelProductWorkflow(){state.productsMode=state.view==="prvex"?(state.selectedStockId?"inventory":state.selectedPrvexProductId?"catalog":"overview"):["catalog","prices"].includes(state.productsMode)?"catalog":"overview";state.productEditorOpen=false;state.editingProductId=null;state.productsSettings=false;render();}

function productTable() {
  return `<table class="data-table responsive-data-table"><thead><tr><th>1NT-ID</th><th>Name</th><th>Brand</th><th>Category</th><th>Identifier</th><th></th></tr></thead><tbody>
    ${state.products.map((product) => `<tr>
      <td data-label="1NT-ID">${escapeHtml(product.public_id)}</td><td data-label="Name">${escapeHtml(product.name)}</td><td data-label="Brand">${escapeHtml(product.brand)}</td><td data-label="Category">${escapeHtml(categoryLabels(product))}</td><td data-label="Identifier">${escapeHtml(visibleIdentifier(product))}</td>
      <td data-label="Details"><details class="row-details"><summary>Open</summary><div><p><b>Quantity:</b> ${escapeHtml(product.qty_value)} ${escapeHtml(quantityUnitLabel(product.unit_symbol))}</p>${product.identifiers.map(item => `<p><b>${escapeHtml(item.identifier_type)}:</b> ${escapeHtml(item.identifier)}</p>`).join("")}<p><b>Made in:</b> ${escapeHtml(product.made_in)}</p><p><b>${settingsText("Budget 1NT-ID", "Budjetin 1NT-ID")}</b> ${escapeHtml(product.default_budget_ref)}</p><p><b>Info:</b> ${escapeHtml(product.info)}</p><p><b>Note:</b> ${escapeHtml(product.note)}</p><p><b>Extra data:</b> ${escapeHtml(product.extra_data ? JSON.stringify(product.extra_data) : "")}</p><button class="table-action" data-edit-product="${product.id}">Edit</button> <button class="table-action danger-action" data-delete-product="${product.id}">Delete</button></div></details></td>
    </tr>`).join("") || `<tr><td colspan="6">No products yet.</td></tr>`}
  </tbody></table>`;
}

function stockTable() {
  const weights = state.stock.some(item => item.weight_tracking);
  return `<table class="data-table"><thead><tr><th>1NT-ID</th><th>Product</th><th>Quantity</th>${weights ? "<th>Weight</th>" : ""}<th>Location</th><th>Details</th></tr></thead><tbody>${state.stock.map(s=>`<tr><td>${escapeHtml(s.public_ref)}</td><td>${escapeHtml(s.product_name)}</td><td>${escapeHtml(s.current_quantity)} ${escapeHtml(quantityUnitLabel(s.quantity_unit))}</td>${weights ? `<td>${s.weight_tracking ? escapeHtml([s.measured_weight, s.weight_unit].join(" ")) : ""}</td>` : ""}<td>${escapeHtml(stockItemLocation(s))}</td><td><details><summary>Open</summary><div><p>${escapeHtml(s.info)}</p><p>${escapeHtml(s.note)}</p>${weightForm(s)}${stockLocationForm(s)}</div></details></td></tr>`).join("")||"<tr><td colspan=6>Inventory is empty.</td></tr>"}</tbody></table>`;
}

function wireProductRows() {
  document.querySelectorAll("[data-edit-product]").forEach((button) => button.addEventListener("click", () => {
    state.editingProductId = Number(button.dataset.editProduct);
    state.productsSettings = true;
    state.productEditorOpen = true;
    render();
  }));
  document.querySelectorAll("[data-delete-product]").forEach((button) => button.addEventListener("click", async () => {
    const product = state.products.find((item) => item.id === Number(button.dataset.deleteProduct));
    if (!product || !window.confirm(`Delete ${product.name}?`)) return;
    try { await api(`/api/products/${product.id}`, { method: "DELETE" }); if (state.productsMode === "catalog" && state.selectedPdbRecordId === product.id) state.selectedPdbRecordId = null; await loadAll(); showNotice("Product deleted.", "success"); }
    catch (error) { showNotice("Product could not be deleted.", "error"); }
  }));
}

function wireProductForm() {
  const editor = document.querySelector("#product-form");
  const product = state.products.find(row => row.id === Number(editor.elements.id.value));
  const readCategories = bindCatalogCategories(editor, product);
  const tracking = editor.elements.weight_tracking;
  tracking.onchange = () => showWeightFields(editor, tracking.checked);
  tracking.onchange();
  const readDetails = bindCatalogDetails(editor, product);
  const readIdentifiers = bindIdentifiers(editor);
  selectOrigins(editor, product?.extra_data?.raw_material_countries);
  loadCountries(editor);
  document.querySelector("#product-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const id = Number(form.get("id"));
    const payload = Object.fromEntries(form.entries());
    delete payload.id;
    try {
      readCategories(payload);
      readDetails(payload);
      payload.identifiers = readIdentifiers();
    } catch (error) { showNotice(error.message, "error"); return; }
    if ("default_shelf_life_days" in payload) payload.default_shelf_life_days = payload.default_shelf_life_days ? Number(payload.default_shelf_life_days) : null;
    payload.weight_tracking = tracking.checked;
    payload.extra_data = {...product?.extra_data};
    if (tracking.checked) Object.assign(payload.extra_data, {
      gross_weight: payload.gross_weight ? Number(payload.gross_weight) : null,
      gross_weight_unit: payload.gross_weight_unit,
      tare_weight: payload.tare_weight === "" ? null : Number(payload.tare_weight)
    });
    delete payload.tare_weight;
    payload.extra_data.raw_material_countries = form.getAll("raw_origins");
    delete payload.gross_weight;
    delete payload.gross_weight_unit;
    delete payload.raw_origins;
    payload.qty_value = payload.qty_value ? Number(payload.qty_value) : null;
    Object.keys(payload).forEach((key) => {
      if (payload[key] === "") payload[key] = null;
    });
    const path = id ? `/api/products/${id}` : "/api/products";
    const method = id ? "PUT" : "POST";
    try {
      const saved = await api(path, { method, body: JSON.stringify(payload) });
      if (state.view === "prvex" && state.productsMode === "overview" && state.scannedProduct) {
        state.selectedPrvexProductId = saved.id;
        state.scannedProduct = null;
      }
      state.editingProductId = null; state.productEditorOpen = false; state.productsSettings = state.view !== "products" || state.selectedPdbRecordId === null;
      await loadAll(); showNotice(settingsText("Product saved.", "Tuote tallennettu."), "success");
    } catch (error) { showNotice(settingsText("Product could not be saved. ", "Tuotteen tallennus epäonnistui. ") + productFormError(error), "error"); }
  });
}

function resetProductForm() {
  state.editingProductId = null;
  state.productsSettings = true;
  state.productEditorOpen = true;
  render();
}

function fleetCostUnit() {
  return state.preferences.fleet_cost_unit || "cent_per_km";
}

function fleetCostLabel(unit = fleetCostUnit()) {
  return unit === "eur_per_km" ? "€/km" : settingsText("c/km", "snt/km");
}

function fleetCostInputValue(value, unit) {
  return value == null ? "" : unit === "eur_per_km" ? Number(value).toFixed(4) : (Number(value) * 100).toFixed(2);
}

function fleetCostInEuros(value, unit) {
  if (value === "" || value == null) return null;
  return (Number(value) / (unit === "eur_per_km" ? 1 : 100)).toFixed(4);
}

function fleetCostInput(value, unit) {
  const inEuros = unit === "eur_per_km";
  return `<label>${settingsText("Kilometer cost", "Kilometrikustannus")} (${fleetCostLabel(unit)})
    <input name="cost_per_km_eur" type="number" min="0" step="${inEuros ? "0.0001" : "0.01"}" max="${inEuros ? "999999.9999" : "99999999.99"}" value="${escapeHtml(fleetCostInputValue(value, unit))}">
  </label>`;
}

function fleetConsumptionLabel() {
  return state.preferences.fleet_consumption_unit === "km_per_l" ? "km/l" : "l/100 km";
}

function fleetConsumptionValue(litresPer100Km) {
  if (litresPer100Km == null) return "";
  if (state.preferences.fleet_consumption_unit === "km_per_l" && Number(litresPer100Km) <= 0) return "";
  const value = state.preferences.fleet_consumption_unit === "km_per_l" ? 100 / litresPer100Km : Number(litresPer100Km);
  return value.toLocaleString(settingsText("en-GB", "fi-FI"), { maximumFractionDigits: 2, useGrouping: false });
}

function refreshFleetUnitViews() {
  const views = ["database", "vehicle-detail", "fuel-log"];
  for (const tab of state.openWorkspaces) {
    if (tab.view === "fleet" && views.includes(tab.mode)) tab.content = null;
  }
  if (state.view === "fleet" && views.includes(state.fleetMode)) render();
}

function refreshTimeZoneViews() {
  const needsRefresh = (view, mode) => view === "timtra" || (view === "fleet" && ["fuel-log", "fuel-prices", "odometer-log"].includes(mode));
  for (const tab of state.openWorkspaces) {
    if (needsRefresh(tab.view, tab.mode)) tab.content = null;
    if (tab.view === "fleet" && tab.mode === "fuel") {
      tab.content?.querySelector("#fleet-log-form")?.dispatchEvent(new Event("displaytimezonechange"));
    }
  }
  if (needsRefresh(state.view, state.fleetMode)) render();
  if (state.view === "fleet" && state.fleetMode === "fuel") {
    contentGrid.querySelector("#fleet-log-form")?.dispatchEvent(new Event("displaytimezonechange"));
  }
}

async function loadContactChoices(select, selectedId) {
  const t = settingsText;
  select.disabled = true;
  select.replaceChildren(new Option(t("Loading contacts…", "Ladataan kontakteja…"), ""));
  try {
    const contacts = await api("/api/settings/contacts");
    select.replaceChildren(new Option(t("No linked contact", "Ei linkitettyä kontaktia"), ""),
      ...contacts.map(contact => new Option(contact.name, contact.id)));
    if (selectedId != null) {
      const selected = String(selectedId);
      if (!contacts.some(contact => String(contact.id) === selected)) {
        select.add(new Option(t("Linked contact unavailable", "Linkitetty kontakti ei ole käytettävissä"), "keep"));
        select.value = "keep";
      } else {
        select.value = selected;
      }
    }
    select.disabled = false;
  } catch {
    select.replaceChildren(new Option(t("Could not load contacts", "Kontakteja ei voitu ladata"), ""));
  }
}

function fleetOptions(rows, selected, key = "id", empty = "—") {
  return `<option value="">${escapeHtml(empty)}</option>` + rows.map(row =>
    `<option data-id="${row.id}" value="${escapeHtml(row[key])}" ${String(row[key]) === String(selected) ? "selected" : ""}>${escapeHtml(row.name)}</option>`
  ).join("");
}

function fleetModels(brand) {
  const parent = state.fleetLookups.brands.find(row => row.name === brand);
  return state.fleetLookups.models.filter(row => row.brand_id === parent?.id);
}

function fleetFields(record, forVin = false) {
  const t = settingsText;
  const lists = state.fleetLookups;
  return `${forVin ? "" : `<label>${t("Vehicle type", "Ajoneuvotyyppi")}<select name="vehicle_type_id">${fleetOptions(lists.types, record.vehicle_type_id)}</select></label>`}
    ${forVin ? '<div class="vin-model-fields">' : ""}
    <label>${t("Brand", "Merkki")}<select name="brand">${fleetOptions(lists.brands, record.brand, "name")}</select></label>
    <label>${t("Model", "Malli")}<select name="model">${fleetOptions(fleetModels(record.brand), record.model, "name")}</select></label>
    ${forVin ? `<label>${t("Model variant", "Mallitarkennus")}<input name="model_variant" maxlength="255"></label></div>` : ""}
    <label>${t("Body type", "Korityyppi")}<select name="body_type_id">${fleetOptions(lists["body-types"], record.body_type_id)}</select></label>`;
}

function wireFleetFields(form) {
  form.elements.brand.onchange = () => {
    form.elements.model.innerHTML = fleetOptions(fleetModels(form.elements.brand.value), null, "name");
  };
}

async function refreshFleetLookups() {
  [state.fleetLookups, state.vehicles, state.vins] = await Promise.all([
    api("/api/fleet/lookups"), api("/api/fleet/vehicles"), api("/api/vin")
  ]);
  for (const tab of state.openWorkspaces) {
    if (tab.view !== "fleet" || !tab.content) continue;
    const fuelChoice = tab.content.querySelector("#fleet-log-form [name=energy_source_id]");
    if (fuelChoice) {
      fuelChoice.innerHTML = fleetOptions(state.fleetLookups["energy-sources"], fuelChoice.value);
      fuelChoice.dispatchEvent(new Event("change"));
    }
    const draft = tab.content.querySelector("#vehicle-form, #vin-form");
    if (!draft) {
      if (["database", "vehicle-detail", "vin"].includes(tab.mode)) tab.content = null;
      continue;
    }
    const fields = draft.elements;
    if (draft.id === "vehicle-form") {
      fields.vehicle_type_id.innerHTML = fleetOptions(state.fleetLookups.types, fields.vehicle_type_id.value);
      fields.vin_ref.dispatchEvent(new Event("input"));
      continue;
    }
    const selectedName = (field, rows) => rows.find(row =>
      row.id === Number(field.selectedOptions[0]?.dataset.id))?.name;
    const lists = state.fleetLookups;
    const brand = selectedName(fields.brand, lists.brands);
    const model = selectedName(fields.model, lists.models);
    fields.brand.innerHTML = fleetOptions(lists.brands, brand, "name");
    fields.model.innerHTML = fleetOptions(fleetModels(brand), model, "name");
    fields.energy_source_id.innerHTML = fleetOptions(lists["energy-sources"], fields.energy_source_id.value);
    fields.body_type_id.innerHTML = fleetOptions(lists["body-types"], fields.body_type_id.value);
    if (fields.vehicle_type_id) fields.vehicle_type_id.innerHTML = fleetOptions(lists.types, fields.vehicle_type_id.value);
  }
}
function vehicleVinOptions(selected) {
  const rows = state.vins.filter(row => row.vin || row.vin_ref === selected);
  const choices = rows.map(row => ({...row, name: [row.vin || row.vin_ref, row.brand, row.model].filter(Boolean).join(" · ")}));
  return fleetOptions(choices, selected, "vin_ref", settingsText("Choose a VIN record", "Valitse VIN-tietue"));
}

function generateTempVin() {
  let identifier;
  do {
    const digits = Array.from(crypto.getRandomValues(new Uint8Array(10)), byte => byte % 10);
    identifier = "TEMP-" + digits.join("");
  } while (state.vins.some(row => row.vin === identifier));
  return identifier;
}

function vehicleForm(vehicle = {}) {
  const costUnit = fleetCostUnit();
  return `
    <form class="editor-form" id="vehicle-form">
      <input type="hidden" name="id" value="${escapeHtml(vehicle.id || "")}">
      <label>1NT-ID<input name="public_ref" value="${escapeHtml(vehicle.public_ref)}" placeholder="2000-1"></label>
      <label>Registration<input name="registration_number" value="${escapeHtml(vehicle.registration_number)}"></label>
      <label>${settingsText("Owner contact", "Omistajan kontakti")}<select name="owner_contact_id" disabled></select></label>
      <label>${settingsText("Owner name (optional)", "Omistajan nimi (valinnainen)")}<input name="owner_name" value="${escapeHtml(vehicle.owner_name)}"></label>
      <label>${settingsText("Vehicle type", "Ajoneuvotyyppi")}<select name="vehicle_type_id">${fleetOptions(state.fleetLookups.types, vehicle.vehicle_type_id)}</select></label>
      <label>${settingsText("VIN or TEMP identifier", "VIN- tai TEMP-tunnus")}<select name="vin_ref" required ${vehicle.vin_ref && state.vins.some(row => row.vin_ref === vehicle.vin_ref) ? "disabled" : ""}>${vehicleVinOptions(vehicle.vin_ref)}</select></label>
      <div class="span-2" data-vin-preview aria-live="polite"></div>
      <div class="span-2 vehicle-odometer-fields">
        <label><span>Odometer (<span data-vin-meter-unit></span>)</span><input name="current_odometer_value" type="number" value="${escapeHtml(vehicle.current_odometer_value)}"></label>
        <label><span>${settingsText("Starting odometer", "Aloitusmittarilukema")} (<span data-vin-meter-unit></span>)</span><input name="starting_odometer_value" type="number" min="0" max="2147483647" step="1" value="${escapeHtml(vehicle.starting_odometer_value)}"></label>
      </div>
      ${vehicle.id ? `<label>${settingsText("Fuel cost", "Polttoainekustannus")} (${fleetCostLabel(costUnit)})<output>${fleetCostInputValue(vehicle.cost_per_km_eur, costUnit) || "—"}</output></label>` : ""}
      <label class="span-2">Note<textarea name="note">${escapeHtml(vehicle.note)}</textarea></label>
      <div class="form-actions span-2">
        <button type="submit">${vehicle.id ? "Save vehicle" : "Add vehicle"}</button>
        <button type="button" id="vehicle-reset">Cancel</button>
      </div>
    </form>
  `;
}

function vinDataForm() {
  return `<form id="vin-form" class="editor-form">
    <div class="vin-identifier-field"><label>VIN<input name="vin" required maxlength="50" ${state.editingVin?.vin && !/^TEMP-[0-9]{10}$/.test(state.editingVin.vin) ? "readonly" : ""}></label>
    ${!state.editingVin?.vin ? `<button type="button" data-generate-vin>${settingsText("Generate TEMP identifier", "Luo TEMP-tunnus")}</button>` : ""}</div>
    ${fleetFields(state.editingVin || {}, true)}
    <label>Model year<input name="model_year" type="number" min="1886" max="2100"></label>
    
    <label>${settingsText("Energy source", "Käyttövoima")}<select name="energy_source_id">${fleetOptions(state.fleetLookups["energy-sources"], state.editingVin?.energy_source_id)}</select></label>
    <label>${settingsText("Odometer and trip meter unit", "Matka- ja trippimittarin yksikkö")}<select name="odometer_unit"><option value="km">km</option><option value="mi">mi</option></select></label>
    <label>${settingsText("Registered persons (including driver)", "Rekisteröity henkilömäärä (kuljettaja mukaan lukien)")}<input name="registered_person_count" type="number" min="1" max="2147483647" step="1"></label>
    <label>Engine kW<input name="engine_kw" type="number" step="0.1"></label>
    <label>Engine hp<input name="engine_hp" type="number" step="0.1"></label>
    <details class="span-2 options-details"><summary>Options · all additional VIN data</summary><div class="editor-form options-grid">
      <label>${settingsText("Engine type", "Moottorityyppi")}<input name="engine_type"></label>
      <label>Torque<input name="torque"></label><label>Induction<input name="engine_induction"></label>
      <label>Displacement<input name="engine_displacement" type="number" step="0.01"></label><label>Engine code<input name="engine_code"></label>
      <label>Cylinders<input name="engine_cylinders" type="number"></label><label>Transmission gears<input name="transmission_gears" type="number"></label>
      <label>Transmission type<input name="transmission_type"></label><label>Range<input name="range_value"></label>
      <label>Exterior color<input name="exterior_color"></label><label>Interior color<input name="interior_color"></label>
      <label>Length (mm)<input name="length_value" type="number" step="0.1"></label><label>Battery capacity (kWh)<input name="battery_capacity" type="number" step="0.1"></label>
      <label>Battery type<input name="battery_type"></label><label>AC charging<input name="charging_ac"></label><label>DC charging<input name="charging_dc"></label>
      <label>Motor count<input name="motor_count" type="number"></label><label>Combined motor power<input name="motor_combined_power" type="number" step="0.1"></label>
      <label>Wheel size<input name="wheel_size"></label><label>Tire size<input name="tire_size"></label>
      <label class="span-2">Equipment<textarea name="equipment"></textarea></label><label class="span-2">Features<textarea name="features"></textarea></label>
      <label class="span-2">Model details<textarea name="model_info"></textarea></label><label class="span-2">Engine details<textarea name="engine_info"></textarea></label><label class="span-2">Transmission details<textarea name="transmission_info"></textarea></label>
      <label class="span-2">General information<textarea name="info"></textarea></label><label class="span-2">Note<textarea name="note"></textarea></label>
    </div></details>
    <div class="form-actions"><button type="submit">Save VIN data</button><button type="button" id="vin-cancel">Cancel</button></div>
  </form>`;
}

function renderFleetMenu() {
  const t = settingsText;
  const groups = state.fleetMode === "manage" ? [
    [t("Actions", "Toiminnot"), fleetManageActions],
    [t("Tables", "Taulukot"), [
      ["fuel-log", "All refuelings", "Kaikki tankkaukset"],
      ["odometer-log", "All odometer updates", "Kaikki mittarilukemat"],
      ["fuel-prices", "Fuel prices", "Polttoainehinnat"],
    ]],
    [t("Other", "Muut"), [
      ["fleet-types", "Vehicle types", "Ajoneuvotyypit"],
      ["fleet-brands", "Brands", "Merkit"], ["fleet-models", "Models", "Mallit"],
      ["fleet-body-types", "Body types", "Korityypit"], ["fleet-energy-sources", "Energy sources", "Käyttövoimat"],
    ]],
  ] : [[t("Actions", "Toiminnot"), fleetActions], [t("Other", "Muut"), fleetOther]];
  contentGrid.innerHTML = `<div class="settings-groups" lang="${t("en", "fi")}">${groups.map(([heading, items], index) => `
    <section class="settings-group settings-group-${index + 1}">
      <h3>${heading}</h3>
      <div class="settings-tiles">${items.map(([mode, en, fi]) => `
        <button type="button" class="settings-tile" data-fleet-launch="${mode}"><span>${t(en, fi)}</span><span class="settings-tile-arrow" aria-hidden="true">›</span></button>`).join("")}</div>
    </section>`).join("")}</div>`;
  contentGrid.querySelectorAll("[data-fleet-launch]").forEach(button => button.addEventListener("click", () => {
    if (button.dataset.fleetLaunch === "station-prices") {
      openStationPriceDialog();
      return;
    }
    const mode = button.dataset.fleetLaunch;
    if (mode === "open-vehicle") return openFleetVehiclePicker();
    if (mode.startsWith("fleet-")) switchView("registry", mode, { registryReturnMode: "manage" });
    else switchView("fleet", mode);
    viewTitle.tabIndex = -1;
    viewTitle.focus();
  }));
}

function openFleetVehiclePicker() {
  const t = settingsText;
  const dialog = document.createElement("dialog");
  const vehicles = state.vehicles.filter(vehicle => vehicle.status_id !== 4);
  dialog.className = "station-price-dialog";
  dialog.setAttribute("aria-label", t("Open vehicle", "Avaa ajoneuvo"));
  dialog.innerHTML = `<form method="dialog" class="editor-form">
    <h2 class="span-2">${t("Open vehicle", "Avaa ajoneuvo")}</h2>
    ${vehicles.length ? `<label class="span-2">${t("Vehicle", "Ajoneuvo")}<select name="vehicle">${vehicles.map(vehicle =>
      `<option value="${vehicle.id}">${escapeHtml([vehicle.registration_number || vehicle.public_ref || vehicle.id, vehicle.brand, vehicle.model].filter(Boolean).join(" · "))}</option>`).join("")}</select></label>`
      : `<p class="span-2">${t("No vehicles yet.", "Ei vielä ajoneuvoja.")}</p>`}
    <div class="form-actions"><button value="open" ${vehicles.length ? "" : "disabled"}>${t("Open", "Avaa")}</button>
    <button value="cancel">${t("Cancel", "Peruuta")}</button></div></form>`;
  dialog.onclose = () => {
    if (dialog.returnValue === "open") {
      const vehicleId = Number(dialog.querySelector("select").value);
      switchView("fleet", "vehicle-detail", { vehicleId });
    }
    dialog.remove();
  };
  document.body.append(dialog);
  dialog.showModal();
}

async function openStationPriceDialog() {
  const t = settingsText;
  const dialog = document.createElement("dialog");
  dialog.className = "station-price-dialog";
  dialog.setAttribute("aria-label", t("Record station prices", "Kirjaa asemahinnat"));
  dialog.innerHTML = `<form class="editor-form">
    <h2>${t("Record station prices", "Kirjaa asemahinnat")}</h2>
    <label>${t("Fuel station", "Tankkausasema")}<input type="text" name="station" list="fuel-price-station-options"
      placeholder="${t("Search by name or address", "Hae nimellä tai osoitteella")}" autocomplete="off" required autofocus></label>
    <datalist id="fuel-price-station-options"></datalist>
    <label>${t("Currency", "Valuutta")}<select name="currency" required>${currencyOptions()}</select></label>
    <div data-prices></div>
    <button type="button" data-add>${t("Add fuel type", "Lisää polttoainetyyppi")}</button>
    <label>${t("Source", "Lähde")}<input name="source" required maxlength="100" value="logger"></label>
    <label>${t("Date and time", "Päivämäärä ja kellonaika")}<input type="datetime-local" name="observed" required></label>
    <label hidden>${t("Clock time occurrence", "Kellonajan esiintymä")}<select name="occurrence">
      <option value="0">${t("First", "Ensimmäinen")}</option><option value="1">${t("Second", "Toinen")}</option></select></label>
    <p role="status"></p><div class="form-actions"><button type="submit" disabled>${t("Save", "Tallenna")}</button>
    <button type="button" data-close>${t("Cancel", "Peruuta")}</button></div></form>`;
  contentGrid.append(dialog);
  dialog.addEventListener("close", () => dialog.remove(), {once:true});
  dialog.showModal();
  const form = dialog.querySelector("form");
  const controls = form.elements;
  const rows = form.querySelector("[data-prices]");
  const status = form.querySelector("[role=status]");
  const submit = form.querySelector("[type=submit]");
  const cancel = form.querySelector("[data-close]");
  cancel.onclick = () => dialog.close();
  dialog.oncancel = event => { if (cancel.disabled) event.preventDefault(); };
  const formatter = dateTimeFormat(state.preferences.time_zone);
  const now = Date.now();
  controls.observed.value = wallTime(now, formatter).slice(0,16);
  function timeChoices() {
    return utcCandidates(controls.observed.value + ":00", formatter);
  }
  function updateTime() {
    const choices = timeChoices();
    controls.occurrence.parentElement.hidden = choices.length < 2;
    controls.occurrence.value = choices[1] === Math.floor(now / 60000) * 60000 ? "1" : "0";
    controls.observed.setCustomValidity(choices.length ? "" : t("Choose a valid local time.", "Valitse olemassa oleva paikallinen aika."));
  }
  controls.observed.oninput = updateTime;
  updateTime();
  const add = form.querySelector("[data-add]");
  add.disabled = true;
  status.textContent = t("Loading…", "Ladataan…");
  try {
    const [stations, lookups] = await Promise.all([api("/api/fleet/fuel-stations"), api("/api/fleet/lookups")]);
    if (!dialog.open) return;
    const fuels = lookups["energy-sources"];
    const options = dialog.querySelector("datalist");
    const labels = stations.map(addressChoiceLabel);
    const choices = stations.map((station, i) => ({
      station, label: labels.indexOf(labels[i]) === labels.lastIndexOf(labels[i]) ? labels[i] : labels[i] + " · #" + station.id
    }));
    function matchStations() {
      const field = controls.station;
      const query = field.value.trim().toLocaleLowerCase();
      const rank = ({station, label}) => {
        const name = station.name.toLocaleLowerCase();
        if (name === query) return 0;
        if (name.startsWith(query)) return 1;
        if (name.includes(query)) return 2;
        return label.toLocaleLowerCase().includes(query) ? 3 : 4;
      };
      const matches = choices.filter(choice => rank(choice) < 4).sort((a,b) => rank(a) - rank(b));
      options.replaceChildren(...matches.map(choice => new Option(choice.label, choice.label)));
      const selected = choices.find(choice => choice.label === field.value) ||
        (matches.length === 1 && rank(matches[0]) === 0 ? matches[0] : null);
      field.dataset.addressId = selected?.station.id ?? "";
      field.setCustomValidity(!query || selected ? "" : t("Choose a station from the suggestions.", "Valitse asema ehdotuksista."));
    }
    controls.station.oninput = matchStations;
    matchStations();
    function updateRows() {
      const selected = [...rows.querySelectorAll("select")].map(select => select.value);
      for (const select of rows.querySelectorAll("select")) {
        for (const option of select.options) option.disabled = option.value !== select.value && selected.includes(option.value);
      }
      add.disabled = rows.children.length >= Math.min(fuels.length, 100);
      for (const button of rows.querySelectorAll("button")) button.disabled = rows.children.length === 1;
    }
    function updatePriceLabel(row) {
      const fuel = fuels.find(fuel => String(fuel.id) === row.querySelector("select").value);
      const currency = controls.currency.value.trim().toUpperCase();
      const unit = [currency, fuel?.unit].filter(Boolean).join("/");
      row.querySelector("span").textContent = t("Unit price", "Yksikköhinta") + (unit ? ` (${unit})` : "");
    }
    controls.currency.onchange = () => [...rows.children].forEach(updatePriceLabel);
    function addRow() {
      const row = document.createElement("div");
      row.className = "station-price-row";
      row.innerHTML = `<label>${t("Fuel type", "Polttoainetyyppi")}<select required>${fleetOptions(fuels)}</select></label>
        <label><span></span><input type="number" step="0.0001" min="0.0001" max="99999999.9999" required></label>
        <button type="button" aria-label="${t("Remove row", "Poista rivi")}">×</button>`;
      rows.append(row);
      const select = row.querySelector("select");
      select.onchange = () => {
        updatePriceLabel(row);
        updateRows();
      };
      row.querySelector("button").onclick = () => { row.remove(); updateRows(); };
      select.onchange();
    }
    add.onclick = addRow;
    addRow();
    submit.disabled = !stations.length || !fuels.length;
    status.textContent = !stations.length ? t("Add an address to the Fuel stations group.", "Lisää osoite Tankkausasemat-ryhmään.") :
      !fuels.length ? t("Add a fuel type in Fleet settings.", "Lisää polttoainetyyppi Fleet-asetuksissa.") : "";
  } catch (error) {
    status.textContent = error.message;
  }
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    const prices = [...rows.children].map(row => ({
      energy_source_id: Number(row.querySelector("select").value), unit_price: row.querySelector("input").value
    }));
    const payload = {address_id: Number(controls.station.dataset.addressId), currency: controls.currency.value.trim().toUpperCase(), source: controls.source.value.trim(),
      observed_at: new Date(timeChoices()[Number(controls.occurrence.value)]).toISOString(), prices};
    submit.disabled = cancel.disabled = true;
    form.inert = true;
    try {
      await api("/api/fleet/station-prices", {method:"POST", body:JSON.stringify(payload)});
      for (const tab of state.openWorkspaces) {
        if (tab.view === "fleet" && tab.mode === "fuel-prices") tab.content = null;
      }
      dialog.close();
      showNotice(t("Station prices saved.", "Asemahinnat tallennettu."), "success");
    } catch (error) {
      status.textContent = error.message;
      form.inert = false;
      submit.disabled = cancel.disabled = false;
    }
  };
}

function fleetPriceFormatter() {
  return new Intl.NumberFormat(settingsText("en-GB", "fi-FI"), { minimumFractionDigits: 2, maximumFractionDigits: 4, useGrouping: false });
}

function formatFleetUnitPrice(row, formatter) {
  return row.unit_price == null ? "" : `${formatter.format(row.unit_price)} ${row.currency}/${row.unit}`;
}

function currencyOptions(selected = state.preferences.default_currency || "EUR") {
  const available = Intl.supportedValuesOf?.("currency") || ["USD", "GBP", "SEK", "NOK", "DKK", "CHF", "CAD"];
  return [...new Set(["EUR", selected, ...available])].sort().map(code =>
    `<option value="${escapeHtml(code)}" ${code === selected ? "selected" : ""}>${escapeHtml(code)}</option>`).join("");
}

function renderFleetFuelPrices() {
  const t = settingsText;
  const columns = [t("Date", "Päivä"), t("Station / location", "Asema / paikka"), t("Fuel", "Polttoaine"), t("Unit price", "Yksikköhinta"), t("Source", "Lähde")];
  const priceFormat = fleetPriceFormatter();
  const formatter = dateTimeFormat(state.preferences.time_zone);
  const refuelings = state.fuelRecords.filter(row => row.total_price != null).map(row => ({
    ...row, source: "refueling", observed_at: row.fueled_at_utc
  }));
  function renderRows(observations) {
    return [...refuelings, ...observations].sort((a,b) =>
      fuelWallTime(b.observed_at, formatter).localeCompare(fuelWallTime(a.observed_at, formatter)) ||
      String(b.observed_at).localeCompare(String(a.observed_at))
    ).map(row => {
      const cells = [fuelRecordTime(row.observed_at, formatter), row.location_name || row.location_ref,
        row.fuel_type,
        formatFleetUnitPrice(row, priceFormat), row.source];
      return `<tr>${cells.map((value, index) => `<td data-label="${columns[index]}">${escapeHtml(value || "–")}</td>`).join("")}</tr>`;
    }).join("") || `<tr><td colspan="${columns.length}">${t("No fuel prices recorded yet.", "Polttoainehintoja ei ole vielä kirjattu.")}</td></tr>`;
  }
  contentGrid.innerHTML = `<section class="panel fleet-list-view" lang="${t("en", "fi")}">
    <div class="fleet-list-heading"><h2>${t("Fuel prices", "Polttoainehinnat")}</h2></div>
    <div class="fleet-table-scroll"><table class="data-table dense-data-table"><thead><tr>${columns.map(label => `<th scope="col">${label}</th>`).join("")}</tr></thead>
    <tbody>${renderRows([])}</tbody></table></div><p role="status"></p>
  </section>`;
  const body = contentGrid.querySelector("tbody");
  const status = contentGrid.querySelector("[role=status]");
  api("/api/fleet/station-prices").then(rows => { body.innerHTML = renderRows(rows); })
    .catch(error => { status.textContent = error.message; });
}

function renderFleetOdometerLog() {
  const t = settingsText;
  const headings = [t("Date", "Ajankohta"), t("Registration", "Rekisteritunnus"), t("Odometer", "Mittarilukema"), t("Source", "Lähde"), t("Note", "Muistiinpano")];
  contentGrid.innerHTML = `<section class="panel fleet-list-view"><h2>${workspaceLabel("fleet", "odometer-log")}</h2>
    <div class="fleet-table-scroll"><table class="dense-data-table"><thead><tr>${headings.map(label => `<th scope="col">${label}</th>`).join("")}</tr></thead>
    <tbody></tbody></table></div><p role="status"></p></section>`;
  const body = contentGrid.querySelector("tbody");
  const status = contentGrid.querySelector("[role=status]");
  api("/api/fleet/odometer").then(rows => {
    body.innerHTML = rows.map(row => {
      const values = [trackedTime(row.recorded_at), row.registration_number, [row.odometer_value, row.unit].join(" "), row.source, row.note];
      return `<tr>${values.map((value, i) => `<td data-label="${headings[i]}">${escapeHtml(value)}</td>`).join("")}</tr>`;
    }).join("");
    if (!rows.length) status.textContent = t("No odometer updates yet.", "Ei vielä mittarilukemia.");
  }).catch(error => { status.textContent = error.message; });
}

function fleetFuelTableData(records, includeRegistration = true) {
  const priceFormat = fleetPriceFormatter();
  const headings = ["Date", "Registration", "Location", "Fuel", "Quantity", settingsText("Total price", "Kokonaishinta"), settingsText("Unit price", "Yksikköhinta"), "Odometer", "Full tank", "Trip meter", "Note"];
  const formatter = dateTimeFormat(state.preferences.time_zone);
  if (!includeRegistration) headings.splice(1, 1);
  const rows = records.map(row => {
    const values = [fuelRecordTime(row.fueled_at_utc, formatter), row.registration_number, row.location_name || row.location_ref,
      row.fuel_type, [row.quantity, row.unit].filter(value => value != null).join(" "),
      [row.total_price, row.currency].filter(value => value != null).join(" "), formatFleetUnitPrice(row, priceFormat),
      [row.odometer_value, row.odometer_unit].filter(value => value != null).join(" "),
      row.full_tank ? "Yes" : "No", [row.trip_meter_value, row.trip_meter_unit].filter(value => value != null).join(" "), row.note];
    if (!includeRegistration) values.splice(1, 1);
    return `<tr>${values.map((value, index) => `<td data-label="${headings[index]}">${escapeHtml(value)}</td>`).join("")}</tr>`;
  });
  return { headings, rows };
}

function renderFleetFuelLog() {
  const { headings, rows } = fleetFuelTableData(state.fuelRecords);
  contentGrid.innerHTML = `<section class="panel fleet-list-view">
    <div class="fleet-list-heading"><h2>All refuelings</h2></div>
    ${filterGrid(headings, rows, "No refueling records yet.")}
  </section>`;
  wireColumnFilters();
}

function renderFleetLogForm(fuel) {
  const t = settingsText;
  const selected = state.vehicles.find(vehicle => vehicle.id === state.selectedVehicleId && vehicle.registration_number);
  const costUnit = fleetCostUnit();
  let formatter = dateTimeFormat(state.preferences.time_zone);
  const localTime = wallTime(Date.now(), formatter);
  const timeFields = `<label>${t("Date", "Päivämäärä")}<input name="fuel_date" type="date" value="${localTime.slice(0, 10)}" required></label>
          <label>${t("Time", "Kellonaika")}<input name="fuel_time" type="time" value="${localTime.slice(11, 16)}" required></label>
          <label data-fuel-time-overlap hidden>${t("Repeated clock time", "Kellonaika esiintyy kahdesti")}<select name="fuel_time_occurrence">
            <option value="">${t("Choose the occurrence", "Valitse ajankohta")}</option>
            <option value="0">${t("First occurrence", "Ensimmäinen ajankohta")}</option>
            <option value="1">${t("Second occurrence", "Toinen ajankohta")}</option>
          </select></label>`;
  const vehicleOptions = state.vehicles.filter(vehicle => vehicle.registration_number).map(vehicle => `
    <option value="${escapeHtml(vehicle.registration_number)}" data-vehicle-id="${vehicle.id}" ${vehicle.id === selected?.id ? "selected" : ""}>${escapeHtml([vehicle.registration_number, vehicle.brand, vehicle.model].filter(Boolean).join(" · "))}</option>`).join("");
  contentGrid.innerHTML = `<section class="panel form-panel">
    <h2>${fuel ? t("Add refueling", "Lisää tankkaus") : t("Update odometer", "Päivitä kilometrit")}</h2>
    <form id="fleet-log-form" class="editor-form fleet-log-form">
      <div class="fuel-form-row">
        <label>${t("Vehicle", "Ajoneuvo")}<select name="registration_number" id="fuel-vehicle-select"><option value="">${t("Custom registration", "Muu rekisteritunnus")}</option>${vehicleOptions}</select></label>
        <label>${t("Registration", "Rekisteritunnus")}<input name="registration_manual" id="fuel-registration" placeholder="ABC-123" ${selected ? "disabled" : "required"}></label>
        <label><span>${t("Odometer", "Mittarilukema")} (<span data-odometer-unit>${escapeHtml(selected?.current_odometer_unit || "km")}</span>)</span><input name="odometer_value" id="fuel-odometer" type="number" min="0" step="1" value="${escapeHtml(fuel ? "" : selected?.current_odometer_value ?? "")}" ${fuel ? "" : "required"}></label>
        ${fuel ? `<label><span>${t("Trip meter", "Trippimittarin lukema")} (<span data-odometer-unit>${escapeHtml(selected?.current_odometer_unit || "km")}</span>)</span><input name="trip_meter_value" type="number" min="0" step="0.01"></label>` : ""}
      </div>
      ${fuel ? `
        <div class="fuel-form-row">
          ${timeFields}
        </div>
        <div class="fuel-form-row fuel-form-amounts">
          <label><span>${t("Quantity", "Määrä")} (<span data-quantity-unit>l</span>)</span><input name="quantity" id="fuel-quantity" type="number" min="0" step="0.001" required></label>
          <label><span>${t("Total price", "Kokonaishinta")}</span><input name="total_price" id="fuel-total-price" type="number" step="0.01" required></label>
          <label>${t("Consumption", "Kulutus")} (l/100km)<input name="reported_consumption_l_per_100km" type="number" min="0" step="0.001"></label>
          ${fleetCostInput(null, costUnit)}
        </div>
        <div class="fuel-form-row">
          <label>${t("Fuel station", "Tankkausasema")}<select name="address_id">
            <option value="">${t("No linked station", "Ei linkitettyä asemaa")}</option>
            <option value="manual">${t("Enter station name", "Kirjoita aseman nimi")}</option>
          </select></label>
          <label hidden>${t("Station name", "Aseman nimi")}<input name="location_ref" maxlength="30" disabled></label>
          <label class="fuel-full-tank"><input name="full_tank" id="fuel-full-tank" type="checkbox"> ${t("Full tank", "Täysi tankki")}</label>
          <label class="fuel-unit-price">${t("Unit price", "Yksikköhinta")}<output for="fuel-quantity fuel-total-price" data-unit-price>—</output></label>
        </div>
        <p class="muted" data-fuel-station-status role="status"></p>
        <details class="options-details"><summary>${t("Fuel and notes", "Polttoaine ja muistiinpanot")}</summary><div class="editor-form options-grid">
          <label>${t("Energy source or additive", "Käyttövoima tai lisäaine")}<select name="energy_source_id">${fleetOptions(state.fleetLookups["energy-sources"], selected?.energy_source_id)}</select></label>
          <label>${t("Currency", "Valuutta")}<select name="currency">${currencyOptions()}</select></label>
          <label class="span-2">${t("Note", "Muistiinpano")}<textarea name="note"></textarea></label>
        </div></details>` : `<label>${t("Note", "Muistiinpano")}<input name="note"></label>`}
      <div class="form-actions"><button type="submit">${t("Save", "Tallenna")}</button><button type="button" id="fleet-log-cancel">${t("Cancel", "Peruuta")}</button>${fuel ? "" : `<div class="odometer-time">${timeFields}</div>`}</div>
    </form>
  </section>`;
  const form = contentGrid.querySelector("#fleet-log-form");
  const registration = form.elements.registration_manual;
  const vehicleSelect = form.elements.registration_number;
  const odometer = form.elements.odometer_value;
  const costInput = form.elements.cost_per_km_eur;

  function selectedFuelTime() {
    const time = `${form.elements.fuel_date.value}T${form.elements.fuel_time.value}:00`;
    const candidates = utcCandidates(time, formatter);
    const occurrence = form.elements.fuel_time_occurrence;
    occurrence.closest("label").hidden = candidates.length < 2;
    occurrence.required = candidates.length > 1;
    if (candidates.length < 2) occurrence.value = "";
    return candidates.length === 1 ? candidates[0] : candidates[occurrence.value];
  }

  const unitPriceFormat = fleetPriceFormatter();

  function updateQuantityUnit() {
    if (!fuel) return;
    const sourceId = Number(form.elements.energy_source_id.value) || null;
    const unit = state.fleetLookups["energy-sources"].find(row => row.id === sourceId)?.unit || "l";
    form.querySelector("[data-quantity-unit]").textContent = unit;
    const quantity = form.elements.quantity.valueAsNumber;
    const total = Math.abs(form.elements.total_price.valueAsNumber);
    const currency = form.elements.currency.value.trim().toUpperCase() || state.preferences.default_currency || "EUR";
    form.querySelector("[data-unit-price]").value = quantity > 0 && Number.isFinite(total)
      ? `${unitPriceFormat.format(total / quantity)} ${currency}/${unit}` : "—";

  }

  registration.addEventListener("input", () => {
    const vehicle = state.vehicles.find(row => row.registration_number?.toUpperCase() === registration.value.trim().toUpperCase());
    form.querySelectorAll("[data-odometer-unit]").forEach(node => { node.textContent = vehicle?.current_odometer_unit || "km"; });
  });
  vehicleSelect.onchange = () => {
    const vehicleId = Number(vehicleSelect.selectedOptions[0].dataset.vehicleId);
    const vehicle = state.vehicles.find(item => item.id === vehicleId);
    registration.disabled = Boolean(vehicle);
    registration.required = !vehicle;
    registration.value = "";
    form.querySelectorAll("[data-odometer-unit]").forEach(node => { node.textContent = vehicle?.current_odometer_unit || "km"; });
    odometer.value = fuel ? "" : vehicle?.current_odometer_value ?? "";
    if (fuel) {
      form.elements.energy_source_id.value = vehicle?.energy_source_id ?? "";
    }
    updateQuantityUnit();
  };
  if (fuel) {
    form.elements.energy_source_id.onchange = updateQuantityUnit;
    const station = form.elements.address_id;
    const stationName = form.elements.location_ref;
    const stationStatus = form.querySelector("[data-fuel-station-status]");
    station.onchange = () => {
      const manual = station.value === "manual";
      stationName.closest("label").hidden = !manual;
      stationName.disabled = !manual;
      stationName.required = manual;
    };
    const [noStation, manualStation] = station.options;
    let stationRequest = 0;
    const loadStations = async () => {
      const request = ++stationRequest;
      stationStatus.textContent = t("Loading fuel stations…", "Ladataan tankkausasemia…");
      try {
        const stations = await api("/api/fleet/fuel-stations");
        if (request !== stationRequest) return;
        const selected = station.value;
        station.replaceChildren(noStation, ...stations.map(address => new Option(addressChoiceLabel(address), address.id)), manualStation);
        station.value = selected;
        if (station.selectedIndex === -1) {
          station.value = "";
          stationStatus.textContent = t("The selected station is no longer available.", "Valittu tankkausasema ei ole enää käytettävissä.");
        } else {
          stationStatus.textContent = stations.length ? "" : t(
            "To link a station, add its address to the Fuel stations group in Settings → Addresses.",
            "Linkitä asema lisäämällä sen osoite Tankkausasemat-ryhmään kohdassa Asetukset → Osoitteet."
          );
        }
      } catch {
        if (request === stationRequest) stationStatus.textContent = t("Could not load fuel stations.", "Tankkausasemia ei voitu ladata.");
      }
    };
    form.addEventListener("fuelstationschanged", loadStations);
    loadStations();
  }
  form.oninput = event => {
    if (["quantity", "total_price", "currency"].includes(event.target.name)) updateQuantityUnit();
    if (["fuel_date", "fuel_time"].includes(event.target.name)) {
      form.elements.fuel_time_occurrence.value = "";
      selectedFuelTime();
    }
  };
  form.addEventListener("displaytimezonechange", () => {
    const instant = selectedFuelTime();
    formatter = dateTimeFormat(state.preferences.time_zone);
    if (instant !== undefined) {
      const newTime = wallTime(instant, formatter);
      form.elements.fuel_date.value = newTime.slice(0, 10);
      form.elements.fuel_time.value = newTime.slice(11, 16);
      const candidates = utcCandidates(newTime, formatter);
      form.elements.fuel_time_occurrence.value = String(candidates.indexOf(instant));
    }
    selectedFuelTime();
  });
  selectedFuelTime();
  updateQuantityUnit();
  form.querySelector("#fleet-log-cancel").onclick = () => switchView("fleet", "home");
  form.onsubmit = async event => {
    event.preventDefault();
    const data = new FormData(form);
    const registration_number = String(vehicleSelect.value || registration.value).trim().toUpperCase();
    if (!registration_number) { showNotice(t("Enter a registration number.", "Anna rekisteritunnus."), "error"); return; }
    const payload = {
      registration_number,
      odometer_value: odometer.value === "" ? null : Number(odometer.value),
      note: data.get("note") || null,
    };
    const instant = selectedFuelTime();
    if (instant === undefined) {
      if (form.elements.fuel_time_occurrence.required) form.elements.fuel_time_occurrence.reportValidity();
      else showNotice(t("This local clock time does not exist. Choose another time.", "Tätä paikallista kellonaikaa ei ole. Valitse toinen aika."), "error");
      return;
    }
    if (!fuel) payload.recorded_at_utc = new Date(instant).toISOString();
    if (fuel) {
      const cost = fleetCostInEuros(costInput.value, costUnit);
      Object.assign(payload, {
        quantity: Number(data.get("quantity")), total_price: Number(data.get("total_price")),
        fueled_at_utc: new Date(instant).toISOString(), full_tank: data.has("full_tank"),
        energy_source_id: Number(data.get("energy_source_id")) || null, currency: data.get("currency").trim().toUpperCase() || null,
        address_id: data.get("address_id") && data.get("address_id") !== "manual" ? Number(data.get("address_id")) : null,
        location_ref: data.get("location_ref")?.trim() || null,
      });
      payload.reported_cost_per_km_eur = cost;
      payload.trip_meter_value = data.get("trip_meter_value") || null;
      payload.reported_consumption_l_per_100km = data.get("reported_consumption_l_per_100km") || null;
    }
    const submit = form.querySelector('[type="submit"]');
    const workspaceId = state.activeWorkspaceId;
    submit.disabled = true;
    try {
      await api(`/api/fleet/${fuel ? "fuel" : "odometer"}`, { method: "POST", body: JSON.stringify(payload) });
      for (const tab of state.openWorkspaces) {
        if (tab.view === "fleet" && tab.mode === "odometer-log") tab.content = null;
      }
      if (fuel) {
        form.reset();
        for (const tab of state.openWorkspaces) {
          if (tab.view === "fleet" && ["fuel-log", "fuel-prices", "database", "vehicle-detail"].includes(tab.mode)) tab.content = null;
        }
      }
      if (state.activeWorkspaceId === workspaceId) switchView("fleet", fuel ? "fuel-log" : "home");
      const savedTab = state.openWorkspaces.find(tab => tab.id === workspaceId);
      if (fuel && savedTab?.mode === "fuel") savedTab.content = null;
      await loadAll();
      showNotice(t("Record saved.", "Tietue tallennettu."), "success");
    } catch (error) {
      showNotice(error.message, "error");
    } finally {
      submit.disabled = false;
    }
  };
}

function renderVehicleHistory(vehicle) {
  const reading = (value, unit) => value == null ? "" : [value, unit].filter(Boolean).join(" ");
  const facts = [
    ["1NT-ID", vehicle.public_ref], [vehicle.vin ? "VIN" : "VIN record", vehicle.vin || vehicle.vin_ref],
    ["Odometer", reading(vehicle.current_odometer_value, vehicle.current_odometer_unit)],
    ["Energy source", vehicle.fuel_type], ["Owner", vehicle.owner_contact_name || vehicle.owner_name],
    [`Kilometer cost (${fleetCostLabel()})`, fleetCostInputValue(vehicle.cost_per_km_eur, fleetCostUnit())],
  ];
  const sections = ["Refueling", "Odometer", "Service"];
  contentGrid.innerHTML = `<section class="vehicle-history">
    <aside class="panel vehicle-summary"><div class="vehicle-summary-heading"><h2>${escapeHtml(vehicle.registration_number || "Vehicle")}</h2>
      <button type="button" class="table-action" data-vehicle-back>${settingsText("Back", "Takaisin")}</button></div>
      <p>${escapeHtml([vehicle.brand, vehicle.model].filter(Boolean).join(" "))}</p>
      <dl>${facts.filter(([, value]) => value).map(([label, value]) =>
        `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join("")}</dl>
      <div class="history-choices">${sections.map(name => `<button type="button" data-history="${name}">${name}</button>`).join("")}</div>
    </aside><section class="panel history-pane" aria-label="Vehicle history"></section></section>`;
  const pane = contentGrid.querySelector(".history-pane");
  const buttons = contentGrid.querySelectorAll("[data-history]");
  async function select(name) {
    buttons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.history === name)));
    pane.innerHTML = `<h2>${name}</h2><div class="history-scroll"><p role="status">Loading…</p></div>`;
    const scroll = pane.lastElementChild;
    try {
      let headings, rows;
      if (name === "Refueling") {
        ({ headings, rows } = fleetFuelTableData(state.fuelRecords.filter(row => row.vehicle_id === vehicle.id), false));
      } else {
        const odometer = name === "Odometer";
        const records = odometer
          ? (await api("/api/fleet/odometer")).filter(row => row.vehicle_id === vehicle.id)
          : await api(`/api/fleet/vehicles/${vehicle.id}/services`);
        headings = odometer ? ["Date", "Odometer", "Source", "Note"]
          : ["Service", "Status", "Planned date", "Planned odometer", "Completed date", "Completed odometer", "Details", "Note"];
        rows = records.map(row => {
          const values = odometer ? [trackedTime(row.recorded_at), reading(row.odometer_value, row.unit), row.source, row.note]
            : [row.service_type, row.service_status, row.planned_at, row.planned_odometer, row.completed_at, row.completed_odometer, row.info, row.note];
          return `<tr>${values.map((value, i) => `<td data-label="${headings[i]}">${escapeHtml(value)}</td>`).join("")}</tr>`;
        });
      }
      scroll.innerHTML = rows.length ? `<table class="dense-data-table" aria-label="${name}"><thead><tr>
        ${headings.map(label => `<th scope="col">${escapeHtml(label)}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table>`
        : `<p role="status">No ${name.toLowerCase()} records for this vehicle.</p>`;
    } catch (error) {
      scroll.textContent = error.message;
    }
  }
  buttons.forEach(button => button.addEventListener("click", () => select(button.dataset.history)));
  buttons.forEach(button => button.setAttribute("aria-pressed", "false"));
  pane.innerHTML = `<h2>Note</h2><div class="history-scroll vehicle-note"></div>`;
  pane.lastElementChild.textContent = vehicle.note || settingsText("No note.", "Ei muistiinpanoa.");
  contentGrid.querySelector("[data-vehicle-back]").onclick = () => workspaceBack("fleet", "home");
}

function renderFleet() {
  const editing = state.vehicles.find((item) => item.id === state.editingVehicleId);
  if (["home", "manage"].includes(state.fleetMode)) {
    renderFleetMenu();
  } else if (state.fleetMode === "odometer-log") {
    renderFleetOdometerLog();
  } else if (state.fleetMode === "fuel-prices") {
    renderFleetFuelPrices();
  } else if (state.fleetMode === "database") {
    const activeVehicles = state.vehicles.filter((vehicle) => vehicle.status_id !== 4);
    contentGrid.innerHTML = `<section class="panel fleet-list-view"><div class="fleet-list-heading"><div><p class="eyebrow">FLEET / DATABASE</p><h2>Active vehicles</h2></div></div><div class="fleet-table-scroll">${fleetTable(activeVehicles)}</div></section>`;
  } else if (state.fleetMode === "vehicle-detail") {
    const vehicle = state.vehicles.find(item => item.id === state.selectedVehicleId);
    if (!vehicle) { state.fleetMode = "database"; renderFleet(); return; }
    renderVehicleHistory(vehicle);
  } else if (["vin-new","vin-edit"].includes(state.fleetMode)) {
    contentGrid.innerHTML = `<section class="panel"><h2>${state.editingVin ? "Edit VIN record" : "Create VIN record"}</h2><p>VIN specifications are shared reference data.</p>${vinDataForm()}</section>`;
    const vinForm = document.querySelector("#vin-form");
    wireFleetFields(vinForm);
    vinForm.querySelector("[data-generate-vin]")?.addEventListener("click", () => {
      vinForm.elements.vin.value = generateTempVin();
    });
    if(state.editingVin){const form=document.querySelector("#vin-form");for(const [key,value] of Object.entries(state.editingVin)){if(form.elements[key])form.elements[key].value=value??"";}}
    document.querySelector("#vin-cancel").addEventListener("click",()=>{state.editingVin=null;state.fleetMode="vin";render();});
    document.querySelector("#vin-form").addEventListener("submit", async (event) => {
      event.preventDefault(); const values = Object.fromEntries(new FormData(event.currentTarget));
      for (const key of ["model_year", "registered_person_count", "engine_kw", "engine_hp", "engine_displacement", "engine_cylinders", "transmission_gears", "length_value", "battery_capacity", "motor_count", "motor_combined_power"]) values[key] = values[key] ? Number(values[key]) : null;
      Object.keys(values).forEach((key) => { if (values[key] === "") values[key] = null; });
      values.vin = values.vin?.trim().toUpperCase() || null;
      try {
        const path = state.editingVin ? `/api/vin/${encodeURIComponent(state.editingVin.vin_ref)}` : "/api/vin";
        await api(path, { method: state.editingVin ? "PUT" : "POST", body: JSON.stringify(values) });
        const meterUnitChanged = state.editingVin && values.odometer_unit !== state.editingVin.odometer_unit;
        state.fleetMode = "vin";
        state.editingVin = null;
        for (const tab of state.openWorkspaces) {
          if (tab.view === "fleet" && (["database", "vehicle-detail", "vin"].includes(tab.mode) ||
              (meterUnitChanged && ["fuel", "odometer", "new"].includes(tab.mode)))) tab.content = null;
        }
        await loadAll();
        for (const tab of state.openWorkspaces) {
          const form = tab.content?.querySelector("#vehicle-form");
          if (form) form.elements.vin_ref.dispatchEvent(new Event("input"));
        }
        showNotice("VIN record saved.", "success");
      }
      catch (error) { showNotice(`VIN record could not be saved: ${error.message}`, "error"); }
    });
  } else if (state.fleetMode === "fuel-log") {
    renderFleetFuelLog();
  } else if (state.fleetMode === "vin") {
    const activeVins = state.vins.filter((vin) => vin.status_id !== 4);
    contentGrid.innerHTML = `<section class="panel fleet-list-view"><div class="fleet-list-heading"><div><p class="eyebrow">FLEET / VIN</p><h2>Active VIN records</h2></div></div><div class="fleet-table-scroll"><table class="data-table dense-data-table fleet-register fleet-vins"><thead><tr><th>1NT-ID</th><th>VIN</th><th>Brand</th><th>Model</th><th>Year</th><th>Fuel</th><th>Body</th><th></th></tr></thead><tbody>${activeVins.map((v) => `<tr><td data-label="1NT-ID">${escapeHtml(v.vin_ref)}</td><td data-label="VIN">${escapeHtml(v.vin || v.vin_ref)}</td><td data-label="Brand">${escapeHtml(v.brand)}</td><td data-label="Model">${escapeHtml(v.model)}</td><td data-label="Year">${escapeHtml(v.model_year)}</td><td data-label="Fuel">${escapeHtml(v.fuel_type)}</td><td data-label="Body">${escapeHtml(v.body_type)}</td><td data-label="Details"><button type="button" class="table-action" data-edit-vin="${escapeHtml(v.vin || v.vin_ref)}">Open</button></td></tr>`).join("") || `<tr><td colspan="8">No active VIN records.</td></tr>`}</tbody></table></div></section>`;
    document.querySelectorAll("[data-edit-vin]").forEach(button=>button.addEventListener("click",async()=>{try{state.editingVin=await api(`/api/vin/${encodeURIComponent(button.dataset.editVin)}`);state.fleetMode="vin-edit";render();}catch(error){showNotice(error.message,"error");}}));

  } else if (state.fleetMode === "new") {
    contentGrid.innerHTML = `<section class="panel"><h2>${editing ? "Edit vehicle" : "Add to database"}</h2>${vehicleForm(editing)}</section>`;
    wireVehicleForm();

  } else if (["odometer", "fuel"].includes(state.fleetMode)) {
    renderFleetLogForm(state.fleetMode === "fuel");
  }
  wireVehicleRows();
}

let nextFilterToggleId = 1;

function filterGrid(headings, rows, emptyMessage) {
  const filter = settingsText("Filter", "Suodata");
  const count = rows.length === 1 ? settingsText("1 record", "1 rivi") : settingsText(`${rows.length} records`, `${rows.length} riviä`);
  return `<div class="table-summary"><span data-row-count role="status">${count}</span></div>
    <div class="fleet-table-scroll"><table class="dense-data-table filter-grid"><thead>
      <tr class="column-filter-row">${headings.map((label, index) => `<th><input type="search" data-column-filter="${index}" placeholder="${escapeHtml(label)}" aria-label="${filter} ${escapeHtml(label)}"></th>`).join("")}</tr>
      <tr>${headings.map(label => `<th scope="col">${escapeHtml(label)}</th>`).join("")}</tr></thead>
      <tbody>${rows.join("") || `<tr><td colspan="${headings.length}">${escapeHtml(emptyMessage)}</td></tr>`}</tbody>
    </table></div>`;
}

function wireColumnFilters(root = contentGrid) {
  const table = root.querySelector(".filter-grid");
  if (!table) return;
  const filterRow = table.tHead.querySelector(".column-filter-row");
  installFilterToggle(table, filterRow);
  const filters = [...table.querySelectorAll("[data-column-filter]")];
  const count = root.querySelector("[data-row-count]");
  const apply = () => {
    const rows = [...table.tBodies[0].rows].filter(row => row.cells.length > 1);
    let visible = 0;
    const active = filters.filter(input => input.value.trim());
    rows.forEach(row => {
      const matches = active.every(input => {
        const cell = row.cells[Number(input.dataset.columnFilter)];
        return matchesTableFilter(cell.textContent, input.value, cell.dataset.filterDate);
      });
      row.hidden = !matches;
      if (matches) visible++;
    });
    if (count) count.textContent = settingsText(`Rows shown ${visible} / ${rows.length}`, `Rivejä näkyvissä ${visible} / ${rows.length}`);
  };
  filters.forEach(input => input.addEventListener("input", apply));
  return apply;
}

function matchesTableFilter(rawValue, rawQuery, isoDate) {
  const value = String(rawValue ?? "").trim();
  const query = String(rawQuery ?? "").trim();
  const compare = query.match(/^(>=|<=|>|<|=)\s*(-?\d+(?:[.,]\d+)?|\d{4}-\d{2}-\d{2})$/);
  if (compare) {
    const dateQuery = /^\d{4}-\d{2}-\d{2}$/.test(compare[2]);
    const number = value.replace(/[^\d,.-]/g, "").replace(",", ".");
    const a = dateQuery ? Date.parse(isoDate ?? value) : Number(number || NaN);
    const b = dateQuery ? Date.parse(compare[2]) : Number(compare[2].replace(",", "."));
    if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
    return compare[1] === ">" ? a > b : compare[1] === ">=" ? a >= b : compare[1] === "<" ? a < b : compare[1] === "<=" ? a <= b : a === b;
  }
  if (query.startsWith("!") && query.length > 1) return !value.toLocaleLowerCase().includes(query.slice(1).toLocaleLowerCase());
  return value.toLocaleLowerCase().includes(query.toLocaleLowerCase());
}

function enhanceTableFilters() {
  document.querySelectorAll("table.data-table:not(.settings-records table):not(.filter-grid)").forEach(table => {
    const header = table.tHead?.rows[0];
    if (!header) return;
    let filterRow = table.tHead.querySelector(".column-filter-row");
    if (!filterRow) {
      filterRow = table.tHead.insertRow(0);
      filterRow.className = "column-filter-row";
      [...header.cells].forEach((cell, index) => {
        const th = filterRow.insertCell();
        th.scope = "col";
        const input = document.createElement("input");
        input.type = "search";
        input.placeholder = "Filter…";
        input.setAttribute("aria-label", `Filter ${cell.textContent.trim() || `column ${index + 1}`}`);
        input.addEventListener("input", () => {
          [...table.tBodies].flatMap(body => [...body.rows]).forEach(row => {
            if (row.cells.length === 1 && row.cells[0].colSpan > 1) return;
            const values = [...filterRow.cells].map((filterCell, column) => ({ query: filterCell.querySelector("input")?.value.trim().toLocaleLowerCase(), column })).filter(item => item.query);
            row.hidden = values.some(item => !matchesTableFilter(row.cells[item.column]?.textContent || "", item.query));
          });
        });
        th.appendChild(input);
      });
    }
    installFilterToggle(table, filterRow);
  });
}

function installFilterToggle(table, filterRow) {
  if (!filterRow) return;
  if (!table.dataset.filterToggleId) table.dataset.filterToggleId = String(nextFilterToggleId++);
  const toggleSelector = `:scope > button[data-table-filter-toggle="${table.dataset.filterToggleId}"]`;
  let button = table.parentElement.querySelector(toggleSelector);
  if (!button) {
    button = document.createElement("button");
    button.type = "button";
    button.className = "table-filter-toggle";
    button.dataset.tableFilterToggle = table.dataset.filterToggleId;
    table.parentElement.insertBefore(button, table);
  }
  if (!button.dataset.bound) {
    button.dataset.bound = "true";
    button.addEventListener("click", () => {
      filterRow.hidden = !filterRow.hidden;
      table.classList.toggle("filters-collapsed", filterRow.hidden);
      button.textContent = filterRow.hidden ? settingsText("Show filters", "Näytä suodattimet") : settingsText("Hide filters", "Piilota suodattimet");
      button.setAttribute("aria-expanded", String(!filterRow.hidden));
    });
  }
  filterRow.hidden = true;
  table.classList.add("filters-collapsed");
  button.textContent = settingsText("Show filters", "Näytä suodattimet");
  button.setAttribute("aria-expanded", "false");
}

function fleetTable(vehicles = state.vehicles.filter((vehicle) => vehicle.status_id !== 4)) {
  const costLabel = `${settingsText("Kilometer cost", "Kilometrikustannus")} (${fleetCostLabel()})`;
  return `<table class="data-table dense-data-table fleet-register fleet-vehicles"><thead><tr><th>1NT-ID</th><th>Reg</th><th>Vehicle</th><th>VIN</th><th>Odo</th><th>${costLabel}</th><th></th></tr></thead><tbody>
    ${vehicles.map((vehicle) => `<tr data-view-vehicle="${vehicle.id}" tabindex="0"><td data-label="1NT-ID">${escapeHtml(vehicle.public_ref)}</td><td data-label="Reg">${escapeHtml(vehicle.registration_number)}</td><td data-label="Vehicle">${escapeHtml([vehicle.brand, vehicle.model].filter(Boolean).join(" "))}</td><td data-label="VIN">${escapeHtml(vehicle.vin || vehicle.vin_ref)}</td><td data-label="Odo">${escapeHtml(vehicle.current_odometer_value ?? "")} ${escapeHtml(vehicle.current_odometer_unit || "")}</td><td data-label="${costLabel}">${fleetCostInputValue(vehicle.cost_per_km_eur, fleetCostUnit())}</td><td data-label="Actions"><button class="table-action" data-edit-vehicle="${vehicle.id}">Edit</button></td></tr>`).join("") || `<tr><td colspan="7">No vehicles yet.</td></tr>`}
  </tbody></table>`;
}

function wireVehicleRows() {
  document.querySelectorAll("[data-view-vehicle]").forEach(row => row.addEventListener("click", event => {
    if (event.target.closest("button")) return;
    switchView("fleet", "vehicle-detail", { vehicleId: Number(row.dataset.viewVehicle) });
  }));
  document.querySelectorAll("[data-edit-vehicle]").forEach((button) => button.addEventListener("click", () => {
    state.editingVehicleId = Number(button.dataset.editVehicle); state.fleetMode = "new"; render();
  }));
  document.querySelectorAll("[data-delete-vehicle]").forEach((button) => button.addEventListener("click", async () => {
    const vehicle = state.vehicles.find((item) => item.id === Number(button.dataset.deleteVehicle));
    const label = vehicle?.registration_number || vehicle?.public_ref || "vehicle";
    if (!vehicle || !window.confirm(`Delete ${label}?`)) return;
    try { await api(`/api/fleet/vehicles/${vehicle.id}`, { method: "DELETE" }); await loadAll(); showNotice("Vehicle deleted.", "success"); }
    catch (error) { showNotice("Vehicle could not be deleted.", "error"); }
  }));
}

function wireVehicleForm() {
  const vehicleFormElement = document.querySelector("#vehicle-form");
  const vehicle = state.vehicles.find(item => item.id === Number(vehicleFormElement.elements.id.value));
  const vinField = vehicleFormElement.elements.vin_ref;
  const preview = vehicleFormElement.querySelector("[data-vin-preview]");
  const t = settingsText;
  const refreshPreview = () => {
    const key = vinField.value;
    vinField.innerHTML = vehicleVinOptions(key);
    const record = state.vins.find(row => row.vin_ref === key);
    vehicleFormElement.querySelectorAll("[data-vin-meter-unit]").forEach(node => { node.textContent = record?.odometer_unit || "km"; });
    if (!record) {
      preview.textContent = t("Create the record in the VIN database first.", "Luo tietue ensin VIN-tietokannassa.");
      return;
    }
    const specs = [[t("Internal ID", "Sisäinen tunnus"), record.vin_ref], [t("Brand", "Merkki"), record.brand],
      [t("Model", "Malli"), record.model], [t("Body type", "Korityyppi"), record.body_type],
      [t("Model year", "Vuosimalli"), record.model_year], [t("Energy source", "Käyttövoima"), record.fuel_type],
      [t("Engine", "Moottori"), record.engine_type], ["kW", record.engine_kw]];
    preview.innerHTML = `<div class="vehicle-detail-grid">${specs.map(([label, value]) =>
      `<div><span>${label}</span><strong>${escapeHtml(value ?? "—")}</strong></div>`
    ).join("")}</div>`;
  };
  vinField.addEventListener("input", refreshPreview);
  refreshPreview();
  const ownerId = vehicle?.owner_ref ? vehicle.owner_ref.split("-")[1] : null;
  loadContactChoices(vehicleFormElement.elements.owner_contact_id, ownerId);
  document.querySelector("#vehicle-reset").addEventListener("click", () => { state.editingVehicleId=null;state.fleetMode="home";render(); });
  document.querySelectorAll("[data-edit-vehicle]").forEach((button) => {
    button.addEventListener("click", () => {
      state.editingVehicleId = Number(button.dataset.editVehicle);
      render();
    });
  });
  vehicleFormElement.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const id = Number(form.get("id"));
    const payload = Object.fromEntries(form.entries());
    delete payload.id;
    const contactId = payload.owner_contact_id;
    delete payload.owner_contact_id;

    payload.current_odometer_value = payload.current_odometer_value
      ? Number(payload.current_odometer_value)
      : null;
    Object.keys(payload).forEach((key) => {
      if (payload[key] === "") payload[key] = null;
    });
    if (vehicle) {
      for (const field of ["current_odometer_value", "starting_odometer_value"]) {
        if (String(payload[field] ?? "") === String(vehicle[field] ?? "")) delete payload[field];
      }
    }
    const path = id ? `/api/fleet/vehicles/${id}` : "/api/fleet/vehicles";
    const method = id ? "PUT" : "POST";
    const submit = vehicleFormElement.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
      if (contactId != null && contactId !== "keep") {
        payload.owner_ref = null;
        if (contactId) {
          const registry = await api("/api/settings/system-prefixes");
          const contact = registry.find(row => row.entity_name === "contact");
          if (!contact) throw new Error(t("Configure a contact prefix first.", "Määritä ensin yhteystietojen prefix."));
          payload.owner_ref = `${contact.prefix}-${contactId}`;
        }
      }
      await api(path, { method, body: JSON.stringify(payload) });
    } catch (error) {
      showNotice(error.message, "error");
      return;
    } finally {
      submit.disabled = false;
    }
    state.editingVehicleId = null;
    state.fleetMode = "database";
    await loadAll();
    showNotice("Vehicle saved.", "success");
  });
}

function resetVehicleForm() {
  state.editingVehicleId = null; state.fleetMode="home"; renderFleet();
}

function renderSettings() {
  const t = settingsText;
  if (state.settingsMode === "addons") {
    contentGrid.replaceChildren();
    renderPluginTiles(true);
    return;
  }
  const selected = settingsSections.find(([id]) => id === state.settingsMode);
  if (!selected) {
    contentGrid.innerHTML = `<div class="settings-groups settings-section-menu"><section class="settings-group">
      <h3>${directoryLabel("Settings")}</h3>
      <div class="settings-home-grid">${settingsSections.map(([id,en,fi], index) =>
        `<button type="button" class="settings-tile settings-group settings-group-${index + 1}" data-settings-section="${id}">${t(en,fi)}</button>`).join("")}</div>
    </section></div>`;
    contentGrid.querySelectorAll("[data-settings-section]").forEach(button => {
      button.onclick = () => switchView("settings", button.dataset.settingsSection);
    });
    return;
  }
  const settings = state.settings || {};
  const profile = state.profile || {};
  const openItems = new Set([...contentGrid.querySelectorAll("[data-settings-toggle][aria-expanded=true]")].map(item => item.dataset.settingsToggle));
  const facts = (rows) => `<dl class="settings-facts">${rows.map(([label, value]) => `<dt>${label}</dt><dd>${escapeHtml(value || "–")}</dd>`).join("")}</dl>`;
  const save = `<button type="submit">${t("Save", "Tallenna")}</button>`;
  const timeZones = [...new Set(["UTC", "Europe/Helsinki", ...(Intl.supportedValuesOf?.("timeZone") || [])])];
  const datasets = {
    prefixes: ["/api/settings/prefixes", [["prefix", t("Class code", "Luokkatunnus")], ["entity_name", t("Entity", "Kohde")], ["database_name", t("Database", "Tietokanta")]]],
  };
  const groups = [
    [t("Registry", "Rekisterit"), [
      ["contacts", registryTitle("contacts")],
      ["finance-accounts", registryTitle("finance-accounts")],
      ["payment-cards", registryTitle("payment-cards")],
      ["addresses", registryTitle("addresses")],
      ["countries", registryTitle("countries")],
      ["postal-codes", registryTitle("postal-codes")],
      ["registry-types", registryTitle("registry-types")],
    ]],
    [t("User preferences", "Käyttäjäkohtaiset asetukset"), [
      ["themes", t("Themes", "Teemat"), `
        <label class="settings-field">${t("Theme", "Teema")}
          <select id="theme-select"><option value="light">${t("Light", "Vaalea")}</option><option value="dark">${t("Dark", "Tumma")}</option></select>
        </label>`],
      ["language", t("Language", "Kieli"), `
        <label class="settings-field">${t("Language", "Kieli")}
          <select id="language-select"><option value="en" lang="en">English</option><option value="fi" lang="fi">Suomi</option></select>
        </label>
        <p class="muted">${t("Applies to settings, the application menu and product classifications.", "Kielivalinta koskee asetuksia, sovellusvalikkoa ja tuoteluokittelua.")}</p>`],
      ["date-time-format", t("Date and time format", "Päivämäärän ja kellonajan esitystapa"), `
        <label class="settings-field">${t("Date", "Päivämäärä")}<select data-preference="date_format">
          <option value="dmy_dot">31.12.2026</option><option value="ymd_dash">2026-12-31</option><option value="mdy_slash">12/31/2026</option></select></label>
        <label class="settings-field">${t("Time", "Kellonaika")}<select data-preference="time_format">
          <option value="24h">17:05</option><option value="24h_seconds">17:05:09</option><option value="12h">5:05 PM</option></select></label>`],
      ["time-zone", t("Time zone", "Aikavyöhyke"), `
        <label class="settings-field">${t("Time zone for recording and display", "Kirjausten ja näytön aikavyöhyke")}
          <select data-preference="time_zone"><option value="local">${t("Device time zone", "Laitteen aikavyöhyke")}</option>
          ${timeZones.map(zone => `<option value="${escapeHtml(zone)}">${escapeHtml(zone)}</option>`).join("")}</select>
        </label>`],
      ["currency", t("Default currency", "Oletusvaluutta"), `
        <label class="settings-field">${t("Currency for product prices, refuelings and station prices", "Tuotehintojen, tankkausten ja asemahintojen valuutta")}
          <select data-preference="default_currency">${currencyOptions()}</select>
        </label>`],
      ["fleet-units", t("Fleet display units", "FLEETin näyttöyksiköt"), `
        <label class="settings-field">${t("Consumption", "Kulutus")}
          <select data-preference="fleet_consumption_unit"><option value="l_per_100km">l/100 km</option><option value="km_per_l">km/l</option></select>
        </label>
        <label class="settings-field">${t("Kilometer cost", "Kilometrikustannus")}
          <select data-preference="fleet_cost_unit"><option value="cent_per_km">${t("c/km", "snt/km")}</option><option value="eur_per_km">€/km</option></select>
        </label>`],
    ]],
    [t("User", "Käyttäjä"), [
      ["profile", t("User settings", "Käyttäjäasetukset"), `
        ${facts([[t("Username", "Käyttäjätunnus"), profile.username || state.username], [t("Account created", "Tili luotu"), displayWallTime(profile.created_at?.slice(0, 10))], [t("Account information", "Tilin tiedot"), profile.info]])}
        <form class="settings-form" id="display-name-form">
          <label class="settings-field">${t("Display name", "Näyttönimi")}<input name="display_name" maxlength="100" autocomplete="nickname" value="${escapeHtml(profile.display_name)}"></label>
          <label class="settings-field">${t("My contact", "Oma kontakti")}<select name="contact_id" disabled></select></label>
          ${save}
        </form>`],
      ["roles", t("Roles", "Roolit"), `${facts([[t("Current role", "Nykyinen rooli"), profile.role]])}<p class="muted">${t("Role management is planned.", "Roolien hallinta on suunnitteilla.")}</p>`],
      ["task-groups", registryTitle("task-groups")],
      ["note-books", registryTitle("note-books")],
    ]],
    [t("Database", "Tietokanta"), [
      ["personal", t("My database settings", "Omat asetukset")],
      ["stock-locations", registryTitle("stock-locations")],
      ["links", t("Create 1NT-Link", "Luo 1NT-Link"), undefined, t("Create a 1NT-Link as a QR code that opens the refueling form with the vehicle already selected after signing in.", "QR-koodiksi luotu 1NT-Link avaa tankkauslomakkeen kirjautumisen jälkeen niin, että ajoneuvo on jo valittu.")],
      ["classifications", t("All classifications", "Kaikki luokittelut")],
      ["main-classifications", registryTitle("main-classifications")],
      ["product-categories", registryTitle("product-categories")],
      ["product-subcategories", registryTitle("product-subcategories")],
      ["prefixes", t("1NT-ID management", "1NT-ID-hallinta"), ""],
      ["defaults", t("Defaults", "Oletusasetukset"), undefined, t("Currency, fuel types and other shared defaults.", "Valuutta, polttoainelajit ja muut yhteiset oletukset.")],
      ["addons", t("Add-ons", "Lisäosat")],
      ["api", t("API settings", "API-asetukset")],
      ["import", t("Data import", "Tietojen tuonti")],
    ]],
    [t("System", "Järjestelmä"), [
      ["map-settings", t("Map", "Kartta"), '<div data-map-settings aria-live="polite"></div>' + mapInstallGuide()],
      ["system-info", t("System information", "Järjestelmätiedot"), facts([
        [t("Application", "Sovellus"), settings.app_name],
        [t("Environment", "Ympäristö"), settings.app_env],
        [t("Database backend", "Tietokantamoottori"), settings.db_backend],
      ])],
      ["documentation", t("System documentation", "Järjestelmän dokumentaatio"), `<a href="/docs">${t("Open API documentation", "Avaa API-dokumentaatio")}</a>`],
    ]],
  ];
  const registryModes = new Set(["contacts", "addresses", "countries", "postal-codes", "registry-types", "stock-locations", "main-classifications", "product-categories", "product-subcategories", "task-groups", "note-books"]);
  registryModes.add("finance-accounts");
  registryModes.add("payment-cards");
  const index = settingsSections.indexOf(selected);
  const visibleGroups = [groups[index]];
  if (selected[0] === "preferences") {
    visibleGroups.push([t("Browser preferences", "Selainkohtaiset asetukset"), [
      ["display-mode", t("Display mode", "Näyttötila"), `
        <label class="settings-field">${t("Display mode", "Näyttötila")}
          <select data-browser-setting="mode">
            <option value="auto">${t("Automatic", "Automaattinen")}</option>
            <option value="desktop">${t("Desktop", "Työpöytä")}</option>
            <option value="mobile">${t("Mobile", "Mobiili")}</option>
          </select>
        </label>
        <p class="muted">${t("Automatic follows the window width. Desktop keeps Portal tabs visible.", "Automaattinen tila seuraa ikkunan leveyttä. Työpöytätilassa Portalin välilehdet pysyvät näkyvissä.")}</p>`],
      ["scale", t("Interface scale", "Käyttöliittymän skaala"), `
        <label class="settings-field">${t("Scale", "Skaala")}
          <select data-browser-setting="scale">${browserDisplay.scales.map(value => `<option value="${value}">${value} %${value === 100 ? t(" (default)", " (oletus)") : ""}</option>`).join("")}</select>
        </label>`],
    ]]);
  }
  if (selected[0] === "database") {
    const lookups = Object.keys(fleetRegistryLabels).map(kind => "fleet-" + kind);
    lookups.forEach(id => registryModes.add(id));
    visibleGroups.push(["Fleet", lookups.map(id => [id,registryTitle(id)])]);
    const projectModes = ["project-groups", "project-classes"];
    projectModes.forEach(id => registryModes.add(id));
    visibleGroups.push([t("Projects", "Projektit"), projectModes.map(id => [id, registryTitle(id)])]);
  }
  contentGrid.innerHTML = `<div class="settings-groups settings-section-menu" lang="${profile.language || "en"}">
    ${visibleGroups.map(([heading, items], part) => `
    <section class="settings-group settings-group-${part ? 2 : index + 1}">
      <h3>${heading}</h3>
      <div class="settings-tiles">${items.map(([id, label, content, description]) => {
        if (id === "addons") return `<button type="button" class="settings-tile" data-open-addons><span>${label}</span><span>›</span></button>`;
        if (registryModes.has(id)) return `<a class="settings-tile" href="/settings/${id}" data-registry-view="${id}"><span>${label}</span><span class="settings-tile-arrow" aria-hidden="true">›</span></a>`;
        if (content === undefined) return `<div class="settings-tile settings-planned" ${description ? `title="${description}"` : ""}><span>${label}</span><small>${t("Planned", "Suunnitteilla")}</small></div>`;
        return `<button class="settings-tile" type="button" data-settings-toggle="${id}" aria-controls="setting-${id}" aria-expanded="${openItems.has(id)}"><span>${label}</span><span class="settings-tile-arrow" aria-hidden="true">⌄</span></button>`;
      }).join("")}</div>
      ${items.filter(([, , content]) => content !== undefined).map(([id, , content]) => `
        <div class="settings-item-content" id="setting-${id}" ${openItems.has(id) ? "" : "hidden"}>
          ${content}${datasets[id] ? '<div class="settings-records" aria-live="polite"></div>' : ""}
        </div>`).join("")}
    </section>`).join("")}
    <div><button type="button" class="registry-button" data-settings-back>${t("Back", "Takaisin")}</button></div></div>`;

  async function loadRecords(item, id) {
    const list = item.querySelector(".settings-records");
    const [path, columns, prepareRows] = datasets[id];
    list.dataset.loaded = "true";
    list.textContent = t("Loading…", "Ladataan…");
    try {
      const records = await api(path);
      const rows = prepareRows ? prepareRows(records) : records;
      list.innerHTML = rows.length ? `<table class="data-table"><thead><tr>${columns.map(([, label]) => `<th scope="col">${label}</th>`).join("")}</tr></thead><tbody>${rows.map(row => `<tr>${columns.map(([key]) => `<td>${escapeHtml(row[key] ?? "–")}</td>`).join("")}</tr>`).join("")}</tbody></table>` : `<p class="muted">${t("No records yet.", "Ei vielä tietueita.")}</p>`;
    } catch {
      list.textContent = t("Could not load records. Close and reopen this section to retry.", "Tietueita ei voitu ladata. Sulje ja avaa kohta uudelleen.");
      delete list.dataset.loaded;
    }
  }

  contentGrid.querySelector("[data-settings-back]").onclick = () => workspaceBack("settings");
  contentGrid.querySelector("[data-open-addons]")?.addEventListener("click", () => switchView("settings", "addons"));
  contentGrid.querySelectorAll("[data-registry-view]").forEach(link => {
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      switchView("registry", link.dataset.registryView);
      viewTitle.tabIndex = -1;
      viewTitle.focus();
    });
  });
  contentGrid.querySelectorAll("[data-settings-toggle]").forEach(tile => {
    const id = tile.dataset.settingsToggle;
    const panel = contentGrid.querySelector(`#setting-${id}`);
    const loadIfNeeded = () => {
      if (!panel.hidden && id === "map-settings") loadMapSettings(panel.querySelector("[data-map-settings]"));
      if (!panel.hidden && datasets[id] && !panel.querySelector(".settings-records").dataset.loaded) loadRecords(panel, id);
      if (!panel.hidden && id === "profile") loadContactChoices(panel.querySelector('[name="contact_id"]'), state.profile?.contact_id);
    };
    tile.onclick = () => {
      panel.hidden = !panel.hidden;
      tile.setAttribute("aria-expanded", String(!panel.hidden));
      loadIfNeeded();
    };
    loadIfNeeded();
  });

  if (selected[0] === "user") bindProfileForm();
  if (selected[0] !== "preferences") return;
  const themeSelect = contentGrid.querySelector("#theme-select");
  themeSelect.value = state.preferences.theme || "light";
  themeSelect.onchange = async () => {
    themeSelect.disabled = true;
    try {
      const { theme } = await api("/api/auth/preferences", { method: "PUT", body: JSON.stringify({ theme: themeSelect.value }) });
      state.preferences.theme = theme;
      applyInterfacePreferences();
    } catch {
      themeSelect.value = state.preferences.theme;
      showNotice(t("Could not save theme.", "Teemaa ei voitu tallentaa."), "error");
    } finally {
      themeSelect.disabled = false;
    }
  };

  contentGrid.querySelectorAll("[data-browser-setting]").forEach(select => {
    const key = select.dataset.browserSetting;
    select.value = browserDisplay.get(key);
    select.onchange = () => {
      if (!browserDisplay.save(key, select.value)) {
        showNotice(t("This setting only lasts until you reload the page.", "Asetus on voimassa vain sivun uudelleenlataukseen asti."), "error");
      }
    };
  });
  const defaults = { default_currency: "EUR", date_format: "dmy_dot", time_format: "24h", time_zone: "UTC", fleet_consumption_unit: "l_per_100km", fleet_cost_unit: "cent_per_km" };
  contentGrid.querySelectorAll("[data-preference]").forEach(select => {
    const key = select.dataset.preference;
    const savedValue = state.preferences[key] ?? defaults[key];
    select.value = [...select.options].some(option => option.value === String(savedValue)) ? savedValue : defaults[key];
    select.onchange = async () => {
      select.disabled = true;
      try {
        const value = select.value;
        const updated = await api("/api/auth/preferences", { method: "PUT", body: JSON.stringify({ [key]: value }) });
        state.preferences[key] = updated[key];
        applyInterfacePreferences();
        if (key.startsWith("fleet_")) refreshFleetUnitViews();
        if (key === "date_format" || key === "time_format") {
          for (const tab of state.openWorkspaces) {
            if (tab.view === "fleet" && ["fuel-prices", "fuel-log"].includes(tab.mode)) tab.content = null;
            if (tab.view === "products" && tab.mode === "price-history") tab.content = null;
            tab.content?.querySelectorAll("[data-display-time]").forEach(node => {
              node.textContent = trackedTime(node.dataset.displayTime);
            });
          }
          document.querySelector("#current-date").textContent = homeDateLabel();
          if (state.view === "settings") renderSettings();
        }
        if (key === "time_zone") refreshTimeZoneViews();
      } catch {
        select.value = state.preferences[key] ?? defaults[key];
        showNotice(t("Could not save setting.", "Asetusta ei voitu tallentaa."), "error");
      } finally {
        select.disabled = false;
      }
    };
  });

  const languageSelect = contentGrid.querySelector("#language-select");
  languageSelect.value = profile.language || "en";
  languageSelect.onchange = async () => {
    languageSelect.disabled = true;
    try {
      applyProfile(await api("/api/auth/me", { method: "PUT", body: JSON.stringify({ language: languageSelect.value }) }));
      refreshCatalogWorkspaces();
      render();
      contentGrid.querySelector("#language-select")?.focus();
    } catch {
      languageSelect.value = state.profile?.language || "en";
      showNotice(t("Could not save language.", "Kieltä ei voitu tallentaa."), "error");
    } finally {
      languageSelect.disabled = false;
    }
  };

  function bindProfileForm() {
    const form = contentGrid.querySelector("#display-name-form");
    form.onsubmit = async (event) => {
      event.preventDefault();
      const button = form.querySelector("button");
      button.disabled = true;
      try {
        const data = Object.fromEntries(new FormData(form));
        if (data.contact_id === "keep") delete data.contact_id;
        if (data.contact_id != null) data.contact_id = data.contact_id ? Number(data.contact_id) : null;
        const previousContact = state.profile?.contact_id;
        const body = JSON.stringify(data);
        const profile = await api("/api/auth/me", { method: "PUT", body });
        applyProfile(profile);
        form.elements.display_name.value = profile.display_name;
        renderChrome();
        showNotice(t("Profile saved.", "Profiili tallennettu."), "success");
        if (previousContact !== profile.contact_id) refreshFleetVehicleList();
      } catch {
        showNotice(t("Could not save. Check the value and try again.", "Tallennus epäonnistui. Tarkista arvo ja yritä uudelleen."), "error");
      } finally {
        button.disabled = false;
      }
    };
  }
}

async function refreshFleetVehicleList() {
  try {
    state.vehicles = await api("/api/fleet/vehicles");
    for (const tab of state.openWorkspaces) {
      if (tab.view === "fleet" && ["home", "database", "vehicle-detail"].includes(tab.mode)) tab.content = null;
      const select = tab.view === "fleet" && tab.content?.querySelector("#fuel-vehicle-select");
      if (select) {
        const selected = select.value;
        const options = new Map([...select.options].map(option => [Number(option.dataset.vehicleId), option]));
        for (const vehicle of state.vehicles) {
          const option = options.get(vehicle.id);
          if (option) select.append(option);
        }
        select.value = selected;
      }
    }
  } catch {
    showNotice(settingsText("Could not refresh the vehicle list.", "Ajoneuvolistaa ei voitu päivittää."), "error");
  }
}

function releaseNotebooks(tabs) {
  if (tabs.some(tab => tab.notebook?.pending()) &&
      !confirm(settingsText("Close with unsaved notes?", "Suljetaanko tallentamattomat muistiinpanot?"))) return false;
  for (const tab of tabs) {
    tab.notebook?.dispose();
    delete tab.notebook;
  }
  return true;
}

window.addEventListener("beforeunload", event => {
  if (state.openWorkspaces.some(tab => tab.notebook?.pending())) {
    event.preventDefault();
    event.returnValue = true;
  }
});

function refreshNotebookWorkspaces() {
  for (const tab of state.openWorkspaces) {
    if (tab.view !== "notebook" || tab.notebook?.pending()) continue;
    releaseNotebooks([tab]);
    tab.content = null;
  }
}

function renderNotebook(mode) {
  const tab = state.openWorkspaces.find(item => item.id === state.activeWorkspaceId);
  if (!tab.notebook) {
    tab.notebook = createNotebook({
      api, path: notebookBooksPath, mode, listOnly: /^\d+$/.test(mode), t: settingsText, renderSheet: renderNotebookSheet,
      manageBooks: () => switchView("registry", "note-books", { registryReturnMode: "notebook" }),
      onMode(next) {
        tab.mode = next;
        if (tab.id === state.activeWorkspaceId) {
          state.notebookMode = next;
          document.querySelector("#open-ositium").href = ositiumUrl(next);
        }
      },
    });
  }
  if (contentGrid.firstChild !== tab.notebook.root) contentGrid.replaceChildren(tab.notebook.root);
}

function renderNotebookSheet(page) {
  const t = settingsText;
  if (!page.columns.length) return `<p class="notebook-description muted">${t("This spreadsheet has no columns yet.", "Tässä taulukossa ei ole vielä sarakkeita.")}</p>`;
  const rows = page.rows.map(row => `<tr>${page.columns.map(column => {
    const value = Object.hasOwn(row.cells, column.col_key) ? row.cells[column.col_key] : null;
    const text = typeof value === "boolean" ? (value ? t("Yes", "Kyllä") : t("No", "Ei")) : value ?? "–";
    return `<td>${escapeHtml(typeof text === "object" ? JSON.stringify(text) : text)}</td>`;
  }).join("")}</tr>`).join("");
  return `<div class="registry-scroll"><table class="registry-table">
    <thead><tr>${page.columns.map(column => `<th scope="col">${escapeHtml(column.name)}</th>`).join("")}</tr></thead>
    <tbody>${rows || `<tr><td colspan="${page.columns.length}">${t("No rows yet.", "Ei vielä rivejä.")}</td></tr>`}</tbody>
  </table></div>`;
}

function renderRegistry(mode, openId) {
  if (["finance-accounts","payment-cards"].includes(mode)) return paymentRegistry(mode);
  const fleetKind = mode.startsWith("fleet-") ? mode.slice(6) : null;
  const models = fleetKind === "models";
  const returnMode = state.registryReturnMode;
  const t = settingsText;
  const isProductClass = row => row.database_name === "products" && row.table_name === "products" && row.entity_name !== "product";
  const name = t("Name", "Nimi");
  const typeLabel = t("Type", "Tyyppi");
  const projectClasses = mode === "project-classes";
  const projectCategory = projectClasses || mode === "project-groups";
  const projectStatuses = [t("Archived", "Arkistoitu"), t("Active", "Aktiivinen")];
  const showsTaskHistory = mode === "task-groups";
  const showsSubcategories = mode === "product-subcategories";
  const showsStockAddresses = mode === "stock-locations";
  const showsAddressGroups = mode === "addresses";
  const addressLabel = t("Address", "Osoite");
  const withoutAddress = t("Without an address", "Ilman osoitetta");
  const unavailableAddress = t("Address unavailable", "Osoite ei ole käytettävissä");
  const managesBooks = mode === "note-books";
  const hasSearchVisibility = managesBooks || showsAddressGroups || mode === "contacts";
  const bookStatuses = { 1: t("1 – Active", "1 – Aktiivinen"), 4: t("4 – Deleted", "4 – Poistettu") };
  const openLabel = managesBooks || mode === "contacts" || showsTaskHistory || showsStockAddresses || showsSubcategories ? t("Open", "Avaa") : t("Edit", "Muokkaa");
  const groupsLabel = t("Groups", "Ryhmät");
  const groupName = group => group.display_name || group.name;
  const addressFields = [
    ["name", name, 255],
    ["address1", t("Street address", "Katuosoite"), 255],
    ["address2", t("Address line 2", "Osoiterivi 2"), 255],
    ["country", t("Country", "Maa"), 50],
    ["postcode", t("Postal code", "Postinumero"), 20],
    ["city", t("City", "Postitoimipaikka"), 100],
    ["lat", t("Latitude", "Leveysaste"), 16],
    ["lon", t("Longitude", "Pituusaste"), 16],
    ["type_id", typeLabel],
  ];
  const geographic = mode === "countries" || mode === "postal-codes";
  const definitions = {
    countries: {
      path: "/api/settings/countries",
      fields: [["code", t("Country code", "Maakoodi"), 2], ["name_fi", t("Finnish name", "Suomenkielinen nimi"), 50], ["name_en", t("English name", "Englanninkielinen nimi"), 50]],
      addLabel: t("Add country", "Lisää maa"),
    },
    "postal-codes": {
      path: "/api/settings/postal-codes",
      fields: [["country_code", t("Country", "Maa")], ["postcode", t("Postal code", "Postinumero"), 20], ["city", t("Postal locality", "Postitoimipaikka"), 100]],
      addLabel: t("Add postal code", "Lisää postinumero"),
    },
    addresses: {
      path: "/api/settings/addresses", fields: addressFields,
      columns: [["public_ref", "1NT-ID"], addressFields[0], addressFields[1], addressFields[5], ["location_type", typeLabel], ["group_ids", groupsLabel]],
      addLabel: t("Add address", "Lisää osoite"),
      usesTypes: true,
      removeInEditor: true,
    },
    contacts: {
      path: "/api/settings/contacts",
      fields: [
        ["kind", t("Contact kind", "Kontaktin laji")],
        ["name", t("Display name", "Näyttönimi"), 150],
        ["email", t("Email", "Sähköposti"), 254, "email"],
        ["phone", t("Phone", "Puhelin"), 50, "tel"],
        ["type_id", typeLabel],
        ["note", t("Note", "Muistiinpano"), 2000, "textarea"],
      ],
      columns: [["public_ref", "1NT-ID"], ["name", name], ["email", t("Email", "Sähköposti")], ["phone", t("Phone", "Puhelin")], ["kind", t("Contact kind", "Kontaktin laji")]],
      addLabel: t("Add contact", "Lisää kontakti"),
      usesTypes: true,
      removeInEditor: true,
    },
    "registry-types": {
      path: registryTypesPath,
      fields: [["display_name", name, 50]],
      addLabel: t("Add type", "Lisää tyyppi"), removeInEditor: true,
    },
    "stock-locations": {
      path: "/api/stock/locations", fields: [["name", name, 150], ["address_id", addressLabel]],
      columns: [["address_name", addressLabel], ["name", name]],
      addLabel: t("Add stock location", "Lisää varastopaikka"),
    },
    "main-classifications": {
      path: "/api/settings/system-prefixes",
      readOnly: true,
      fields: [],
      columns: [["prefix", t("1NT-ID prefix", "1NT-ID-etukoodi")], ["label", t("Target", "Kohde")],
                ["database_name", t("Database", "Tietokanta")], ["table_name", t("Table", "Taulu")]],
      prepareRows: rows => rows.filter(row => !isProductClass(row)).map(row => ({...row, label: classLabel(row)})),
    },
    "product-categories": {
      path: "/api/settings/product-categories/records",
      fields: [["name", t("Default name", "Oletusnimi"), 150], ["name_fi", "Suomi", 150], ["name_en", "English", 150], ["code", t("Code", "Koodi"), 10], ["public_prefix", t("Main category prefix (4 digits)", "Pääkategorian etukoodi (4 numeroa)"), 4]],
      columns: [["localized", t("Display name", "Näyttönimi")], ["system_name", t("System name", "Järjestelmänimi")], ["code", t("Code", "Koodi")], ["public_prefix", t("1NT-ID prefix", "1NT-ID-etukoodi")]],
      prepareRows: rows => rows.filter(row => row.parent_id == null),
      addLabel: t("Add product classification", "Lisää tuoteluokittelu"),
      removeInList: true,
    },
    "product-subcategories": {
      path: "/api/settings/product-categories/records",
      fields: [["name", t("English name", "Nimi englanniksi"), 150], ["name_fi", t("Finnish name", "Nimi suomeksi"), 150],
               ["code", t("Code", "Koodi"), 10], ["parent_id", t("Parent category", "Yläluokka")]],
      columns: [["localized", t("Display name", "Näyttönimi")], ["code", t("Code", "Koodi")], ["parent", t("Parent category", "Yläluokka")]],
      prepareRows: rows => rows.filter(row => row.parent_id != null),
      addLabel: t("Add subcategory", "Lisää alaluokka"),
      removeInEditor: true,
    },
    "task-groups": {
      path: taskGroupsPath, fields: [["display_name", name, 50]],
      addLabel: t("Add task group", "Lisää tehtäväryhmä"), removeInEditor: true,
    },
    "note-books": {
      path: notebookBooksPath,
      fields: [["name", name, 120], ["description", t("Description", "Kuvaus"), 255, "textarea"], ["status_id", t("Status", "Tila")]],
      columns: [["public_ref", "1NT-ID"], ["name", name], ["description", t("Description", "Kuvaus")], ["status_id", t("Status", "Tila")]],
      addLabel: t("Add notebook", "Lisää muistikirja"),
    },
  };
  if (fleetKind) {
    const fields = [["name", name, 150]];
    if (["types", "body-types"].includes(fleetKind)) fields.push(["code", t("Code", "Koodi"), 50]);
    if (fleetKind === "energy-sources") fields.push(["unit", t("Unit", "Yksikkö")]);
    definitions[mode] = {path: `/api/fleet/lookups/${fleetKind}`, fields,
      columns: models ? [["brand_name", t("Brand", "Merkki")], ...fields] : fields,
      addLabel: t("Add", "Lisää")};
  }
  if (projectCategory) {
    const group = t("Project group", "Projektiryhmä");
    const common = [["name", name, 150], ["description", t("Description", "Kuvaus"), 500, "textarea"],
      ["sort_order", t("Sort order", "Järjestysnumero")], ["status_id", t("Status", "Tila")]];
    definitions[mode] = {
      path: projectClasses ? "/api/projects/classes" : "/api/projects/groups",
      fields: projectClasses ? [["group_id", group], ...common] : common,
      columns: projectClasses ? [["group_name", group], ...common] : common,
      addLabel: projectClasses ? t("Add project class", "Lisää projektiluokka") : t("Add project group", "Lisää projektiryhmä"),
    };
  }
  const { path, fields, columns = fields, addLabel, removeInList, removeInEditor, usesTypes, readOnly, prepareRows } = definitions[mode];
  const compact = fleetKind || removeInEditor || showsStockAddresses || mode === "note-books";
  const control = ([key, label, maxLength, type]) => {
    if (projectCategory && key === "status_id") return `<label class="settings-field">${label}<select name="status_id">
      <option value="1">${projectStatuses[1]}</option><option value="0">${projectStatuses[0]}</option></select></label>`;
    if (key === "sort_order") return `<label class="settings-field">${label}<input type="number" name="sort_order" min="0" max="2147483647" required></label>`;
    if (key === "group_id") return `<label class="settings-field">${label}<select name="group_id" required></select></label>`;
    if (managesBooks && key === "status_id") {
      const options = Object.entries(bookStatuses).map(([id, text]) => `<option value="${id}">${text}</option>`).join("");
      return `<label class="settings-field">${label}<select name="status_id" required>${options}</select></label>`;
    }
    let input = `<input name="${key}" type="${type || "text"}" maxlength="${maxLength}" ${geographic || key === "name" || key === "display_name" || (fleetKind && key === "code") ? "required" : ""}>`;
    if (key === "kind" && mode === "contacts") input = '<select name="kind">' +
      ["", "person", "organization"].map(k => `<option value="${k}">${contactKindLabel(k)}</option>`).join("") + "</select>";
    if (key === "country_code") input = '<select name="country_code" required></select>';
    if (showsAddressGroups && key === "country") input = '<input name="country" maxlength="50" list="address-country-options"><datalist id="address-country-options"></datalist>';
    if (showsAddressGroups && key === "postcode") input += `<button type="button" class="registry-button" data-add-postal hidden>${t("Add postal code", "Lisää postinumero")}</button>`;
    if (type === "textarea") input = `<textarea name="${key}" maxlength="${maxLength}" rows="3"></textarea>`;
    if (key === "unit") input = '<select name="unit"><option>l</option><option>kWh</option><option>kg</option></select>';
    if (key === "type_id") input = `<select name="type_id"><option value="">${t("No type", "Ei tyyppiä")}</option></select>`;
    if (key === "parent_id") input = `<select name="parent_id"><option value="">${t("Choose a parent category", "Valitse yläluokka")}</option></select>`;
    if (key === "address_id") input = `<select name="address_id"><option value="">${withoutAddress}</option></select>`;
    return `<label class="settings-field">${label}${input}</label>`;
  };
  contentGrid.innerHTML = `
    <section class="registry-workspace" data-registry-mode="${mode}" lang="${state.profile?.language || "en"}">
      <div data-registry-list class="${compact ? "registry-compact-list" : ""}">
        <div class="registry-toolbar">
          <a class="registry-button" href="${returnMode === "notebook" ? "/notebook" : returnMode === "manage" ? "/portal" : returnMode ? "/pdb" : "/settings"}" data-registry-back>${t("Back", "Takaisin")}</a>
          ${models ? `<label class="registry-address-filter">${t("Brand", "Merkki")}<select data-brand-filter></select></label>` : ""}
          ${showsStockAddresses ? `<label class="registry-address-filter"><span>${addressLabel}</span><select data-address-filter>
            <option value="all">${t("All addresses", "Kaikki osoitteet")}</option><option value="unassigned">${withoutAddress}</option>
          </select></label>` : ""}
          <label class="registry-filter"><span class="visually-hidden">${t("Filter records", "Suodata tietueita")}</span><input type="search" placeholder="${showsStockAddresses ? t("Find a stock location…", "Hae varastopaikkaa…") : t("Filter records…", "Suodata tietueita…")}"></label>
          ${showsAddressGroups && state.profile?.role === "admin" ? `<button type="button" class="registry-button" data-missing-coordinates disabled>${t("Find missing coordinates", "Hae puuttuvat koordinaatit")}</button>` : ""}
          ${readOnly ? "" : `<button type="button" class="registry-button registry-primary" data-registry-add disabled>＋ ${addLabel}</button>`}
        </div>
        ${mode === "product-categories" ? `<h3>${t("Product prefix registry", "Tuotteille varatut etukoodit")}</h3>
          <div class="registry-scroll"><table class="registry-table">
            <thead><tr><th>${t("Prefix", "Etukoodi")}</th><th>${t("Product class", "Tuoteluokka")}</th><th>${t("Assigned category", "Liitetty tuoteluokka")}</th></tr></thead>
            <tbody data-product-prefixes></tbody></table></div>
          <h3>${t("Catalog categories", "Katalogin tuoteluokat")}</h3>` : ""}
        <div class="registry-scroll">
          <table class="registry-table${projectCategory || fleetKind || usesTypes || showsStockAddresses || showsSubcategories || mode === "note-books" ? " registry-detail-table" : ""}" aria-label="${registryTitle(mode)}">
            <thead><tr>${columns.map(([, label]) => `<th scope="col">${label}</th>`).join("")}${readOnly ? "" : `<th scope="col" class="registry-actions">${t("Actions", "Toiminnot")}</th>`}</tr></thead>
            <tbody></tbody>
          </table>
        </div>
        <p class="registry-status" role="status"></p>
        <button type="button" class="registry-button" data-registry-retry hidden>${t("Retry", "Yritä uudelleen")}</button>
      </div>
      ${showsStockAddresses ? `<section class="registry-editor" data-stock-location-detail hidden></section>` : ""}
      ${showsAddressGroups ? `<dialog data-postal-dialog><form method="dialog">
        <h3>${t("Add postal code", "Lisää postinumero")}</h3>
        <p data-postal-summary></p>
        <label>${t("Postal locality", "Postitoimipaikka")}<input name="city" maxlength="100" required></label>
        <button type="submit">${t("Save", "Tallenna")}</button>
        <button type="button" data-dismiss>${t("Cancel", "Peruuta")}</button>
      </form></dialog>` : ""}
      <form class="registry-editor" ${showsAddressGroups ? 'spellcheck="false" autocomplete="off"' : ""} hidden>
        <h3></h3>
        ${mode === "contacts" ? `<div class="registry-fields contact-grid" data-contact-header>${[0,1,4,2,3].map(i => control(fields[i])).join("")}</div>
          <div data-contact-card></div>${control(fields[5])}
` :
          `<div class="registry-fields">${fields.map(control).join("")}</div>`}
        ${showsAddressGroups ? `<div class="address-lookup">
          <button type="button" class="registry-button" data-coordinates>${t("Find coordinates", "Hae koordinaatit")}</button>
          <small>${t("Local only · Finland", "Vain paikallinen haku · Suomi")} · © OpenStreetMap contributors · Geofabrik</small>
          <div role="status" data-coordinate-status></div>
          <div class="map-tools" data-coordinate-options></div>
        </div><fieldset class="registry-address-groups"><legend>${groupsLabel}</legend><div></div></fieldset>` : ""}
        ${hasSearchVisibility ? `<label class="registry-search-visibility">
          <input type="checkbox" name="show_in_search" checked>
          <span>${t("Show in search results", "Näytä hakutuloksissa")}
            <small>${managesBooks
              ? t("Applies to text and 1NT-ID searches for this notebook and all its pages.", "Koskee muistikirjan ja sen kaikkien sivujen teksti- ja 1NT-ID-hakuja.")
              : t("Applies to text and 1NT-ID searches.", "Koskee sekä teksti- että 1NT-ID-hakua.")}</small>
          </span>
        </label>` : ""}
        <div class="registry-form-actions">
          <button type="submit" class="registry-button registry-primary">${t("Save", "Tallenna")}</button>
          <button type="button" class="registry-button" data-registry-cancel>${t("Back to list", "Takaisin luetteloon")}</button>
          ${mode === "contacts" ? `<button type="button" class="registry-button" data-contact-edit hidden>${t("Edit", "Muokkaa")}</button>` : ""}
          ${removeInEditor ? `<button type="button" class="registry-button danger-action" data-registry-delete hidden>${t("Remove", "Poista")}</button>` : ""}
        </div>
        ${showsTaskHistory ? `<section class="task-group-history" data-task-history hidden>
          <h4>${t("All tasks", "Kaikki tehtävät")}</h4>
          <p class="muted task-status" role="status"></p>
          <button type="button" class="registry-button" data-task-history-retry hidden>${t("Retry", "Yritä uudelleen")}</button>
          <ul class="task-list task-history-list"></ul>
        </section>` : ""}
      </form>
    </section>`;
  const root = contentGrid.querySelector(".registry-workspace");
  const list = root.querySelector("[data-registry-list]");
  const form = root.querySelector("form.registry-editor");
  const stockDetail = root.querySelector("[data-stock-location-detail]");
  const groupFields = form.querySelector(".registry-address-groups div");
  const submit = form.querySelector('[type="submit"]');
  const cancel = form.querySelector("[data-registry-cancel]");
  const remove = form.querySelector("[data-registry-delete]");
  const heading = form.querySelector("h3");
  const taskHistory = form.querySelector("[data-task-history]");
  const historyList = taskHistory?.querySelector("ul");
  const historyStatus = taskHistory?.querySelector('[role="status"]');
  const historyRetry = taskHistory?.querySelector("[data-task-history-retry]");
  const brandFilter = root.querySelector("[data-brand-filter]");
  const addressFilter = root.querySelector("[data-address-filter]");
  const filter = root.querySelector("input[type=search]");
  const tableBody = root.querySelector("tbody:not([data-product-prefixes])");
  const productPrefixBody = root.querySelector("[data-product-prefixes]");
  let productPrefixes = [];
  const status = root.querySelector(".registry-status");
  const retry = root.querySelector("[data-registry-retry]");
  const add = root.querySelector("[data-registry-add]");
  const missingCoordinates = root.querySelector("[data-missing-coordinates]");
  const back = root.querySelector("[data-registry-back]");
  let records = [];
  let addresses = [];
  let groups = [];
  let stockDetailId = null;
  let editingId = null;
  let loading = false;
  let registryRefreshPending = false;
  let historyRequest = 0;

  let countryRows = [];
  let postalRows = [];
  const postalDialog = root.querySelector("[data-postal-dialog]");
  const addPostal = form.querySelector("[data-add-postal]");
  function selectedCountry() {
    const input = form.elements.country.value.trim().toLowerCase();
    return countryRows.find(row => [row.code, row.name_en, row.name_fi].some(value => value.toLowerCase() === input));
  }
  const resetLookup = showsAddressGroups ? bindAddressLookup(form, selectedCountry) : null;
  function updateLocality(changed = false) {
    if (!showsAddressGroups) return;
    const country = selectedCountry();
    const postcode = form.elements.postcode.value.trim();
    const postal = postalRows.find(row => row.country_code === country?.code && row.postcode === postcode);
    if (postal) form.elements.city.value = postal.city;
    else if (changed && form.elements.city.readOnly) form.elements.city.value = "";
    form.elements.city.readOnly = Boolean(postal);
    addPostal.hidden = !country || !postcode || Boolean(postal);
  }
  if (postalDialog) {
    for (const key of ["country", "postcode"]) form.elements[key].oninput = () => updateLocality(true);
    const postalForm = postalDialog.querySelector("form");
    addPostal.onclick = () => {
      postalDialog.querySelector("[data-postal-summary]").textContent = selectedCountry().code + " · " + form.elements.postcode.value;
      postalForm.elements.city.value = form.elements.city.value;
      postalDialog.showModal();
    };
    postalDialog.querySelector("[data-dismiss]").onclick = () => postalDialog.close();
    postalForm.onsubmit = async event => {
      event.preventDefault();
      const data = {country_code: selectedCountry().code, postcode: form.elements.postcode.value.trim(), city: postalForm.elements.city.value.trim()};
      const button = postalForm.querySelector("[type=submit]");
      button.disabled = true;
      try {
        await api("/api/settings/postal-codes", {method: "POST", body: JSON.stringify(data)});
        postalRows.push(data);
        updateLocality();
        postalDialog.close();
      } catch (error) { showNotice(errorText(error, error.message), "error"); }
      finally { button.disabled = false; }
    };
  }

  function addressOption(address) {
    return new Option(addressChoiceLabel(address), address.id);
  }

  function setAddressOptions(selectedAddress, keepUnavailable) {
    const select = form.elements.address_id;
    select.replaceChildren(new Option(withoutAddress, ""), ...addresses.map(addressOption));
    if (addresses.some(address => String(address.id) === String(selectedAddress))) {
      select.value = String(selectedAddress);
    } else if (keepUnavailable) {
      select.add(new Option(unavailableAddress, "keep"));
      select.value = "keep";
    }
  }

  function cellValue(row, key) {
    if (projectCategory && key === "status_id") return row.group_status === 0 && row.status_id === 1
      ? t("Group archived", "Ryhmä arkistoitu") : projectStatuses[row.status_id];
    if (managesBooks && key === "status_id") return bookStatuses[row.status_id] ?? row.status_id;
    if (mode === "contacts" && key === "kind") return contactKindLabel(row.kind);
    if (key === "public_ref" && (mode === "contacts" || mode === "addresses")) {
      const prefix = state.entityPrefixes?.get(mode === "contacts" ? "contact" : "location");
      return prefix ? `${prefix}-${row.id}` : null;
    }
    if (models && key === "brand_name") return state.fleetLookups.brands.find(brand => brand.id === row.brand_id)?.name;
    if (showsStockAddresses && key === "address_name") {
      return row.address_name || (row.location_ref ? unavailableAddress : withoutAddress);
    }
    if (showsAddressGroups && key === "group_ids") {
      return groups.filter(group => row.group_ids?.includes(group.id)).map(groupName).join(", ");
    }
    return row[key];
  }

  function drawRows() {
    const query = filter.value.trim().toLocaleLowerCase();
    if (productPrefixBody) {
      const assigned = new Map(records.map(row => [row.public_prefix, localizedLabel(row)]));
      const visible = productPrefixes.map(row => [row.prefix, classLabel(row),
        assigned.get(row.prefix) || t("Available", "Vapaana")])
        .filter(cells => cells.some(value => value.toLocaleLowerCase().includes(query)));
      productPrefixBody.innerHTML = visible.map(cells =>
        `<tr>${cells.map(value => `<td>${escapeHtml(value)}</td>`).join("")}</tr>`).join("") ||
        `<tr><td colspan="3">${t("No matching prefixes.", "Ei vastaavia etukoodeja.")}</td></tr>`;
    }
    const scope = addressFilter?.value || "all";
    const visibleColumns = showsStockAddresses && scope !== "all" ? [columns[1]] : columns;
    const matchesAddress = row => scope === "all" || (scope === "unassigned" ? !row.location_ref : String(row.address_id) === scope);
    const scoped = records.filter(row => matchesAddress(row) && (!models || !brandFilter.value || row.brand_id === Number(brandFilter.value)));
    const shown = scoped.filter(record =>
      (["product-categories", "product-subcategories"].includes(mode) && categoryMatches(record, query)) ||
      (mode === "contacts" && ["given_names","call_name","surname","nickname","former_names","birth_surname","legal_name","trading_names"].some(key => record[key]?.toLocaleLowerCase().includes(query))) || visibleColumns.some(([key]) => String(cellValue(record, key) ?? "").toLocaleLowerCase().includes(query)));
    if (showsStockAddresses) root.querySelector("thead tr").innerHTML = `${visibleColumns.map(([, label]) => `<th scope="col">${label}</th>`).join("")}<th scope="col" class="registry-actions">${t("Actions", "Toiminnot")}</th>`;
    tableBody.innerHTML = shown.map(row => `<tr>${visibleColumns.map(([key, label]) => {
      const value = cellValue(row, key);
      const empty = value == null || value === "";
      return `<td data-label="${escapeHtml(label)}"${empty ? " data-empty" : ""}><span>${escapeHtml(empty ? "–" : value)}</span></td>`;
    }).join("")}${readOnly ? "" : `<td class="registry-row-actions">
      <button type="button" class="registry-button" data-edit="${escapeHtml(row.id)}" aria-label="${openLabel} ${escapeHtml(row.localized || row.name)}">${openLabel}</button>
      ${removeInList ? `<button type="button" class="registry-button danger-action" data-remove="${escapeHtml(row.id)}" aria-label="${t("Remove", "Poista")} ${escapeHtml(row.name)}">${t("Remove", "Poista")}</button>` : ""}
    </td>`}</tr>`).join("");
    status.textContent = shown.length ? `${shown.length} / ${scoped.length}` : t("No records to display.", "Ei näytettäviä tietueita.");
  }

  async function loadRecords() {
    if (loading) return;
    loading = true;
    retry.hidden = true;
    if (missingCoordinates) missingCoordinates.disabled = true;
    if (add) add.disabled = true;
    status.textContent = t("Loading…", "Ladataan…");
    try {
      const [rows, types, addressRows, addressGroups, registryPrefixes, countries, postcodes, projectGroups] = await Promise.all([
        api(fleetKind ? "/api/fleet/lookups" : managesBooks ? path + "?include_deleted=true" : path),
        usesTypes ? api(registryTypesPath) : [],
        showsStockAddresses || mode === "contacts" ? api("/api/settings/addresses") : [],
        showsAddressGroups ? api("/api/settings/address-groups") : [],
        productPrefixBody ? api("/api/settings/system-prefixes") : [],
        showsAddressGroups || mode === "contacts" || mode === "postal-codes" ? api("/api/settings/countries") : [],
        showsAddressGroups ? api("/api/settings/postal-codes") : [],
        projectClasses ? api("/api/projects/groups") : [],
      ]);
      if (mode === "contacts") addresses = addressRows;
      countryRows = countries;
      postalRows = postcodes;
      if (showsAddressGroups) form.querySelector("datalist").replaceChildren(...countries.flatMap(row =>
        [row.code, row.name_fi, row.name_en].map(value => new Option(value, value))));
      if (mode === "postal-codes") form.elements.country_code.replaceChildren(new Option("", ""),
        ...countries.map(row => new Option(row.code + " · " + t(row.name_en, row.name_fi), row.code)));
      productPrefixes = registryPrefixes.filter(isProductClass);
      records = prepareRows ? prepareRows(rows) : fleetKind ? rows[fleetKind] : rows;
      if (mode === "product-categories" || mode === "product-subcategories") {
        setCategoryRecords(rows);
        refreshCatalogWorkspaces();
        records = records.map(row => ({...row, localized: localizedLabel(row), parent: localizedLabel(categoryById(row.parent_id))}));
      }
      if (fleetKind) state.fleetLookups = rows;
      if (models) brandFilter.innerHTML = fleetOptions(rows.brands, brandFilter.value, "id", t("Choose a brand", "Valitse merkki"));
      groups = projectClasses ? projectGroups : addressGroups;
      if (showsStockAddresses) {
        state.stockLocations = rows;
        addresses = addressRows;
        const scope = addressFilter.value;
        addressFilter.replaceChildren(new Option(t("All addresses", "Kaikki osoitteet"), "all"),
          new Option(withoutAddress, "unassigned"), ...addresses.map(addressOption));
        addressFilter.value = [...addressFilter.options].some(option => option.value === scope) ? scope : "all";
        if (!form.hidden) {
          const value = form.elements.address_id.value;
          const record = records.find(row => row.id === editingId);
          setAddressOptions(value, record?.location_ref && (value === "keep" || value === String(record.address_id)));
        }
        refreshStockLocationChoices();
        if (!stockDetail.hidden) {
          const record = records.find(row => row.id === stockDetailId);
          if (record) openStockDetail(record, false);
          else closeStockDetail();
        }
      }
      if (usesTypes) {
        const select = form.elements.type_id;
        const selected = select.value;
        select.replaceChildren(select.options[0], ...types.map(type => new Option(type.display_name ?? type.name, type.id)));
        select.value = selected;
      }
      drawRows();
      if (add) add.disabled = models && !brandFilter.value;
      if (missingCoordinates) missingCoordinates.disabled = false;
    } catch {
      status.textContent = t("Could not load records.", "Tietueita ei voitu ladata.");
      retry.hidden = false;
    } finally {
      loading = false;
      if (registryRefreshPending) {
        registryRefreshPending = false;
        loadRecords();
      }
    }
  }

  function openStockDetail(record, focus = true) {
    stockDetailId = record.id;
    const address = addresses.find(row => row.id === record.address_id);
    const addressText = address ? [address.name, address.address1, address.address2,
      [address.postcode, address.city].filter(Boolean).join(" "), address.country].filter(Boolean).join(" · ")
      : cellValue(record, "address_name");
    const items = state.stock.filter(item => item.stock_location_id === record.id);
    stockDetail.innerHTML = `
      <h3 tabindex="-1">${escapeHtml(record.name)}</h3>
      <dl class="settings-facts"><dt>1NT-ID</dt><dd>${escapeHtml(record.public_ref ?? "—")}</dd>
        <dt>${addressLabel}</dt><dd>${escapeHtml(addressText)}</dd></dl>
      <div class="registry-form-actions">
        <button type="button" class="registry-button registry-primary" data-stock-edit>${t("Edit", "Muokkaa")}</button>
        <button type="button" class="registry-button" data-stock-back>${t("Back to list", "Takaisin luetteloon")}</button>
      </div>
      <h4>${t("Stock items", "Varastossa olevat tuotteet")}</h4>
      ${items.length ? `<ul>${items.map(item => `<li>${escapeHtml(item.product_name)} · ${escapeHtml(item.public_ref)}</li>`).join("")}</ul>`
        : `<p class="muted">${t("This location is empty.", "Varastopaikka on tyhjä.")}</p>`}`;
    stockDetail.querySelector("[data-stock-back]").onclick = () => { closeStockDetail(); add.focus(); };
    stockDetail.querySelector("[data-stock-edit]").onclick = () => openEditor(record);
    form.hidden = list.hidden = true;
    stockDetail.hidden = false;
    if (focus) stockDetail.querySelector("h3").focus();
  }

  function closeStockDetail() {
    stockDetail.hidden = true;
    list.hidden = false;
    stockDetailId = null;
  }

  async function loadTaskHistory() {
    const request = ++historyRequest;
    historyList.replaceChildren();
    historyRetry.hidden = true;
    historyStatus.textContent = t("Loading tasks…", "Ladataan tehtäviä…");
    try {
      const tasks = await api(`/api/tasks?group_id=${editingId}`);
      if (request !== historyRequest) return;
      historyList.innerHTML = tasks.map(task => `<li>
        <span>${escapeHtml(task.text)}</span>
        <span class="task-history-state">${task.done ? t("Completed", "Valmis") : t("Open", "Avoin")}</span>
        <small>${displayTimeElement(task.legacy_created ?? task.created_at)}</small>
      </li>`).join("");
      historyStatus.textContent = tasks.length ? "" : t("No tasks in this group yet.", "Tässä ryhmässä ei ole vielä tehtäviä.");
    } catch {
      if (request !== historyRequest) return;
      historyStatus.textContent = t("Could not load tasks.", "Tehtäviä ei voitu ladata.");
      historyRetry.hidden = false;
    }
  }

  let collectContact;
  function openEditor(record) {
    resetLookup?.();
    editingId = record?.id ?? null;
    if (remove) remove.hidden = editingId === null || Boolean(record?.is_default);
    heading.textContent = record ? (showsTaskHistory ? record.name : `${t("Edit", "Muokkaa")} · ${record.localized || record.name}`) : addLabel;
    if (showsSubcategories) {
      const select = form.elements.parent_id;
      select.required = true;
      const choices = state.productCategories.filter(row => row.id !== editingId && (row.parent_id == null || row.id === record?.parent_id));
      select.replaceChildren(select.options[0], ...choices.map(row => new Option(localizedLabel(row), row.id)));
    }
    if (projectClasses) {
      const choices = groups.filter(group => record ? group.id === record.group_id : group.status_id === 1);
      const prompt = choices.length ? t("Select a group", "Valitse ryhmä") : t("Create or activate a group first", "Luo tai aktivoi ensin ryhmä");
      form.elements.group_id.replaceChildren(new Option(prompt, ""), ...choices.map(group => new Option(group.name, group.id)));
      form.elements.group_id.disabled = Boolean(record);
    }
    for (const [key] of fields) form.elements[key].value = record?.[key] ?? (key === "unit" ? "l" : "");
    if (projectCategory) {
      form.elements.sort_order.value = record?.sort_order ?? 0;
      form.elements.status_id.value = record?.status_id ?? 1;
    }
    if (hasSearchVisibility) form.elements.show_in_search.checked = record?.show_in_search ?? true;
    if (managesBooks) {
      const statusField = form.elements.status_id;
      statusField.value = String(record?.status_id ?? 1);
      statusField.disabled = !record;
      statusField.closest("label").hidden = !record;
    }
    if (showsSubcategories && record?.name_en && record.name_en !== record.name) {
      form.elements.name.value = record.name_en;
      form.elements.name_fi.value = record.name_fi || record.name;
    }
    if (mode === "contacts") {
      form.querySelector("[data-contact-header] [data-roles]")?.remove();
      collectContact = mountContactCard(form, record, records, addresses, countryRows);
      const edit = form.querySelector("[data-contact-edit]");
      function setContactMode(reading) {
        form.querySelectorAll("[data-contact-card] details").forEach(panel => { panel.open = false; });
        form.classList.toggle("contact-reading", reading);
        form.querySelectorAll(".contact-value").forEach(node => node.remove());
        for (const input of form.querySelectorAll("input, select, textarea")) {
          input.disabled = reading;
          if (reading && input.name !== "show_in_search") {
            const value = document.createElement("span");
            value.className = "contact-value";
            const isDate = input.type === "date" || input.dataset.contactDate === "birthday";
            if (isDate) value.dataset.displayTime = input.value;
            value.textContent = (isDate ? displayWallTime(input.value) : input.tagName === "SELECT" ? input.selectedOptions[0]?.textContent : input.value) || "—";
            input.after(value);
          }
        }
        edit.hidden = !reading;
        submit.hidden = reading;
        if (remove) remove.hidden = reading || !record;
        heading.textContent = record ? (reading ? record.name : t("Edit", "Muokkaa") + " · " + record.name) : addLabel;
      }
      setContactMode(Boolean(record));
      edit.onclick = () => { setContactMode(false); form.elements.kind.focus(); };
    }
    updateLocality();
    if (mode === "countries") form.elements.code.readOnly = Boolean(record);
    if (models) heading.textContent += " · " + cellValue(record || {brand_id: Number(brandFilter.value)}, "brand_name");
    if (showsStockAddresses) {
      setAddressOptions(record ? record.address_id : addressFilter.value, record?.location_ref);
      stockDetail.hidden = true;
      cancel.textContent = record ? t("Back to details", "Takaisin tietoihin") : t("Back to list", "Takaisin luetteloon");
    }
    if (groupFields) groupFields.innerHTML = groups.map(group => `<label><input type="checkbox" name="group_ids" value="${group.id}"${record?.group_ids?.includes(group.id) ? " checked" : ""}> ${escapeHtml(groupName(group))}</label>`).join("");
    list.hidden = true;
    form.hidden = false;
    if (taskHistory) taskHistory.hidden = !record;
    if (taskHistory && record) {
      heading.tabIndex = -1;
      heading.focus();
      loadTaskHistory();
    } else if (form.classList.contains("contact-reading")) {
      form.querySelector("[data-contact-edit]").focus({preventScroll:true});
    } else {
      form.elements[fields[0][0]].focus();
    }
  }

  function closeEditor() {
    resetLookup?.();
    historyRequest++;
    form.hidden = true;
    list.hidden = false;
    editingId = null;
  }

  back.onclick = event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (returnMode === "notebook") workspaceBack("notebook", "books");
    else if (returnMode === "manage") workspaceBack("fleet", "manage");
    else if (returnMode) workspaceBack("products", returnMode);
    else workspaceBack("settings", ["contacts","addresses","countries","postal-codes","registry-types"].includes(mode) ? "registry" :
      ["task-groups","note-books"].includes(mode) ? "user" : "database");
  };
  filter.oninput = drawRows;
  retry.onclick = loadRecords;
  if (readOnly) {
    form.remove();
    loadRecords();
    return;
  }
  if (missingCoordinates) missingCoordinates.onclick = async () => {
    if (loading || add.disabled || missingCoordinates.disabled) return;
    if (!window.confirm(t(
      "Search all saved addresses locally, including those outside the filter? Unique verified matches will be saved only where both coordinates are missing.",
      "Haetaanko koordinaatit paikallisesti kaikille tallennetuille osoitteille suodattimesta riippumatta? Vain yksiselitteiset, vahvistetut osumat tallennetaan, jos molemmat koordinaatit puuttuvat."
    ))) return;
    const token = state.accessToken;
    missingCoordinates.disabled = add.disabled = true;
    status.textContent = t("Looking up missing coordinates locally…", "Haetaan puuttuvia koordinaatteja paikallisesti…");
    try {
      const result = await api("/api/map/geocode/missing", {
        method: "POST", mode: "same-origin", redirect: "error", cache: "no-store",
      });
      if (token !== state.accessToken) return;
      await loadRecords();
      if (token !== state.accessToken) return;
      const summary = t(
        `Checked ${result.checked} · Saved ${result.updated} · Skipped ${result.skipped}`,
        `Tarkistettu ${result.checked} · Tallennettu ${result.updated} · Ohitettu ${result.skipped}`
      );
      status.textContent = retry.hidden ? summary : summary + " · " + status.textContent;
    } catch (error) {
      status.textContent = error.status === 403
        ? t("Check administrator access and both switches in Settings → System → Map.",
            "Tarkista ylläpitäjän oikeudet sekä kartan ja osoitehaun kytkimet kohdassa Asetukset → Järjestelmä → Kartta.")
        : t("Could not verify the local lookup result. Reload the address list.",
            "Paikallisen haun tulosta ei voitu varmistaa. Lataa osoitelista uudelleen.");
      retry.hidden = false;
      missingCoordinates.disabled = add.disabled = false;
    }
  };
  add.onclick = () => openEditor();
  if (brandFilter) brandFilter.onchange = () => { add.disabled = !brandFilter.value; drawRows(); };
  if (addressFilter) addressFilter.onchange = drawRows;
  if (historyRetry) historyRetry.onclick = loadTaskHistory;
  function refreshRecords() {
    if (loading) registryRefreshPending = true;
    else loadRecords();
  }
  if (projectClasses) root.addEventListener("projectgroupschanged", refreshRecords);
  if (models) root.addEventListener("fleetbrandchange", refreshRecords);
  if (usesTypes) root.addEventListener("registrytypeschanged", refreshRecords);
  if (showsStockAddresses) root.addEventListener("stockaddresseschanged", refreshRecords);

  function refreshTypeLists() {
    for (const tab of state.openWorkspaces) {
      if (tab.view === "registry" && ["addresses", "contacts"].includes(tab.mode)) {
        tab.content?.querySelector(".registry-workspace")?.dispatchEvent(new Event("registrytypeschanged"));
      }
    }
  }

  function errorText(error, fallback) {
    const labels = {
      "This project category name is already in use.": t("This project category name is already in use.", "Tämä nimi on jo käytössä."),
      "Activate the project group first.": t("Activate the project group first.", "Aktivoi ensin projektiryhmä."),
      "Add this country to the registry first.": t("Add this country to the registry first.", "Lisää maa ensin maarekisteriin."),
      "Add this postal code to the registry first.": t("Add this postal code to the registry first.", "Lisää postinumero ensin postinumerorekisteriin."),
      "This postal code already exists for this country.": t("This postal code already exists for this country.", "Tämä postinumero on jo rekisterissä tälle maalle."),
      "This country code or name is already in use.": t("This country code or name is already in use.", "Tämä maakoodi tai nimi on jo käytössä."),
      "The locality differs from the postal code registry.": t("The locality differs from the postal code registry.", "Postitoimipaikka poikkeaa postinumerorekisterin tiedosta."),
      "A stock location with this name already exists.": t("A stock location with this name already exists.", "Samanniminen varastopaikka on jo olemassa."),
      "A registry type with this system name already exists.": t("A registry type with this system name already exists.", "Samalla systeeminimellä on jo tyyppi."),
      "This registry type is used by addresses or contacts.": t("This registry type is used by addresses or contacts.", "Tyyppi on käytössä osoitteissa tai kontakteissa."),
      "Registry type was not found.": t("Registry type was not found.", "Tyyppiä ei löytynyt."),
      "Address was not found.": t("Address was not found.", "Osoitetta ei löytynyt."),
      "An address group was not found.": t("An address group was not found.", "Osoiteryhmää ei löytynyt."),
      "Contact was not found.": t("Contact was not found.", "Kontaktia ei löytynyt."),
      "A task group with this system name already exists.": t("A task group with this system name already exists.", "Samalla systeeminimellä on jo tehtäväryhmä."),
      "The default task group cannot be removed.": t("The default task group cannot be removed.", "Oletusryhmää ei voi poistaa."),
      "Task group was not found.": t("Task group was not found.", "Tehtäväryhmää ei löytynyt."),
    };
    return labels[error.message] || fallback;
  }
  function setEditorBusy(busy) {
    if (resetLookup) {
      if (busy) resetLookup();
      form.querySelector("[data-coordinates]").disabled = busy;
    }
    submit.disabled = busy;
    cancel.disabled = busy;
    if (remove) remove.disabled = busy;
  }

  function refreshRelatedViews() {
    if (mode === "project-groups") {
      for (const tab of state.openWorkspaces) {
        if (tab.mode === "project-classes") tab.content?.querySelector(".registry-workspace")?.dispatchEvent(new Event("projectgroupschanged"));
      }
    }
    if (hasSearchVisibility) {
      for (const tab of state.openWorkspaces) {
        if (tab.view !== "search") continue;
        tab.content = null;
        if (state.splitView && state.secondaryWorkspaceId === tab.id) renderSplitPane();
      }
    }
    if (mode === "note-books") refreshNotebookWorkspaces();
    if (mode === "task-groups") {
      for (const tab of state.openWorkspaces) {
        if (tab.view === "logger" && tab.mode === "task") {
          tab.content?.querySelector("[data-task-workspace]")?.dispatchEvent(new Event("taskgroupschanged"));
        }
      }
    }
    if (mode === "registry-types") refreshTypeLists();
    if (mode === "contacts") refreshFleetVehicleList();
    if (mode === "addresses") {
      api("/api/stock/price-locations").then(locations => { state.locations = locations; }).catch(() => {});
      for (const tab of state.openWorkspaces) {
        if (tab.view === "fleet" && tab.mode === "fuel") {
          tab.content?.querySelector("#fleet-log-form")?.dispatchEvent(new Event("fuelstationschanged"));
        }
      }
      const stockRegistry = state.openWorkspaces.find(tab => tab.view === "registry" && tab.mode === "stock-locations");
      const stockView = stockRegistry?.content?.querySelector(".registry-workspace");
      if (stockView) stockView.dispatchEvent(new Event("stockaddresseschanged"));
      else api("/api/stock/locations").then(locations => {
        state.stockLocations = locations;
        refreshStockLocationChoices();
      }).catch(() => {});
    }
  }

  tableBody.onclick = async event => {
    const button = event.target.closest("[data-edit], [data-remove]");
    if (!button || loading || (add.disabled && !models)) return;
    const record = records.find(row => String(row.id) === (button.dataset.edit ?? button.dataset.remove));
    if (!record) return;
    if (button.dataset.edit) {
      if (mode === "contacts") {
        button.disabled = true;
        try {
          const card = await api(`${path}/${record.id}`);
          if (root.isConnected && form.hidden) openEditor(card);
        } catch (error) { showNotice(error.message, "error"); }
        finally { button.disabled = false; }
      } else if (showsStockAddresses) openStockDetail(record);
      else openEditor(record);
      return;
    }
    removeRecord(record);
  };

  async function removeRecord(record) {
    if (!record || add.disabled) return;
    const displayName = record.localized || record.name;
    const confirmation = mode === "task-groups"
      ? t(`Remove “${record.name}”? Its tasks will move to the default group.`, `Poistetaanko ”${record.name}”? Tehtävät siirretään oletusryhmään.`)
      : t(`Remove “${displayName}”?`, `Poistetaanko ”${displayName}”?`);
    if (!window.confirm(confirmation)) return;
    add.disabled = true;
    setEditorBusy(true);
    try {
      await api(`${path}/${record.id}`, { method: "DELETE" });
      closeEditor();
      refreshRelatedViews();
      await loadRecords();
      if (contentGrid.contains(root)) {
        showNotice(t("Record removed.", "Tietue poistettu."), "success");
        (add.disabled ? retry : add).focus();
      }
    } catch (error) {
      add.disabled = false;
      if (contentGrid.contains(root)) showNotice(errorText(error, error.message), "error");
    } finally {
      setEditorBusy(false);
    }
  }

  if (remove) remove.onclick = () => removeRecord(records.find(record => record.id === editingId));
  cancel.onclick = () => {
    const record = records.find(row => row.id === stockDetailId);
    closeEditor();
    if (record) openStockDetail(record);
    else add.focus();
  };
  form.onsubmit = async event => {
    event.preventDefault();
    if (form.classList.contains("contact-reading") || submit.disabled || (add.disabled && editingId == null)) return;
    const formData = new FormData(form);
    const data = Object.fromEntries([...formData].map(([key, value]) => [key, value.trim() || null]));
    if (projectCategory) {
      data.status_id = Number(data.status_id);
      data.sort_order = Number(data.sort_order);
      if (projectClasses) data.group_id = Number(form.elements.group_id.value);
    }
    if (managesBooks && editingId != null) {
      const original = records.find(row => row.id === editingId);
      data.status_id = Number(data.status_id);
      if (data.status_id === 4 && original.status_id !== 4 && !window.confirm(t(
        `Mark “${original.name}” as deleted? Its pages will be hidden until you restore the notebook.`,
        `Merkitäänkö ”${original.name}” poistetuksi? Sivut piilotetaan, kunnes palautat muistikirjan.`,
      ))) return;
      if (original.status_id === 1 && data.status_id === 1) delete data.status_id;
    }
    if (showsSubcategories && editingId != null) {
      const old = records.find(row => row.id === editingId);
      if (old?.name_en) {
        // Keep a distinct legacy default if both translations already exist.
        if (old.name_fi && old.name !== old.name_en && old.name !== old.name_fi) {
          data.name_en = data.name;
          data.name = old.name;
        } else {
          data.name_en = null;
        }
      }
    }
    if (mode === "contacts") collectContact(data);
    if (hasSearchVisibility) data.show_in_search = form.elements.show_in_search.checked;
    if (models) data.brand_id = records.find(row => row.id === editingId)?.brand_id ?? Number(brandFilter.value);
    if (showsAddressGroups) {
      data.group_ids = formData.getAll("group_ids").map(Number);
      for (const [key, limit] of [["lat", 90], ["lon", 180]]) {
        if (data[key] === null) continue;
        const value = data[key].replace(",", ".");
        if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(value) || Math.abs(Number(value)) > limit) {
          form.elements[key].focus();
          status.textContent = t("Invalid coordinates.", "Tarkista koordinaatit.");
          return;
        }
        data[key] = Number(value);
      }
      if ((data.lat === null) !== (data.lon === null)) {
        status.textContent = t("Enter both coordinates.", "Anna molemmat koordinaatit.");
        return;
      }
    }
    if (showsStockAddresses && data.address_id === "keep") delete data.address_id;
    const stayOpen = showsTaskHistory && editingId !== null;
    setEditorBusy(true);
    add.disabled = true;
    try {
      const result = await api(editingId ? `${path}/${editingId}` : path, {
        method: editingId ? "PUT" : "POST", body: JSON.stringify(data),
      });
      if (fleetKind) {
        await refreshFleetLookups();
        for (const tab of state.openWorkspaces) {
          if (tab.mode === "fleet-models") tab.content?.querySelector(".registry-workspace")?.dispatchEvent(new Event("fleetbrandchange"));
        }
      }
      if (stayOpen) {
        heading.textContent = result.name;
        form.elements.display_name.value = result.display_name;
      } else {
        closeEditor();
      }
      if (mode === "stock-locations") {
        state.stock.filter(item => item.stock_location_id === result.id).forEach(item => { item.stock_location = result.name; });
      }
      refreshRelatedViews();
      await loadRecords();
      const updated = records.find(row => row.id === stockDetailId);
      if (showsStockAddresses && updated && !add.disabled) openStockDetail(updated, contentGrid.contains(root));
      else if (showsStockAddresses) stockDetailId = null;
      if (contentGrid.contains(root)) {
        showNotice(t("Record saved.", "Tietue tallennettu."), "success");
        if (!stayOpen && !stockDetailId) (add.disabled ? retry : add).focus();
      }
    } catch (error) {
      add.disabled = false;
      if (contentGrid.contains(root)) {
        const fallback = fleetKind || mode === "product-categories" || mode === "product-subcategories" ? error.message : t("Could not save. Check the fields and try again.", "Tallennus epäonnistui. Tarkista kentät ja yritä uudelleen.");
        const message = showsStockAddresses && error.message === "A stock location with this name already exists."
          ? t("This address already has a stock location with this name.", "Tälle osoitteelle on jo tallennettu samanniminen varastopaikka.")
          : errorText(error, fallback);
        showNotice(message, "error");
      }
    } finally {
      setEditorBusy(false);
    }
  };
  loadRecords().then(() => {
    if (openId == null || !contentGrid.contains(root) || !retry.hidden) return;
    const button = tableBody.querySelector(`[data-edit="${Number(openId)}"]`);
    if (button) button.click();
    else showNotice(t("Record not found.", "Tietuetta ei löytynyt."), "error");
  });
}


function renderData() {
  contentGrid.innerHTML = `<section class="panel data-landing-empty"><h2>Data</h2><p class="muted">Additional data areas can be added here later.</p></section>`;
}

async function renderFinance() {
  if (state.financeMode === "receipts") return renderBank(true);
  if (state.financeMode === "expense") return expenseEditor();
  if (state.financeMode) return renderOrders(state.financeMode);
  const grid = document.createElement("section");
  grid.className = "panel ledger";
  contentGrid.replaceChildren(grid);
  try {
    transactionGrid(grid, await api("/api/finance/transactions"));
  } catch (error) { grid.textContent = error.message; }

}

function renderTaskList() {
  const t = settingsText;
  const tab = state.openWorkspaces.find(workspace => workspace.id === state.activeWorkspaceId);
  const completedInWindow = tab ? (tab.completedInTaskWindow ??= new Set()) : new Set();
  const sessionToken = state.accessToken;
  const hasSession = () => state.accessToken === sessionToken;
  const importKey = `1ntdb-tasks-imported:${state.username}`;
  let legacyTasks = [];
  try {
    const stored = JSON.parse(localStorage.getItem("1ntdb-tasks") || "[]");
    legacyTasks = stored.flatMap((task, index) => {
      const text = typeof task?.text === "string" ? task.text.trim() : "";
      return text ? [{ index, text, done: task.done === true, created: task.created || null }] : [];
    }).reverse();
  } catch {
    // Keep unreadable browser data available for recovery.
  }
  contentGrid.innerHTML = `<section class="panel task-workspace" data-task-workspace>
    <h2>${t("Tasks", "Tehtävät")}</h2>
    <form id="task-form" class="inline-entry task-entry">
      <input name="task" placeholder="${t("New task", "Uusi tehtävä")}" aria-label="${t("New task", "Uusi tehtävä")}" maxlength="65535" required>
      <button type="submit" disabled>${t("Add task", "Lisää tehtävä")}</button>
      <details class="task-group-picker">
        <summary>Main</summary>
        <div class="task-group-options" role="group" aria-label="${t("Task groups", "Tehtäväryhmät")}"></div>
      </details>
    </form>
    <p class="muted task-status" role="status"></p>
    <button type="button" class="table-action" data-task-retry hidden>${t("Retry", "Yritä uudelleen")}</button>
    <ul class="task-list" id="task-list"></ul>
    <button type="button" class="table-action" data-task-import hidden>${t("Import tasks from this browser", "Tuo selaimen vanhat tehtävät")}</button>
  </section>`;
  const root = contentGrid.querySelector("[data-task-workspace]");
  const form = root.querySelector("#task-form");
  const add = form.querySelector('button[type="submit"]');
  const picker = form.querySelector(".task-group-picker");
  const summary = picker.querySelector("summary");
  const choices = picker.querySelector(".task-group-options");
  const status = root.querySelector(".task-status");
  const retry = root.querySelector("[data-task-retry]");
  const list = root.querySelector("#task-list");
  const importButton = root.querySelector("[data-task-import]");
  let groups = [];
  let selectedGroup = null;
  let taskRequest = 0;
  let groupRequest = 0;
  let tasksLoading = false;
  let saving = false;
  const pendingCompletions = new Map();
  importButton.hidden = !legacyTasks.length || localStorage.getItem(importKey) === "1";

  function drawPicker() {
    summary.textContent = selectedGroup?.display_name || "Main";
    summary.setAttribute("aria-label", `${t("Task group", "Tehtäväryhmä")}: ${summary.textContent}`);
    choices.innerHTML = groups.map(group => `<button type="button" data-task-group="${group.id}" aria-pressed="${group.id === selectedGroup?.id}">${escapeHtml(group.display_name)}</button>`).join("");
  }

  function updateButtons() {
    add.disabled = !selectedGroup || tasksLoading || saving;
    importButton.disabled = !groups.length || saving;
  }

  async function loadTasks() {
    if (!hasSession()) return;
    const request = ++taskRequest;
    const groupId = selectedGroup.id;
    tasksLoading = true;
    updateButtons();
    retry.hidden = true;
    list.replaceChildren();
    status.textContent = t("Loading…", "Ladataan…");
    try {
      const tasks = await api(`/api/tasks?group_id=${groupId}`);
      if (request !== taskRequest || !hasSession()) return;
      const visibleTasks = tasks.filter(task => !task.done || completedInWindow.has(task.id) || pendingCompletions.has(task.id));
      list.innerHTML = visibleTasks.map(task => {
        const done = pendingCompletions.get(task.id) ?? task.done;
        return `<li><label><input type="checkbox" data-task="${task.id}" ${done ? "checked" : ""} ${pendingCompletions.has(task.id) ? "disabled" : ""}><span class="${done ? "task-done" : ""}">${escapeHtml(task.text)}</span></label>
          <small>${displayTimeElement(task.legacy_created ?? task.created_at)}</small></li>`;
      }).join("");
      status.textContent = visibleTasks.length ? "" : t("No open tasks in this group.", "Tässä ryhmässä ei ole avoimia tehtäviä.");
    } catch {
      if (request !== taskRequest) return;
      status.textContent = t("Could not load tasks.", "Tehtäviä ei voitu ladata.");
      retry.hidden = false;
    } finally {
      if (request === taskRequest) {
        tasksLoading = false;
        updateButtons();
      }
    }
  }

  async function selectGroup(group) {
    selectedGroup = group;
    state.taskGroupId = group.id;
    picker.open = false;
    drawPicker();
    await loadTasks();
  }

  async function loadGroups() {
    if (!hasSession()) return;
    const request = ++groupRequest;
    retry.hidden = true;
    if (!selectedGroup) status.textContent = t("Loading…", "Ladataan…");
    try {
      const result = await api(taskGroupsPath);
      if (request !== groupRequest || !hasSession()) return;
      groups = result;
      await selectGroup(groups.find(group => group.id === state.taskGroupId) || groups.find(group => group.is_default));
    } catch {
      if (request !== groupRequest) return;
      status.textContent = t("Could not load task groups.", "Tehtäväryhmiä ei voitu ladata.");
      retry.hidden = false;
    }
  }

  summary.onclick = event => {
    if (!groups.length || saving) event.preventDefault();
  };
  picker.onfocusout = event => {
    if (event.relatedTarget && !picker.contains(event.relatedTarget)) picker.open = false;
  };
  picker.onkeydown = event => {
    if (event.key === "Escape" && picker.open) {
      picker.open = false;
      summary.focus();
    }
  };
  choices.onclick = event => {
    const button = event.target.closest("[data-task-group]");
    if (button && !saving) {
      selectGroup(groups.find(group => group.id === Number(button.dataset.taskGroup)));
      summary.focus();
    }
  };
  retry.onclick = loadGroups;
  root.addEventListener("taskgroupschanged", loadGroups);

  form.onsubmit = async event => {
    event.preventDefault();
    const text = form.elements.task.value.trim();
    if (!text || add.disabled || !hasSession()) return;
    const groupId = selectedGroup.id;
    saving = true;
    picker.open = false;
    updateButtons();
    try {
      await api("/api/tasks", { method: "POST", body: JSON.stringify({ text, group_id: groupId }) });
      form.elements.task.value = "";
      await loadTasks();
      if (contentGrid.contains(root)) form.elements.task.focus();
    } catch {
      if (contentGrid.contains(root)) showNotice(t("Could not add task.", "Tehtävää ei voitu lisätä."), "error");
    } finally {
      saving = false;
      updateButtons();
    }
  };
  list.onchange = async event => {
    const checkbox = event.target.closest("[data-task]");
    if (!checkbox || !hasSession()) return;
    const taskId = Number(checkbox.dataset.task);
    const done = checkbox.checked;
    let savedDone = !done;
    pendingCompletions.set(taskId, done);
    checkbox.disabled = true;
    try {
      const task = await api(`/api/tasks/${taskId}`, { method: "PATCH", body: JSON.stringify({ done }), keepalive: true });
      savedDone = task.done;
      if (savedDone) completedInWindow.add(taskId);
      else completedInWindow.delete(taskId);
    } catch {
      if (contentGrid.contains(root)) showNotice(t("Could not update task.", "Tehtävää ei voitu päivittää."), "error");
    } finally {
      pendingCompletions.delete(taskId);
      const current = list.querySelector(`[data-task="${taskId}"]`);
      if (current) {
        current.checked = savedDone;
        current.nextElementSibling.classList.toggle("task-done", savedDone);
        current.disabled = false;
      }
    }
  };
  importButton.onclick = async () => {
    if (!hasSession() || saving || !groups.length) return;
    if (!window.confirm(t("Import this browser’s old tasks into your default group?", "Tuodaanko tämän selaimen vanhat tehtävät oletusryhmääsi?"))) return;
    saving = true;
    picker.open = false;
    updateButtons();
    try {
      for (let offset = 0; offset < legacyTasks.length; offset += 50) {
        if (!hasSession()) return;
        await api("/api/tasks/import-legacy", { method: "POST", body: JSON.stringify({ items: legacyTasks.slice(offset, offset + 50) }) });
      }
      if (!hasSession()) return;
      localStorage.setItem(importKey, "1");
      importButton.hidden = true;
      await selectGroup(groups.find(group => group.is_default));
    } catch {
      if (contentGrid.contains(root)) showNotice(t("Could not import tasks from this browser.", "Selaimen tehtäviä ei voitu tuoda."), "error");
    } finally {
      saving = false;
      updateButtons();
    }
  };
  loadGroups();
}

const loggerReferencePattern = /^[0-9]{4}(-[0-9]{1,18})?$/;

function bindLoggerReference(input, suggest) {
  const description = input.nextElementSibling;
  const list = input.parentElement.nextElementSibling;
  let timer;
  let revision = 0;
  let selected = -1;
  function close() {
    list.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    selected = -1;
  }
  function update(open = true) {
    clearTimeout(timer);
    close();
    list.replaceChildren();
    const current = ++revision;
    const code = input.value.trim();
    description.textContent = description.title = "";
    input.style.width = "";
    input.setCustomValidity(!code || loggerReferencePattern.test(code) ? "" :
      settingsText("Enter a category or reference, e.g. 2000 or 2000-1.", "Anna luokka tai tunnus, esim. 2000 tai 2000-1."));
    if (!/^([0-9]{1,4}|[0-9]{4}-[0-9]{0,18})$/.test(code)) return;
    timer = setTimeout(async () => {
      const results = await suggest(code);
      if (current !== revision) return;
      if (input.validity.valid) {
        const match = results?.find(row => row.ref === code);
        input.style.width = (input.value.length + 0.2) + "ch";
        description.title = match?.title || (results ? settingsText("No description", "Ei kuvausta")
          : settingsText("Lookup unavailable", "Haku ei onnistu"));
        description.textContent = ": " + description.title;
      }
      if (!open || !results?.length || document.activeElement !== input) return;
      for (const { ref, title } of results) {
        const option = document.createElement("li");
        option.id = list.id + "-" + ref;
        option.setAttribute("role", "option");
        option.textContent = ref + ": " + title;
        option.addEventListener("mousedown", event => event.preventDefault());
        option.addEventListener("click", () => {
          input.value = ref;
          input.focus();
          update(false);
        });
        list.append(option);
      }
      list.hidden = false;
      input.setAttribute("aria-expanded", "true");
    }, 200);
  }
  input.addEventListener("input", () => update());
  input.addEventListener("focus", () => update());
  input.addEventListener("blur", () => {
    close();
    if (input.value !== input.value.trim()) {
      input.value = input.value.trim();
      update(false);
    }
  });
  input.addEventListener("keydown", event => {
    if (list.hidden) return;
    if (event.key === "Escape") return close();
    if (event.key === "Enter" && selected >= 0) {
      event.preventDefault();
      list.children[selected].click();
    }
    if (!["ArrowDown", "ArrowUp"].includes(event.key)) return;
    event.preventDefault();
    const count = list.children.length;
    selected = event.key === "ArrowDown" ? (selected + 1) % count : (selected <= 0 ? count - 1 : selected - 1);
    Array.from(list.children).forEach((option, i) => option.setAttribute("aria-selected", String(i === selected)));
    const option = list.children[selected];
    input.setAttribute("aria-activedescendant", option.id);
    option.scrollIntoView({ block: "nearest" });
  });
  return update;
}

function postJournalEvent(data) {
  return api("/api/journal", { method: "POST", body: JSON.stringify(data) });
}

function loggerEventRow(item, fields) {
  const cells = Object.keys(fields).map(key => {
    const code = item[key] || "";
    const title = item.titles?.[code];
    return `<td>${escapeHtml(title ? code + ": " + title : code)}</td>`;
  });
  return `<tr><td>${displayTimeElement(item.entry_at)}</td>${cells.join("")}<td>${escapeHtml(item.body)}</td></tr>`;
}

function renderLoggerEvents(fields) {
  const t = settingsText;
  const headings = [t("Date and time", "Päivä ja aika"), ...Object.values(fields), t("Event", "Tapahtuma")];
  const empty = t("No events yet.", "Ei vielä tapahtumia.");
  contentGrid.innerHTML = `<section class="panel logger-events">
    <div class="logger-events-heading">
      <h2>${t("All events", "Kaikki tapahtumat")}</h2>
      <button type="button" id="logger-new">${t("Back to Logger", "Takaisin kirjaukseen")}</button>
      <button type="button" id="logger-refresh">${t("Refresh", "Päivitä")}</button>
    </div>
    <div id="logger-history">${filterGrid(headings, [], t("Loading…", "Ladataan…"))}</div>
    <button id="logger-more" type="button" hidden>${t("Load older events", "Lataa vanhempia tapahtumia")}</button>
  </section>`;
  const history = contentGrid.querySelector("#logger-history");
  const body = history.querySelector("tbody");
  const more = contentGrid.querySelector("#logger-more");
  const applyFilters = wireColumnFilters(history);
  contentGrid.querySelector("#logger-new").onclick = () => switchView("logger", "main");
  let revision = 0;
  let lastId;
  async function load(before) {
    const current = ++revision;
    more.disabled = true;
    try {
      const rows = await api("/api/journal" + (before ? "?before=" + before : ""));
      if (current !== revision) return;
      if (!before) body.replaceChildren();
      if (rows.length) {
        body.insertAdjacentHTML("beforeend", rows.map(item => loggerEventRow(item, fields)).join(""));
      } else if (!before) {
        body.innerHTML = `<tr><td colspan="${headings.length}">${empty}</td></tr>`;
      }
      if (rows.length || !before) lastId = rows.at(-1)?.id;
      more.hidden = rows.length < 20;
      applyFilters();
    } catch {
      const error = t("Could not load events.", "Tapahtumien haku epäonnistui.");
      if (current !== revision) return;
      if (!lastId && !before) body.innerHTML = `<tr><td colspan="${headings.length}">${error}</td></tr>`;
      else showNotice(error, "error");
    } finally {
      if (current === revision) more.disabled = false;
    }
  }
  more.onclick = () => load(lastId);
  contentGrid.querySelector("#logger-refresh").onclick = () => load();
  load();
}

function renderLogger(kind = "main") {
  if (kind === "note") { showNotice("Note entry is not available in this version."); return; }
  if (kind === "task") {
    renderTaskList();
    return;
  }
  if (kind === "list") {
    contentGrid.innerHTML = `<section class="panel"><h2>List</h2><form id="list-form" class="inline-entry"><input name="line" placeholder="Add a line" required><button type="submit">Add line</button></form><table class="data-table"><thead><tr><th>Added</th><th>Entry</th></tr></thead><tbody id="list-rows"></tbody></table></section>`;
    const rows = JSON.parse(localStorage.getItem("1ntdb-lists") || "[]");
    const draw = () => { document.querySelector("#list-rows").innerHTML = rows.map((row) => `<tr><td>${displayTimeElement(row.created)}</td><td>${escapeHtml(row.text)}</td></tr>`).join("") || `<tr><td colspan="2">No list entries yet.</td></tr>`; };
    draw();
    document.querySelector("#list-form").addEventListener("submit", (event) => { event.preventDefault(); rows.unshift({ text: new FormData(event.currentTarget).get("line").trim(), created: new Date().toISOString() }); localStorage.setItem("1ntdb-lists", JSON.stringify(rows)); draw(); event.currentTarget.reset(); });
    return;
  }
  const t = settingsText;
  const fields = { context_ref: t("Context", "Yhteys"), target_ref: t("Target", "Kohde"), detail_ref: t("Detail", "Tarkenne") };
  // Retire only the device-local event stream, including old quick captures.
  try { localStorage.removeItem("1ntdb-logger"); } catch { /* Storage may be disabled. */ }
  if (kind === "events") return renderLoggerEvents(fields);
  contentGrid.innerHTML = `<section class="panel"><h2>${t("New event", "Uusi tapahtuma")}</h2>
    <form id="logger-form" class="journal-box">
      ${Object.entries(fields).map(([name, label]) => `<div class="logger-field">
        <label for="logger-${name}">${label}</label>
        <label class="logger-reference" for="logger-${name}"><input id="logger-${name}" name="${name}" placeholder="2000 / 2000-1"
          role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="options-${name}"
          autocomplete="off" spellcheck="false" aria-describedby="title-${name}"><span id="title-${name}" aria-live="polite"></span></label>
        <ul class="logger-options" role="listbox" aria-label="${label}" id="options-${name}" hidden></ul>
      </div>`).join("")}
      <label>${t("Event (optional)", "Tapahtuma (valinnainen)")}<textarea name="body" maxlength="10000"></textarea></label>
      <p class="logger-datetime">${trackedTime(Date.now())}</p>
      <div class="logger-actions">
        <button type="button" id="logger-all">${t("All events", "Kaikki tapahtumat")}</button>
        <button type="submit">${t("Save event", "Tallenna tapahtuma")}</button>
      </div>
    </form>
  </section>`;
  const form = contentGrid.querySelector("#logger-form");
  const allEvents = form.querySelector("#logger-all");
  const tab = state.openWorkspaces.find(item => item.id === state.activeWorkspaceId);
  allEvents.onclick = () => {
    // Mobile replaces the active workspace instead of keeping the form in a tab.
    if (browserDisplay.isMobile() && tab) tab.loggerDraft = Object.fromEntries(new FormData(form));
    switchView("logger", "events");
  };
  const pending = new Map();
  function suggest(code) {
    if (!pending.has(code)) {
      pending.set(code, api("/api/journal/suggestions?q=" + encodeURIComponent(code))
        .catch(() => null).finally(() => pending.delete(code)));
    }
    return pending.get(code);
  }
  const inputs = Array.from(form.querySelectorAll("input"));
  const resetReferences = inputs.map(input => bindLoggerReference(input, suggest));
  if (tab?.loggerDraft) {
    for (const [name, value] of Object.entries(tab.loggerDraft)) form.elements[name].value = value;
    delete tab.loggerDraft;
    resetReferences.forEach(update => update(false));
  }
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const button = form.querySelector('[type="submit"]');
    if (button.disabled) return;
    const data = { body: form.elements.body.value.trim() };
    for (const input of inputs) data[input.name] = input.value.trim() || null;
    if (!Object.values(data).some(Boolean)) {
      showNotice(t("Enter a reference or event.", "Anna tunnus tai tapahtuma."));
      return;
    }
    allEvents.disabled = button.disabled = true;
    const controls = [...inputs, form.elements.body];
    controls.forEach(control => control.readOnly = true);
    try {
      await postJournalEvent(data);
      form.reset();
      resetReferences.forEach(reset => reset());
      inputs[0].focus();
      showNotice(t("Event saved.", "Tapahtuma tallennettu."), "success");
    } catch {
      showNotice(t("Save failed. Your entry is still in the form.", "Tallennus epäonnistui. Kirjaus on edelleen lomakkeella."), "error");
    } finally {
      allEvents.disabled = button.disabled = false;
      controls.forEach(control => control.readOnly = false);
    }
  });
}

function render() {
  stopPortalMap();
  const activeTab = state.openWorkspaces.find(tab => tab.id === state.activeWorkspaceId);
  if (activeTab) {
    activeTab.view = state.view;
    activeTab.mode = workspaceModeFor(state.view);
    activeTab.label = activeTab.view === "menu" ? `${activeTab.mode} menu` : workspaceLabel(activeTab.view, activeTab.mode);
    activeTab.snapshot = Object.fromEntries(workspaceSnapshotKeys.map(key => [key, state[key]]));
  }
  renderChrome();
  if (!activeTab) {
    viewCode.textContent = "";
    viewTitle.textContent = "";
    notice.hidden = true;
    contentGrid.replaceChildren();
    renderSplitPane();
    return;
  }
  if (state.view === "finance" && state.financeMode !== "new-order" &&
      !activeTab.content?.querySelector("[data-order-edit], [data-expense-editor]")) activeTab.content = null;
  if (state.view === "timtra" || state.view === "files" || (state.view === "menu" && state.menuGroup === "Projects" &&
      !activeTab.content?.querySelector("[data-project-editor]"))) activeTab.content = null;
  if (state.view === "settings" && ["addons", "system"].includes(state.settingsMode)) activeTab.content = null;
  if (state.view === "plugins") {
    viewCode.textContent = state.pluginId.toUpperCase();
    viewTitle.textContent = workspaceLabel("plugins", state.pluginId);
  }
  if (activeTab.content) {
    contentGrid.replaceChildren(activeTab.content);
    activeTab.content = null;
    if (state.view === "logger" && state.loggerMode === "events") contentGrid.querySelector("#logger-refresh")?.click();
  } else if (state.view === "menu") renderAreaMenu(state.menuGroup);
  else if (state.view === "plugins") renderPluginWorkspace(state.pluginId);
  else if (state.view === "data") renderData();
  else if (["products", "prvex"].includes(state.view)) renderProducts();
  else if (state.view === "fleet") renderFleet();
  else if (state.view === "settings") renderSettings();
  else if (state.view === "registry") {
    renderRegistry(state.registryMode, activeTab.openRegistryId);
    delete activeTab.openRegistryId;
  }
  else if (state.view === "notebook") renderNotebook(state.notebookMode);
  else if (state.view === "map") renderPortalMap();
  else if (state.view === "search") renderSearch();
  else if (state.view === "logger") renderLogger(state.loggerMode || "main");
  else if (state.view === "timtra") renderTimtra();
  else if (state.view === "finance") renderFinance();
  else if (state.view === "files") renderBank(false);
  else if (state.view === "calendar") renderCalendar();
  else renderDashboard();
  activeTab.view = state.view;
  activeTab.mode = workspaceModeFor(state.view);
  activeTab.label = activeTab.view === "menu" ? `${activeTab.mode} menu` : workspaceLabel(activeTab.view, activeTab.mode);
  activeTab.snapshot = Object.fromEntries(workspaceSnapshotKeys.map(key => [key, state[key]]));
  enhanceTableFilters();
  renderSplitPane();
}

function workspaceLabel(view, mode) {
  if (view === "logger" && mode === "events") return settingsText("All events", "Kaikki tapahtumat");
  if (view === "finance") return financeTabLabel(mode);
  const active = state.openWorkspaces.find(tab => tab.id === state.activeWorkspaceId);
  if (view === "products" && ["catalog", "inventory"].includes(mode) && active?.favoriteId && !active.stockId) {
    const favorite = favoritesFor(mode === "inventory" ? 1110 : 1101).find(row => row.id === active.favoriteId);
    if (favorite) return favorite.name;
  }
  if (active?.stockId && active.view === view && mode === "inventory") {
    return state.stock.find(item => item.id === active.stockId)?.product_name || "Product";
  }
  if (view === "settings") {
    const section = settingsSections.find(([id]) => id === mode);
    return section ? settingsText(section[1], section[2]) : directoryLabel("Settings");
  }
  if (view === "registry") return registryTitle(mode);
  if (view === "plugins") return mode.toUpperCase();
  if (view === "notebook") return settingsText("Notebook", "Muistikirjat");
  if (["products", "prvex"].includes(view) && mode === "stock-new") return settingsText("Add to inventory", "Lisää varastoon");
  if (view === "products" && mode === "price-history") return settingsText("Full price history", "Koko hintahistoria");
  if (view === "fleet" && mode === "manage") return settingsText("Manage", "Hallinta");
  if (view === "fleet" && mode === "odometer-log") return settingsText("All odometer updates", "Kaikki mittarilukemat");
  if (view === "fleet" && mode === "home") return settingsText("Fleet menu", "FLEET-valikko");
  if (view === "fleet" && mode === "fuel-prices") return settingsText("Fuel prices", "Polttoainehinnat");
  if (view === "fleet" && mode === "odometer") return settingsText("Update odometer", "Päivitä kilometrit");
  if (view === "fleet" && mode === "vin-new") return settingsText("Add VIN record", "Lisää VIN-tietue");
  const selected = state.vehicles.find(vehicle => vehicle.id === state.selectedVehicleId);
  const labels = { dashboard: "Home", fleet: mode === "fuel" ? "Add refueling" : mode === "fuel-log" ? "Refuelings" : mode === "database" ? "Vehicles" : mode === "vehicle-detail" ? (selected?.registration_number || "Vehicle details") : mode === "vin" ? "VIN database" : mode === "new" ? "Vehicle form" : "Fleet", products: mode === "catalog" ? settingsText("Catalog", "Katalogi") : mode === "inventory" ? settingsText("Inventory", "Varasto") : "PDB", prvex: mode === "catalog" ? settingsText("Product catalog", "Tuotekatalogi") : mode === "inventory" ? settingsText("Product inventory", "Varasto") : "Prvex", logger: mode === "task" ? "Tasks" : "Logger", timtra: "Timtra", finance: "Finance", search: "Search", settings: "Settings", data: "Data" };
  return labels[view] || views[view]?.title || view;
}

function renderProjectsMenu() {
  const t = settingsText;
  const planned = [
    t("Active project", "Aktiivinen projekti"),
    t("Recent projects", "Viimeisimmät projektit"),
  ];
  viewTitle.textContent = directoryLabel("Projects");
  quickActions.innerHTML = "";
  contentGrid.innerHTML = `<div class="settings-groups" lang="${t("en", "fi")}">
    <section class="settings-group settings-group-1">
      <h3>${t("Project management", "Projektinhallinta")}</h3>
      <div class="settings-tiles">
        <button type="button" class="settings-tile" data-open-project>${t("Open project", "Avaa projekti")}</button>
        <button type="button" class="settings-tile" data-all-projects>${t("All projects", "Kaikki projektit")}</button>
        <button type="button" class="settings-tile" data-new-project>${t("New project", "Uusi projekti")}</button>
        ${planned.map(label => `<button type="button" class="settings-tile settings-planned" disabled>
          <span>${label}</span><small>${t("Planned", "Suunnitteilla")}</small></button>`).join("")}
        <button type="button" class="settings-tile" data-open-timtra>Timtra</button>
      </div>
    </section>
  </div>`;
  contentGrid.querySelector("[data-new-project]").onclick = () => projectEditor();
  contentGrid.querySelector("[data-all-projects]").onclick = () => allProjects();
  contentGrid.querySelector("[data-open-project]").onclick = () => openProjectPicker();
  contentGrid.querySelector("[data-open-timtra]").onclick = () => switchView("timtra");
  renderPluginTiles(false, contentGrid.firstElementChild);
}

function renderAreaMenu(groupName) {
  if (groupName === "Projects") return renderProjectsMenu();
  const items = directoryGroups.find(([group]) => group === groupName)?.[1] || [];
  viewCode.textContent = groupName.toUpperCase();
  viewTitle.textContent = `${groupName} menu`;
  quickActions.innerHTML = "";
  contentGrid.innerHTML = `<section class="area-menu-grid">${items.map(([label, target, mode]) => `<button type="button" class="area-menu-tile${mode === "planned" || !target ? " planned" : ""}" data-menu-target="${escapeHtml(target || "")}" data-menu-mode="${escapeHtml(mode === "planned" ? "" : mode || "")}" data-menu-label="${escapeHtml(label)}"><span>${escapeHtml(target === "calendar" ? views.calendar.title : label)}</span>${mode === "planned" || !target ? "<small>Coming later</small>" : "<small>Open</small>"}</button>`).join("")}</section>`;
  contentGrid.querySelectorAll("[data-menu-target]").forEach(button => button.addEventListener("click", () => {
    if (button.classList.contains("planned")) { showNotice(`${button.dataset.menuLabel} is planned for a later release.`); return; }
    switchView(button.dataset.menuTarget, button.dataset.menuMode || undefined);
  }));
}

function renderSplitPane() {
  const panel = document.querySelector("#split-pane");
  const target = state.openWorkspaces.find(tab => tab.id === state.secondaryWorkspaceId && tab.id !== state.activeWorkspaceId);
  const container = document.querySelector("#split-pane-content");
  if (!state.splitView || !target) {
    container.innerHTML = `<div class="split-empty">${state.splitView ? "Open another workspace from the application menu to use split view." : ""}</div>`;
    return;
  }
  container.innerHTML = "";
  const preview = document.createElement("div");
  preview.className = "split-readonly-preview";
  preview.inert = true;
  const sourceNodes = target.content ? [...target.content.childNodes] : [];
  sourceNodes.forEach(node => preview.append(node.cloneNode(true)));
  if (!sourceNodes.length) preview.innerHTML = `<div class="split-empty">${escapeHtml(target.label)} is ready. Select Focus to work in this pane.</div>`;
  const caption = document.createElement("p");
  caption.className = "split-readonly-label";
  caption.textContent = "Read only preview · use Focus to edit this workspace";
  container.append(caption, preview);
}

navTabs.forEach((tab) => tab.addEventListener("click", () => selectMainView(tab.dataset.view)));

document.querySelector("#global-search-form").addEventListener("submit", (event) => {
  event.preventDefault();
  state.lookupQuery = barcodeQuery(String(new FormData(event.currentTarget).get("query") || "").trim());
  if (state.view === "prvex") {
    event.currentTarget.classList.remove("search-open");
    const exact = state.products.find(product => productCodes(product).includes(state.lookupQuery) || String(product.public_id || "") === state.lookupQuery);
    const query = state.lookupQuery;
    const scanFormat = event.currentTarget.dataset.scanFormat;
    delete event.currentTarget.dataset.scanFormat;
    state.productsMode = "overview";
    state.productEditorOpen = false;
    state.productsSettings = false;
    state.selectedPrvexProductId = exact?.id || null;
    state.scannedProduct = null;
    state.prvexQuery = query;
    render();
    if (!exact && query) api("/api/products/lookup", { method: "POST", body: JSON.stringify({ query }) }).then(result => {
      if (state.view !== "prvex" || state.productsMode !== "overview" || state.prvexQuery !== query || state.selectedPrvexProductId) return;
      if (result.found) state.selectedPrvexProductId = result.product.id;
      else if (scanFormat || scannedIdentifierType(query) !== "other") state.scannedProduct = {identifier: query, type: scannedIdentifierType(query, scanFormat)};
      render();
    }).catch(error => showNotice(error.message, "error"));
    return;
  }
  runPortalSearch(state.lookupQuery);
});
document.querySelector("#global-search-form button").addEventListener("click", event => {
  const form = document.querySelector("#global-search-form");
  if (document.body.classList.contains("prvex-mode") && window.matchMedia("(max-width: 520px)").matches && !form.classList.contains("search-open")) {
    event.preventDefault();
    form.classList.add("search-open");
    document.querySelector("#global-search-input").focus();
  }
});
document.querySelector("#prvex-scanner").addEventListener("click", () => {
  openScanner("prvex", (value, format) => {
    const form = document.querySelector("#global-search-form");
    document.querySelector("#global-search-input").value = value;
    form.dataset.scanFormat = format || "unknown";
    form.requestSubmit();
  });
});
document.querySelector("#prvex-settings").addEventListener("click", () => {
  state.productsSettings = false;
  state.productsMode = "settings";
  switchView("prvex", "settings", { addTab: false });
});
document.querySelector("#prvex-home").addEventListener("click", () => {
  if (state.view !== "prvex") return;
  state.prvexQuery = "";
  document.querySelector("#global-search-input").value = "";
  state.selectedPrvexProductId = null;
  state.productsSettings = false;
  state.productEditorOpen = false;
  switchView("prvex", "overview", { addTab: false });
});
const quickCaptureDialog = document.querySelector("#quick-capture-dialog");
document.querySelector("#header-capture").addEventListener("click", () => quickCaptureDialog.showModal());
document.querySelector("#quick-capture-close").addEventListener("click", () => quickCaptureDialog.close());
document.querySelector("#quick-capture-cancel").addEventListener("click", () => quickCaptureDialog.close());
document.querySelector("#quick-capture-form").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const input = form.elements.event;
  const button = form.querySelector('[type="submit"]');
  if (!input.value.trim() || button.disabled) return;
  button.disabled = input.readOnly = true;
  try {
    await postJournalEvent({ body: input.value.trim() });
    form.reset();
    quickCaptureDialog.close();
    contentGrid.querySelector("#logger-refresh")?.click();
    showNotice(settingsText("Event saved.", "Tapahtuma tallennettu."), "success");
  } catch {
    input.setCustomValidity(settingsText("Save failed. Try again.", "Tallennus epäonnistui. Yritä uudelleen."));
    input.readOnly = false;
    input.reportValidity();
    input.setCustomValidity("");
  } finally {
    button.disabled = input.readOnly = false;
  }
});

const sessionButton = document.querySelector("#session-button");
function applyProfile(profile) {
  state.profile = profile;
  state.username = profile.username;
  updateSessionButton();
}

function updateSessionButton() {
  const t = settingsText;
  const displayName = state.profile?.display_name || state.username;
  const since = state.authenticatedAt ? trackedTime(state.authenticatedAt) : t("this session", "tämä istunto");
  document.querySelector("#session-button-label").textContent = state.username ? t("Log out", "Kirjaudu ulos") : "Log in";
  loginStatus.textContent = state.username ? `${t("Logged in as", "Kirjautunut nimellä")} ${displayName} · ${since}` : "Not logged in";
}
sessionButton.addEventListener("click", () => {
  if (!releaseNotebooks(state.openWorkspaces)) return;
  document.querySelector("#split-pane-content").replaceChildren();
  state.notebookMode = "books";
  closeMobileMenu();
  closeDirectory();
  localStorage.removeItem("1ntdb-access-token"); sessionStorage.removeItem("1ntdb-access-token");
  stopPortalMap();
  state.accessToken = "";
  state.savedViews = [];
  for (const tab of state.openWorkspaces) {
    if (tab.view !== "products") continue;
    tab.content = null;
    delete tab.catalogFilters;
    delete tab.favoriteId;
    tab.label = "PDB";
  }
  document.querySelectorAll("dialog.favorite-dialog").forEach(dialog => dialog.close());
  state.username = "";
  state.profile = null;
  state.taskGroupId = null;
  state.lookupQuery = "";
  document.querySelector("#global-search-input").value = "";
  document.querySelectorAll("dialog.bank-dialog, dialog.timtra-picker, dialog.scan-dialog").forEach(d => d.close());
  const accountView = (view, mode) => ["products", "map", "settings", "registry", "notebook", "search", "files", "finance", "timtra"].includes(view)
    || (view === "menu" && mode === "Projects") || view === "logger";
  state.openWorkspaces.filter(tab => accountView(tab.view, tab.mode)).forEach(tab => {
    if (tab.view === "notebook") tab.mode = "books";
    tab.content = null;
    delete tab.completedInTaskWindow;
    delete tab.loggerDraft;
  });
  if (accountView(state.view, workspaceModeFor(state.view))) contentGrid.replaceChildren();
  state.authenticatedAt = null;
  document.body.classList.remove("prvex-mode");
  document.querySelector("#login-screen").hidden = false;
  document.querySelector(".app-shell").hidden = true;
  updateSessionButton();
});
document.querySelector("#directory-toggle").addEventListener("click", () => directory.classList.contains("open") ? closeDirectory() : openDirectory());
document.querySelector("#directory-close").addEventListener("click", closeDirectory);
document.querySelector("#directory-backdrop").addEventListener("click", closeDirectory);
directoryFilter.addEventListener("input", renderDirectory);
mobileMenuToggle.addEventListener("click", () => setMobileMenuOpen(!document.querySelector(".workspace").classList.contains("mobile-menu-open")));
mobileMenuBackdrop.addEventListener("click", closeMobileMenu);
document.addEventListener("keydown", (event) => { if (event.key === "Escape") { closeMobileMenu(); closeDirectory(); } });
document.querySelector("#login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const username = String(form.get("username") || "").trim();
  const password = String(form.get("password") || "");
  const errorBox=document.querySelector("#login-error"); errorBox.hidden=true;
  try {
  const result = await api("/api/login", {method:"POST", body:JSON.stringify({username,password})});
  state.accessToken = result.access_token;
  state.authenticatedAt = new Date().toISOString();
  applyProfile(await api("/api/auth/me"));
  const remember = document.querySelector(".remember-row input").checked;
  localStorage.removeItem("1ntdb-access-token"); sessionStorage.removeItem("1ntdb-access-token");
  (remember ? localStorage : sessionStorage).setItem("1ntdb-access-token", state.accessToken);
  document.querySelector("#login-screen").hidden = true;
  document.querySelector(".app-shell").hidden = false;
  updateSessionButton();
  await loadAll();
  } catch(error) { errorBox.textContent=error.message || "Login failed."; errorBox.hidden=false; }
});
document.querySelector("#login-screen").hidden = false;
document.querySelector(".app-shell").hidden = true;
updateSessionButton();

document.querySelector("#current-date").textContent = homeDateLabel();
const path = window.location.pathname.replace(/^\//, "");
if (path === "notebook" && browserDisplay.isMobile()) {
  window.location.replace("/ositium");
}
const standaloneOsitium = path === "ositium" || path.startsWith("ositium/");
if (standaloneOsitium) {
  document.title = "1NT · Ositium";
  document.body.classList.add("ositium-mode");
  document.querySelector("#ositium").hidden = false;
}
const registryPath = path.match(/^settings\/(finance-accounts|payment-cards|project-groups|project-classes|addresses|contacts|countries|postal-codes|registry-types|stock-locations|main-classifications|product-categories|product-subcategories|task-groups|note-books|fleet-(?:types|brands|models|body-types|energy-sources))$/)?.[1];
state.standaloneTimtra = path === "timtra";
const menuRoutes = { workspace: "Workspace", projects: "Projects", "finance-menu": "Finance", "search-menu": "Search" };
const initialPath = path === "settings-menu" ? "settings" : path === "fleet-menu" ? "fleet" : path === "pdb" ? "products" : ["portal", "index", "", "app", "inv", "prd"].includes(path) ? "dashboard" : path;
if (menuRoutes[initialPath]) { state.view = "menu"; state.menuGroup = menuRoutes[initialPath]; }
if (views[initialPath]) { state.view = initialPath; state.activeSection = viewSections[initialPath] || "home"; }
if (registryPath) { state.view = "registry"; state.registryMode = registryPath; state.activeSection = "settings"; }

async function resumeSession(){
  if(!state.accessToken)return;
  try { const user=await api("/api/auth/me"); state.authenticatedAt = new Date().toISOString(); applyProfile(user); document.querySelector("#login-screen").hidden=true;document.querySelector(".app-shell").hidden=false;await loadAll(); }
  catch { state.accessToken="";localStorage.removeItem("1ntdb-access-token");sessionStorage.removeItem("1ntdb-access-token"); }
}
resumeSession();

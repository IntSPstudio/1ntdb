const state = {
  view: "dashboard",
  activeSection: "home",
  products: [],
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
  preferences: { theme: "light", timtra_logged_in: 0 },
  productsSettings: false,
  scannedProduct: null,
  productEditorOpen: false,
  selectedProductId: null,
  selectedPdbRecordId: null,
  selectedVehicleId: null,
  fleetMode: "home",
  productsMode: "overview",
  timtraLoggedIn: false,
  timtraLogsOpen: false,
  timtraEntries: JSON.parse(localStorage.getItem("1ntdb-timtra-log") || "[]"),
  timerStarted: localStorage.getItem("1ntdb-timer-started"),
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
  registryMode: "addresses",
  registryReturnMode: "",
  notebookMode: "books",
  taskGroupId: null,
};

const views = {
  dashboard: {
    code: "HOME",
    title: "Home",
    menu: ["Link", "Time tracking", "Calendar"],
    actions: [],
  },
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
  notebook: { code: "DOC", title: "Notebook", menu: [], actions: [] },
  search: { code: "SRCH", title: "Search", menu: ["Main", "Scan"], actions: [] },
  logger: { code: "LOG", title: "Logger", menu: ["Main", "Task", "List", "Note"], actions: [] },
  timtra: { code: "TMS", title: "Time tracking", menu: ["Log in", "Start", "Event", "Log out", "Stop", "Ready", "Shift", "State"], actions: [] },
  finance: { code: "FICO", title: "Finance", menu: [], actions: [] },
};

const notebookBooksPath = "/api/docart/books";
const registryTypesPath = "/api/settings/registry-types";
const taskGroupsPath = "/api/tasks/groups";
const viewSections = { dashboard: "home", data: "data", products: "pdb", prvex: "pocket", fleet: "fleet", timtra: "home", logger: "work", notebook: "work", search: "search", settings: "settings", registry: "settings", finance: "finance" };
const contextItems = {
  home: [["Home", "dashboard"], ["Timtra", "timtra"]],
  work: [["Logger", "logger"], ["Tasks", "logger", "task"], ["Notebook", "notebook", "books"], ["Projects", null, "planned"], ["Calendar", null, "planned"]],
  data: [],
  pdb: [["PDB menu", "products", "overview"], ["Inventory", "products", "inventory"]],
  fleet: [["Fleet menu", "fleet", "home"], ["Database", "fleet", "database"], ["VIN", "fleet", "vin"], ["Refuelings", "fleet", "fuel-log"], ["Fuel prices", "fleet", "fuel-prices"]],
  finance: [["Transactions", null, "planned"], ["Receipt bank", null, "planned"], ["Budgets", null, "planned"], ["Orders", null, "planned"]],
  search: [["Lookup", "search"], ["Advanced search", null, "planned"], ["Scan", null, "planned"]],
  settings: [],
};

function settingsText(english, finnish) {
  return state.profile?.language === "fi" ? finnish : english;
}

function directoryLabel(group) {
  const finnish = { Main: "Etusivu", Fleet: "Ajoneuvot", Workspace: "Työtila", Projects: "Projektit", Finance: "Talous", Search: "Haku", Settings: "Asetukset" };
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
    addresses: settingsText("Addresses", "Osoitteet"),
    contacts: settingsText("Contacts", "Kontaktit"),
    "registry-types": settingsText("Types", "Tyypit"),
    "stock-locations": settingsText("Stock locations", "Varastopaikat"),
    "product-categories": settingsText("Product classifications", "Tuoteluokittelut"),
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
  ["Projects", [["Add-ons", null, "planned"], ["Projects", null, "planned"]]],
  ["Finance", contextItems.finance],
  ["Search", contextItems.search],
  ["Settings", contextItems.settings],
];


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
    headers,
    ...options,
  });
  if (!response.ok) {
    const body = await response.text();
    let message = body || `Request failed: ${response.status}`;
    try { message = JSON.parse(body).detail || message; } catch {}
    throw Object.assign(new Error(message), { status: response.status });
  }
  if (response.status === 204) return null;
  return response.json();
}

async function loadAll() {
  if (state.standaloneTimtra) {
    state.preferences = await api("/api/auth/preferences");
    state.timtraLoggedIn = Boolean(state.preferences.timtra_logged_in);
    applyInterfacePreferences();
    render();
    return;
  }
  const [products, vehicles, settings, vins, stock, prices, locations, units, preferences, fuelRecords, categories, stockLocations, fleetLookups] = await Promise.all([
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
    api("/api/settings/product-categories"),
    api("/api/stock/locations"),
    api("/api/fleet/lookups"),
  ]);
  state.products = products;
  state.productCategories = categories;
  state.stockLocations = stockLocations;
  refreshStockLocationChoices();
  state.fleetLookups = fleetLookups;
  state.vehicles = vehicles;
  state.settings = settings;
  state.vins = vins;
  state.stock = stock; state.prices = prices;
  state.locations = locations;
  state.units = units;
  state.fuelRecords = fuelRecords;
  state.preferences = preferences;
  applyInterfacePreferences();
  state.timtraLoggedIn = Boolean(preferences.timtra_logged_in);
  if (backendPill) backendPill.textContent = settings.db_backend;
  render();
}

function applyInterfacePreferences() {
  document.documentElement.dataset.theme = state.preferences.theme || "light";
  document.documentElement.style.setProperty("--app-scale", (state.preferences.ui_scale || 100) / 100);
}

const workspaceSnapshotKeys = ["scannedProduct", "productsMode", "fleetMode", "loggerMode", "productsSettings", "productEditorOpen", "editingVehicleId", "editingProductId", "editingVin", "selectedProductId", "selectedPdbRecordId", "selectedVehicleId", "prvexQuery", "selectedPrvexProductId", "registryReturnMode"];

function rememberActiveWorkspace() {
  const tab = state.openWorkspaces.find(item => item.id === state.activeWorkspaceId);
  if (!tab) return;
  tab.view = state.view;
  tab.mode = workspaceModeFor(state.view);
  tab.snapshot = Object.fromEntries(workspaceSnapshotKeys.map(key => [key, state[key]]));
  if (contentGrid.childNodes.length) {
    tab.content = document.createDocumentFragment();
    while (contentGrid.firstChild) tab.content.append(contentGrid.firstChild);
  }
}

function restoreWorkspace(tab) {
  state.view = tab.view;
  state.activeSection = viewSections[tab.view] || "home";
  if (tab.snapshot) Object.assign(state, tab.snapshot);
  if (tab.mode) {
    if (tab.view === "registry") state.registryMode = tab.mode;
    if (tab.view === "notebook") state.notebookMode = tab.mode;
    if (tab.view === "menu") state.menuGroup = tab.mode;
    if (tab.view === "fleet") state.fleetMode = tab.mode;
    if (["products", "prvex"].includes(tab.view)) state.productsMode = tab.mode;
    if (tab.view === "logger") state.loggerMode = tab.mode;
  }
}

function workspaceModeFor(view) {
  if (view === "menu") return state.menuGroup;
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

function switchView(view, mode, options = {}) {
  const reuseWorkspace = options.addTab === false || window.matchMedia("(max-width: 720px)").matches;
  if (reuseWorkspace) {
    const active = state.openWorkspaces.find(tab => tab.id === state.activeWorkspaceId);
    if (active) {
      active.content = null;
      if (view !== "logger" || mode !== "task") delete active.completedInTaskWindow;
    }
  } else rememberActiveWorkspace();
  if (["products", "prvex"].includes(view) && !["products", "prvex"].includes(state.view)) { state.productsMode = "overview"; state.selectedPdbRecordId = null; state.productsSettings = false; state.productEditorOpen = false; }
  if (view === "fleet" && state.view !== "fleet") { state.fleetMode = "home"; state.editingVehicleId = null; }
  if (["products", "prvex"].includes(view) && mode === "new") { state.editingProductId = null; state.productEditorOpen = true; state.productsSettings = false; }
  if (view === "menu") state.menuGroup = mode || "";
  if (view === "registry") {
    state.registryMode = mode;
    state.registryReturnMode = options.registryReturnMode || "";
  }
  if (view === "notebook") state.notebookMode = mode || "books";
  if (["products", "prvex"].includes(view) && ["overview", "inventory", "catalog", "stock-new", "weight-update", "prices", "settings"].includes(mode)) { state.productsMode = mode; state.selectedPdbRecordId = null; state.productsSettings = false; state.productEditorOpen = false; }
  if (view === "fleet" && ["home", "database", "vehicle-detail", "vin", "vin-new", "new", "fuel", "fuel-log", "fuel-prices", "odometer"].includes(mode)) {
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
    const existing = state.openWorkspaces.find(tab => tab.view === view && (tab.mode || "") === workspaceMode);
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
  render();
}

function renderChrome() {
  const view = views[state.view] || views.dashboard;
  document.querySelector(".directory-heading strong").textContent = settingsText("Application menu", "Sovellusvalikko");
  document.querySelector("#directory-toggle").ariaLabel = settingsText("Open application menu", "Avaa sovellusvalikko");
  document.querySelector("#directory-toggle").title = settingsText("Application menu", "Sovellusvalikko");
  document.querySelector("#directory-close").ariaLabel = settingsText("Close menu", "Sulje valikko");
  document.querySelector('label[for="directory-filter"]').textContent = settingsText("Filter menu", "Suodata valikkoa");
  directoryFilter.placeholder = settingsText("Filter menu…", "Suodata valikkoa…");
  directory.ariaLabel = settingsText("Application menu", "Sovellusvalikko");
  viewCode.textContent = state.view === "menu" ? state.menuGroup.toUpperCase() : view.code;
  viewTitle.textContent = state.view === "menu" ? `${state.menuGroup} menu` : state.view === "prvex" ? ({ overview: "Prvex", catalog: "Product catalog", inventory: "Inventory & balances", "stock-new": "Add inventory item" }[state.productsMode] || "Prvex") : state.view === "settings" ? directoryLabel("Settings") : view.title;
  if (state.view === "registry") viewTitle.textContent = registryTitle(state.registryMode);
  if (state.view === "notebook") viewTitle.textContent = workspaceLabel("notebook");
  if (state.view === "fleet" && ["home", "fuel-prices"].includes(state.fleetMode)) viewTitle.textContent = workspaceLabel("fleet", state.fleetMode);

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
  const fullFleetView = state.view === "fleet" && ["database", "vehicle-detail", "vin", "fuel-log", "fuel-prices"].includes(state.fleetMode);
  const pdbDetailOpen = state.view === "products" && ["inventory", "catalog"].includes(state.productsMode) && state.selectedPdbRecordId !== null;
  const fullProductView = ["products", "prvex"].includes(state.view) && ["inventory", "catalog"].includes(state.productsMode) && !pdbDetailOpen && !state.productEditorOpen;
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
    : settingsText("Search by 1NT-ID or legacy ID…", "Hae 1NT-ID:llä tai vanhalla tunnuksella…");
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
    button.textContent = item === "Link" ? "1NT-Link" : item;
    button.addEventListener("click", () => {
      handleMenuAction(item);
      closeMobileMenu();
    });
    railMenu.appendChild(button);
  });

  navTabs.forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.section === state.activeSection);
  });

  directoryItems.innerHTML = directoryGroups.map(([group, items]) => `<section class="directory-group"><button type="button" class="directory-group-title" data-directory-group="${escapeHtml(group)}" data-search-text="${escapeHtml([group, ...items.map(item => item[0])].join(" "))}">${escapeHtml(directoryLabel(group))} <span>›</span></button></section>`).join("");
  const directoryQuery = directoryFilter.value.trim().toLocaleLowerCase();
  directoryItems.querySelectorAll(".directory-group").forEach(group => {
    const item = group.querySelector("[data-directory-group]");
    group.hidden = !(item.textContent.toLocaleLowerCase().includes(directoryQuery) || item.dataset.searchText.toLocaleLowerCase().includes(directoryQuery));
  });
  directoryItems.querySelectorAll("[data-directory-group]").forEach(button => button.addEventListener("click", () => {
    closeDirectory();
    const group = button.dataset.directoryGroup;
    if (group === "Settings") switchView("settings");
    else if (group === "Fleet") switchView("fleet", "home");
    else if (group === "PDB") switchView("products", "overview");
    else switchView("menu", group);
  }));
  const contextNav = document.querySelector("#context-nav");
  contextNav.innerHTML = (contextItems[state.activeSection] || []).map(([label, target, mode]) => {
    let active = target === state.view;
    if (target === "logger") active = active && (mode ? mode === state.loggerMode : state.loggerMode === "main");
    if (target === "fleet") active = active && (!mode || mode === state.fleetMode);
    if (target === "products") active = active && (mode === state.productsMode || (!mode && state.productsMode === "overview"));
    if (target === "finance") active = active && label === "FiCo overview";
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
    if (state.secondaryWorkspaceId === id) state.secondaryWorkspaceId = "";
    if (id === state.activeWorkspaceId) rememberActiveWorkspace();
    state.openWorkspaces = state.openWorkspaces.filter(tab => tab.id !== id);
    if (state.activeWorkspaceId === id) {
      const tab = state.openWorkspaces.at(-1);
      if (tab) { state.activeWorkspaceId = ""; activateWorkspace(tab.id); }
      else { state.activeWorkspaceId = ""; state.splitView = false; render(); }
      return;
    }
    renderChrome();
    renderSplitPane();
  }));
  workspaceTabs.querySelector("[data-close-all]").addEventListener("click", () => {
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
    const active = target === state.view && ((target === "fleet" && (!mode || mode === state.fleetMode)) || (target === "products" && mode === state.productsMode) || (target === "logger" && (mode ? mode === state.loggerMode : state.loggerMode === "main")) || target === "finance" || target === "notebook");
    return `<button type="button" class="${active ? "active" : ""}" ${target ? `data-mobile-view="${target}"` : ""} ${mode && mode !== "planned" ? `data-mobile-mode="${mode}"` : ""} ${mode === "planned" ? "data-mobile-planned" : ""}>${escapeHtml(label)}</button>`;
  }).join("");
  mobileContextMenu.querySelectorAll("[data-mobile-view]").forEach(button => button.addEventListener("click", () => { switchView(button.dataset.mobileView, button.dataset.mobileMode); closeMobileMenu(); }));
  mobileContextMenu.querySelectorAll("[data-mobile-planned]").forEach(button => button.addEventListener("click", () => showNotice(`${button.textContent} is planned for a later release.`)));
  const pageLabels = { dashboard: "Home", data: "Data", products: "PDB", fleet: "Fleet", settings: "Settings", registry: registryTitle(state.registryMode), notebook: workspaceLabel("notebook"), search: "Search", logger: state.loggerMode === "task" ? "Tasks" : "Logger", timtra: "Timtra", finance: "FiCo" };
  mobilePageTitle.textContent = state.view === "settings" ? directoryLabel("Settings") : pageLabels[state.view] || "Index";
  if (state.view === "registry") mobilePageTitle.textContent = registryTitle(state.registryMode);
  mobileIndexDate.textContent = state.view === "dashboard" ? homeDateLabel() : "";
}

function homeDateLabel(date = new Date()) {
  const thursday = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  thursday.setUTCDate(thursday.getUTCDate() + 4 - (thursday.getUTCDay() || 7));
  const jan1 = new Date(Date.UTC(thursday.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((thursday - jan1) / 86400000) + 1) / 7);
  return `${date.toLocaleDateString("fi-FI", { day: "2-digit", month: "2-digit", year: "numeric" })} (VK ${week})`;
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
    else showNotice("Calendar is planned for a later version.");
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
    if (item === "Start" || item === "Log in") startTimer("Work session");
    else if (item === "Stop" || item === "Log out") stopTimer();
    else showNotice(`${item} action selected.`);
  } else if (state.view === "logger") {
    if (item === "Main") { state.loggerMode = "main"; renderLogger("main"); }
    else if (item === "Task" || item === "List") { state.loggerMode = item.toLowerCase(); renderLogger(item.toLowerCase()); }
    else showNotice("Note entry is not available in this version.");
  } else if (state.view === "search") {
    if (item === "Scan") showNotice("Code scanning is planned for a later version.");
    else document.querySelector("#search-value")?.focus();
  }
}

function renderDashboard() {
  contentGrid.innerHTML = `
    <div class="home-dashboard">
      <section class="home-card home-summary">
        <p class="eyebrow">PERSONAL WORKSPACE</p>
        <h2>Home</h2>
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
  contentGrid.querySelector('[data-home-tasks]').addEventListener('click', () => switchView('logger', 'task'));
}
function startTimer(task) {
  if (!state.username) return;
  state.timerStarted = new Date().toISOString();
  localStorage.setItem("1ntdb-timer-started", state.timerStarted);
  localStorage.setItem("1ntdb-timer-task", task);
  render();
  showNotice(`Timer started: ${task}`, "success");
}

function stopTimer() {
  if (!state.timerStarted) {
    showNotice("No timer is running.");
    renderTimtra();
    return;
  }
  const started = new Date(state.timerStarted), ended = new Date();
  const task = localStorage.getItem("1ntdb-timer-task") || "Work session";
  const entries = JSON.parse(localStorage.getItem("1ntdb-time-entries") || "[]");
  entries.unshift({ task, started: started.toISOString(), ended: ended.toISOString(), seconds: Math.round((ended-started)/1000) });
  localStorage.setItem("1ntdb-time-entries", JSON.stringify(entries.slice(0, 100)));
  localStorage.removeItem("1ntdb-timer-started"); localStorage.removeItem("1ntdb-timer-task");
  state.timerStarted = null; render(); showNotice(`Saved ${task}: ${Math.round((ended-started)/60000)} min.`, "success");
}

function trackedTime(value, options) {
  const date = new Date(value);
  const timeZone = state.preferences.time_zone;
  try {
    return date.toLocaleString("fi-FI", { ...options, timeZone: timeZone === "local" ? undefined : timeZone });
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return date.toLocaleString("fi-FI", options);
  }
}

function dateTimeFormat(timeZone) {
  const options = { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" };
  try {
    return new Intl.DateTimeFormat("en-GB", { ...options, timeZone: timeZone === "local" ? undefined : timeZone });
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return new Intl.DateTimeFormat("en-GB", options);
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

function fuelRecordTime(value, formatter) {
  if (!value) return "";
  const stored = String(value);
  const displayed = stored.endsWith("Z") ? wallTime(Date.parse(stored), formatter) : stored;
  return displayed.replace("T", " ").slice(0, 16);
}

function renderTimtra() {
  const entries = JSON.parse(localStorage.getItem("1ntdb-time-entries") || "[]");
  contentGrid.innerHTML = `<section class="panel timtra-panel"><div class="timtra-grid">
    ${["Log in", "Start", "Event", "Log out", "Stop", "Ready", "Shift", "State", "Log"].map((label) => {
      const isCurrent = (label === "Log in" && state.timtraLoggedIn) || (label === "Log out" && !state.timtraLoggedIn);
      return `<button type="button" class="${isCurrent ? "timtra-current" : ""}" data-timtra="${escapeHtml(label)}"${label === "Log" ? ` aria-controls="timtra-log-panel" aria-expanded="${state.timtraLogsOpen}"` : ""}>${escapeHtml(label)}</button>`;
    }).join("")}
  </div><div class="timtra-meta"><p class="timtra-clock" id="timtra-clock">${timtraClockText()}</p>
  ${state.standaloneTimtra ? "" : `<a class="standalone-open-link" href="/timtra" target="_blank" rel="noopener">${settingsText("Open Timtra in a separate tab ↗", "Avaa Timtra uuteen välilehteen ↗")}</a>`}</div>
  <section id="timtra-log-panel" class="timtra-log-panel" ${state.timtraLogsOpen ? "" : "hidden"}><h3>Time log</h3><table class="data-table"><thead><tr><th>Task</th><th>Started</th><th>Duration</th></tr></thead><tbody>${entries.map((entry) => `<tr><td>${escapeHtml(entry.task)}</td><td>${escapeHtml(trackedTime(entry.started))}</td><td>${Math.round(entry.seconds/60)} min</td></tr>`).join("") || `<tr><td colspan="3">No time entries yet.</td></tr>`}</tbody></table>
  <h3>Log</h3><table class="data-table"><thead><tr><th>Time</th><th>Button</th><th>Text</th></tr></thead><tbody>${state.timtraEntries.map((entry) => `<tr><td>${escapeHtml(entry.recorded_at ? trackedTime(entry.recorded_at) : entry.time)}</td><td>${escapeHtml(entry.action)}</td><td>${escapeHtml(entry.text)}</td></tr>`).join("") || `<tr><td colspan="3">No events yet.</td></tr>`}</tbody></table></section></section>`;
  contentGrid.querySelectorAll("[data-timtra]").forEach((button) => button.addEventListener("click", async () => {
    const action = button.dataset.timtra;
    if (action === "Log") {
      state.timtraLogsOpen = !state.timtraLogsOpen;
      contentGrid.querySelector("#timtra-log-panel").hidden = !state.timtraLogsOpen;
      button.setAttribute("aria-expanded", String(state.timtraLogsOpen));
      return;
    }
    if (action === "Log in" || action === "Log out") {
      if (!window.confirm(`${action} of the time tracking session?`)) return;
      state.timtraLoggedIn = action === "Log in";
      try { state.preferences=await api("/api/auth/preferences",{method:"PUT",body:JSON.stringify({timtra_logged_in:state.timtraLoggedIn})}); }
      catch(error){showNotice(error.message,"error");return;}
      recordTimtra(action, action === "Log in" ? "Session started" : "Session ended");
      renderTimtra();
      return;
    }
    const text = window.prompt(`${action}: enter a short note`);
    if (text === null || !text.trim()) return;
    recordTimtra(action, text.trim());
    if (action === "Start") startTimer(text.trim());
    else if (action === "Stop") stopTimer();
    else renderTimtra();
  }));
}

function timtraClockText() {
  const current = trackedTime(Date.now(), { dateStyle: "short", timeStyle: "short" });
  return `${current}${state.timerStarted ? ` · Running ${escapeHtml(localStorage.getItem("1ntdb-timer-task") || "Work session")}` : ""}`;
}

function recordTimtra(action, text) {
  state.timtraEntries.unshift({ recorded_at: new Date().toISOString(), action, text });
  state.timtraEntries = state.timtraEntries.slice(0, 300);
  localStorage.setItem("1ntdb-timtra-log", JSON.stringify(state.timtraEntries));
}

function barcodeQuery(value) {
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

function wireProductSearch(form, selectedId) {
  const search = form.querySelector("[type=search]");
  const choices = form.querySelector("[data-product-choices]");
  const id = form.elements.product_id || form.elements.product_ref;
  function select(product) {
    id.value = id.name === "product_ref" ? product.public_id : product.id;
    search.value = product.name + " · " + product.public_id;
    search.setCustomValidity("");
    choices.replaceChildren();
  }
  const current = state.products.find(product => product.id === selectedId);
  if (current) select(current);
  search.oninput = () => {
    id.value = "";
    search.setCustomValidity(settingsText("Choose a matching product.", "Valitse tuote hakutuloksista."));
    const query = barcodeQuery(search.value.trim().toLocaleLowerCase());
    choices.replaceChildren();
    if (!query) return;
    const matches = state.products.filter(product => [product.name, product.brand, product.identifier, product.public_id]
      .some(value => String(value || "").toLocaleLowerCase().includes(query)));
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

function productForm(product = {}) {
  return `
    <form class="editor-form" id="product-form">
      <input type="hidden" name="id" value="${escapeHtml(product.id || "")}">
      <label>Name<input required name="name" value="${escapeHtml(product.name)}"></label>
      <label>Brand<input name="brand" value="${escapeHtml(product.brand)}"></label>
      <label>Category<input name="category" list="product-category-suggestions" value="${escapeHtml(product.category)}"></label>
      <datalist id="product-category-suggestions">${state.productCategories.map(category => `<option value="${escapeHtml(category.name)}">`).join("")}</datalist>
      <label>Identifier<input name="identifier" value="${escapeHtml(visibleIdentifier(product))}" placeholder="6410380060282"></label>
      <label>Identifier type<input name="identifier_type" value="${escapeHtml(product.identifier_type || "ean13")}"></label>
      <label>Quantity<input name="qty_value" type="number" step="0.001" value="${escapeHtml(product.qty_value)}"></label>
      <label>Unit<input name="unit_symbol" list="unit-suggestions" value="${escapeHtml(product.unit_symbol)}" placeholder="Choose or enter a unit"></label>
      <datalist id="unit-suggestions">${unitOptionsMarkup()}</datalist>
      <label>${settingsText("Budget 1NT-ID", "Budjetin 1NT-ID")}<input name="default_budget_ref" value="${escapeHtml(product.default_budget_ref)}"></label>
      <label>Made in<input name="made_in" value="${escapeHtml(product.made_in)}"></label>
      <label class="span-2">Info<textarea name="info">${escapeHtml(product.info)}</textarea></label>
      <label class="span-2">Note<textarea name="note">${escapeHtml(product.note)}</textarea></label>
      <div class="form-actions span-2">
        <button type="submit">${product.id ? "Save product" : "Add product"}</button>
        <button type="button" id="product-cancel">Cancel</button>
      </div>
    </form>
  `;
}

function unitOptionsMarkup() {
  return state.units.map(unit => `<option value="${escapeHtml(unit.symbol || unit.name)}">${escapeHtml(unit.name)}</option>`).join("");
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

function renderPdbMenu() {
  const t = settingsText;
  const tables = [
    ["inventory", t("Inventory", "Oma varasto")],
    ["storage", registryTitle("stock-locations")],
    ["catalog", t("Catalog", "Katalogi")],
  ];
  return `<div class="settings-groups" lang="${t("en", "fi")}">
    <section class="settings-group settings-group-1">
      <h3>${t("Actions", "Toiminnot")}</h3>
      <p class="muted">${t("Actions are still in development.", "Toiminnot ovat vielä kehitteillä.")}</p>
    </section>
    <section class="settings-group settings-group-2">
      <h3>${t("Tables", "Taulukot")}</h3>
      <div class="settings-tiles">${tables.map(([mode, label]) => `
        <button type="button" class="settings-tile" data-products-launch="${mode}"><span>${label}</span><span class="settings-tile-arrow" aria-hidden="true">›</span></button>`).join("")}</div>
    </section>
  </div>`;
}

function renderPdbCatalog() {
  const t = settingsText;
  return `<section class="panel fleet-list-view">
    <div class="fleet-list-heading">
      <div><button type="button" class="table-action" data-products-launch="overview">${t("Back to PDB", "Takaisin PDB:hen")}</button><h2>${t("Product catalog", "Tuotekatalogi")}</h2></div>
      <div class="form-actions">
        <button type="button" class="table-action" id="pdb-add-product">${t("＋ Add product", "＋ Lisää tuote")}</button>
        <button type="button" class="table-action" data-products-launch="categories">${registryTitle("product-categories")}</button>
        <button type="button" class="table-action" data-products-launch="prices">${t("Price history", "Hintahistoria")}</button>
      </div>
    </div>
    <div class="fleet-table-scroll">${productDenseTable()}</div>
  </section>`;
}

function renderProducts() {
  const editing = state.products.find((item) => item.id === state.editingProductId);
  const visiblePrices = state.selectedProductId ? state.prices.filter(price => price.product_id === state.selectedProductId) : state.prices;
  const pdbList = state.productsMode === "inventory" ? state.stock : state.products;
  const pdbRecord = state.view === "products" && ["inventory", "catalog"].includes(state.productsMode)
    ? pdbList.find(item => item.id === state.selectedPdbRecordId)
    : null;
  const productAreaLabel = state.view === "prvex" ? "PRVEX" : "PDB";
  contentGrid.innerHTML = state.productsSettings && state.productEditorOpen ? state.view === "prvex" ? `<section class="panel prvex-list-panel"><div class="prvex-list-heading"><button type="button" class="prvex-back" id="prvex-edit-back">← Back to catalog</button><span class="prvex-tag">${editing?.public_id ? `1NT-ID ${escapeHtml(editing.public_id)}` : "NEW"}</span></div><h2>${editing ? escapeHtml(editing.name) : "New product"}</h2>${productForm(editing)}</section>` : `<section class="panel"><h3>${editing ? escapeHtml(editing.name) : "New product"}</h3>${productForm(editing)}</section>`
    : pdbRecord ? renderPdbRecord(pdbRecord)
    : state.productsMode === "overview" ? state.view === "prvex" ? renderPrvexOverview() : renderPdbMenu()
    : state.productsMode === "inventory" ? state.view === "prvex" ? renderPrvexInventory() : `<section class="panel fleet-list-view"><div class="fleet-list-heading"><div><p class="eyebrow">${productAreaLabel} / INVENTORY</p><h2>My inventory</h2></div><button type="button" class="table-action" id="pdb-add-inventory">＋ Add item</button></div><div class="fleet-table-scroll"><table class="dense-data-table"><thead><tr><th>Product</th><th>${settingsText("Product 1NT-ID", "Tuotteen 1NT-ID")}</th><th>Quantity</th><th>Weight</th><th>Location</th><th>Details</th></tr></thead><tbody>${state.stock.map(s=>`<tr><td data-label="Product">${escapeHtml(s.product_name)}</td><td data-label="${settingsText("Product 1NT-ID", "Tuotteen 1NT-ID")}">${escapeHtml(s.product_ref)}</td><td data-label="Quantity">${escapeHtml(s.current_quantity)} ${escapeHtml(s.quantity_unit)}</td><td data-label="Weight">${escapeHtml(s.measured_weight)} ${escapeHtml(s.weight_unit)}</td><td data-label="Location">${escapeHtml(stockItemLocation(s))}</td><td data-label="Details"><button type="button" class="table-action" data-open-pdb-record="${s.id}">Open</button></td></tr>`).join("")||"<tr><td colspan=6>Inventory is empty.</td></tr>"}</tbody></table></div></section>`
    : state.productsMode === "catalog" ? state.view === "prvex" ? renderPrvexCatalog() : renderPdbCatalog()
    : state.productsMode === "stock-new" ? `<section class="panel"><h2>Add to inventory</h2><form id="stock-form" class="editor-form">${productSearchControl("product_ref")}${stockLocationControl()}<label>Quantity<input name="quantity" type="number" step="0.001"></label><label>Unit<input name="quantity_unit" list="unit-suggestions" placeholder="Optional"></label><datalist id="unit-suggestions">${unitOptionsMarkup()}</datalist><label>Measured weight<input name="measured_weight" type="number" step="0.001"></label><label>Weight unit<input name="weight_unit" list="weight-unit-suggestions" placeholder="Optional"></label><datalist id="weight-unit-suggestions">${unitOptionsMarkup()}</datalist><label class="span-2">Note<textarea name="note"></textarea></label><div class="form-actions span-2"><button>Add to inventory</button><button type="button" class="cancel-product-flow">Cancel</button></div></form></section>`
    : state.productsMode === "weight-update" ? renderPrvexWeightUpdate()
    : state.productsMode === "prices" ? `<section class="panel"><h2>Price history${state.selectedProductId ? ` · ${escapeHtml(state.products.find(p=>p.id===state.selectedProductId)?.name || "Selected product")}` : ""}</h2><form id="price-form" class="editor-form">${productSearchControl("product_id")}<label>Price<input name="price" type="number" step="0.01" required></label><label>Currency<input name="currency" value="EUR"></label><label>Company / store<select name="location_ref"><option value="">No location</option>${state.locations.map(location=>`<option value="${location.id}">${escapeHtml(location.name)}${location.city ? ` · ${escapeHtml(location.city)}` : ""}</option>`).join("")}</select></label><label>Date<input name="price_date" type="date"></label><label class="span-2">Info<input name="info"></label><div class="form-actions span-2"><button>Save price</button><button type="button" class="cancel-product-flow">Back</button></div></form><table class="data-table"><thead><tr><th>Date</th><th>Product</th><th>Price</th><th>Location</th><th>Info</th></tr></thead><tbody>${visiblePrices.map(p=>`<tr><td>${escapeHtml(p.price_date)}</td><td>${escapeHtml(p.product_name)}</td><td>${escapeHtml(p.price)} ${escapeHtml(p.currency)}</td><td>${escapeHtml(state.locations.find(location=>String(location.id)===String(p.location_ref))?.name || p.location_ref)}</td><td>${escapeHtml(p.info)}</td></tr>`).join("")||"<tr><td colspan=5>No price records yet.</td></tr>"}</tbody></table></section>`
    : state.productsMode === "settings" && state.view === "prvex" ? renderPrvexSettings()
    : state.productsSettings ? `
    <section class="panel"><h2>Settings</h2><p>Shared product descriptions are managed here. Personal inventory is recorded separately.</p><h3>Product records</h3>${productTable()}</section>
  ` : `
    <section class="panel"><h2>Main · my inventory</h2>${stockTable()}</section>`;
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
    state.selectedStockId = Number(button.dataset.productStock);
    state.productsMode = "inventory";
    render();
  });
  contentGrid.querySelector("#item-update-weight")?.addEventListener("click", () => {
    state.productsMode = "weight-update";
    render();
  });
  contentGrid.querySelectorAll("[data-prvex-stock]").forEach(button => button.addEventListener("click", () => { state.selectedStockId = Number(button.dataset.prvexStock); render(); }));
  contentGrid.querySelectorAll("[data-prvex-action]").forEach(button => button.addEventListener("click", () => {
    const action = button.dataset.prvexAction;
    if (action === "scan") { document.querySelector("#prvex-scanner").click(); return; }
    if (action === "create-scanned") {
      state.editingProductId = null;
      state.productsSettings = true;
      state.productEditorOpen = true;
      render();
      const fields = contentGrid.querySelector("#product-form").elements;
      fields.identifier.value = state.scannedProduct.identifier;
      fields.identifier_type.value = state.scannedProduct.type;
      fields.name.focus();
      return;
    }
    if (action === "new-product") { state.productsMode = "catalog"; state.productEditorOpen = true; state.productsSettings = true; state.editingProductId = null; render(); return; }
    if (action === "prices") state.selectedProductId = null;
    switchView("prvex", action);
  }));
  document.querySelector("#prvex-back")?.addEventListener("click", () => { state.selectedPrvexProductId = null; render(); });
  document.querySelector("#prvex-inventory-back")?.addEventListener("click", () => { state.selectedStockId = null; render(); });
  document.querySelector("#prvex-product-price")?.addEventListener("click", () => { state.selectedProductId = state.selectedPrvexProductId; state.productsMode = "prices"; render(); });
  document.querySelector("#stock-status-form")?.addEventListener("submit", async event => {
    event.preventDefault();
    const status_id = Number(new FormData(event.currentTarget).get("status_id"));
    try { await api(`/api/stock/${state.selectedStockId}/status`, { method: "PUT", body: JSON.stringify({ status_id }) }); await loadAll(); showNotice("Inventory status updated.", "success"); }
    catch (error) { showNotice(error.message, "error"); }
  });
  document.querySelector("#prvex-edit-back")?.addEventListener("click", () => { state.productsSettings = false; state.productEditorOpen = false; state.editingProductId = null; state.selectedPrvexProductId = null; render(); });
  document.querySelector("#weight-update-form")?.addEventListener("submit", async event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try { await api(`/api/stock/${form.get("stock_item_id")}/weight`, { method: "POST", body: JSON.stringify({ measured_weight: Number(form.get("measured_weight")), weight_unit: form.get("weight_unit") || null, note: form.get("note") || null }) }); await loadAll(); showNotice("Weight entry saved.", "success"); }
    catch (error) { showNotice(error.message, "error"); }
  });
  document.querySelector("#stock-search")?.addEventListener("input", event => {
    const query = event.target.value.trim().toLocaleLowerCase();
    document.querySelectorAll("#weight-stock-select option").forEach(option => { option.hidden = Boolean(query && !option.textContent.toLocaleLowerCase().includes(query)); });
  });
  contentGrid.querySelectorAll("[data-open-pdb-record]").forEach(button => button.addEventListener("click", () => {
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
  wireProductRows();
  document.querySelector("#product-cancel")?.addEventListener("click",cancelProductWorkflow);
  document.querySelectorAll(".cancel-product-flow").forEach(button=>button.addEventListener("click",cancelProductWorkflow));
  contentGrid.querySelectorAll("[data-stock-location-select]").forEach(select => {
    if ([...select.options].some(option => option.value === select.dataset.selectedId)) select.value = select.dataset.selectedId;
  });
  document.querySelector("#stock-form")?.addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget);const payload=Object.fromEntries(f.entries());for(const k of ["quantity","measured_weight","stock_location_id"])payload[k]=payload[k]?Number(payload[k]):null;try{await api("/api/stock",{method:"POST",body:JSON.stringify(payload)});state.productsMode="inventory";await loadAll();showNotice("Inventory item added.","success");}catch(err){showNotice(err.message,"error");}});
  document.querySelector("#pdb-add-inventory")?.addEventListener("click",()=>{state.productsMode="stock-new";render();});
  document.querySelector("#pdb-add-product")?.addEventListener("click",()=>{state.productsMode="catalog";state.productEditorOpen=true;state.productsSettings=true;state.editingProductId=null;render();});
  const priceForm = contentGrid.querySelector("#price-form");
  if (priceForm) wireProductSearch(priceForm, state.selectedProductId);
  const stockForm = contentGrid.querySelector("#stock-form");
  if (stockForm) wireProductSearch(stockForm, state.view === "prvex" ? state.selectedPrvexProductId : null);
  priceForm?.addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget);const payload=Object.fromEntries(f.entries());if (!payload.product_id) return;state.selectedProductId=Number(payload.product_id);payload.product_id=state.selectedProductId;if (!payload.price_date) payload.price_date=null;payload.price=Number(payload.price);try{await api("/api/stock/prices",{method:"POST",body:JSON.stringify(payload)});await loadAll();state.productsMode="prices";showNotice("Price record saved.","success");}catch(err){showNotice(err.message,"error");}});
  document.querySelectorAll(".weight-form").forEach(form=>form.addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(form);const payload={measured_weight:Number(f.get("measured_weight")),weight_unit:f.get("weight_unit"),note:f.get("note")};try{await api(`/api/stock/${form.dataset.stockId}/weight`,{method:"POST",body:JSON.stringify(payload)});await loadAll();showNotice("Weight updated and added to history.","success");}catch(err){showNotice(err.message,"error");}}));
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
  return `<section class="panel prvex-list-panel"><span class="prvex-tag">INVENTORY FUNCTION</span><h2>Update weight</h2><form id="weight-update-form" class="editor-form"><label>Find stock item<input id="stock-search" type="search" placeholder="${settingsText("Search by product name or 1NT-ID", "Hae tuotteen nimellä tai 1NT-ID:llä")}"></label><label>Product or stock item<select id="weight-stock-select" name="stock_item_id" required>${state.stock.map(item=>{const product=state.products.find(row=>row.id===item.product_id);return `<option value="${item.id}" ${item.id === state.selectedStockId ? "selected" : ""}>${escapeHtml(item.product_name)} · ${escapeHtml(product?.public_id || `9001-${item.product_id}`)} · 2008-${item.id}</option>`;}).join("")}</select></label><label>Weight<input name="measured_weight" type="number" step="0.001" required></label><label>Unit<input name="weight_unit" list="weight-unit-options" placeholder="Select or enter a unit"></label><datalist id="weight-unit-options">${unitOptionsMarkup()}</datalist><label class="span-2">Note<input name="note" placeholder="Optional"></label><div class="form-actions span-2"><button>Save weight</button><button type="button" class="cancel-product-flow">Cancel</button></div></form></section>`;
}

const stockStatuses = [[0,"Inactive"],[1,"Active"],[2,"In use"],[3,"On hold"],[6,"Expired"],[12,"Refunded"],[13,"Sold"],[15,"Gifted"]];

function prvexAddressControl() {
  const addresses = new Map(state.stockLocations.filter(location => location.address_id)
    .map(location => [String(location.address_id), location.address_name || `Address ${location.address_id}`]));
  if (state.prvexAddress && !addresses.has(state.prvexAddress)) {
    addresses.set(state.prvexAddress, "Address unavailable");
  }
  const options = [...addresses].sort((a, b) => a[1].localeCompare(b[1]));
  return `<label>Stock location address<select id="prvex-address">
    <option value="">All addresses</option>
    ${options.map(([id, name]) => `<option value="${escapeHtml(id)}" ${id === state.prvexAddress ? "selected" : ""}>${escapeHtml(name)}</option>`).join("")}
  </select></label>`;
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

function renderPrvexInventory() {
  const locations = new Map(state.stockLocations.map(location => [location.id, location]));
  const items = state.stock.filter(item => !state.prvexAddress ||
    String(locations.get(item.stock_location_id)?.address_id) === state.prvexAddress);
  const selected = state.stock.find(item => item.id === state.selectedStockId);
  if (selected) return `<section class="panel prvex-list-panel"><div class="prvex-list-heading"><button type="button" class="prvex-back" id="prvex-inventory-back">← Back to inventory</button><span class="prvex-tag">1NT-ID 2008-${selected.id}</span></div><h2>${escapeHtml(selected.product_name)}</h2><dl class="prvex-facts"><dt>Quantity</dt><dd>${escapeHtml(selected.current_quantity)} ${escapeHtml(selected.quantity_unit || "")}</dd><dt>Measured weight</dt><dd>${escapeHtml(selected.measured_weight)} ${escapeHtml(selected.weight_unit || "")}</dd><dt>Location</dt><dd>${escapeHtml(stockItemLocation(selected) || "Not set")}</dd><dt>Condition</dt><dd>${escapeHtml(selected.condition_name || "Not set")}</dd><dt>Note</dt><dd>${escapeHtml(selected.note || "")}</dd><dt>Lifecycle status</dt><dd>${escapeHtml(stockStatuses.find(([id])=>id===Number(selected.status_id))?.[1] || "Unknown")}</dd></dl><form id="stock-status-form" class="prvex-status-form"><label>Change status<select name="status_id">${stockStatuses.map(([id,label])=>`<option value="${id}" ${Number(selected.status_id)===id?"selected":""}>${label}</option>`).join("")}</select></label><button class="table-action">Save status</button></form><button type="button" class="table-action" id="item-update-weight">${settingsText("Update weight", "Päivitä paino")}</button>${stockLocationForm(selected, "prvex-status-form")}</section>`;
  const byCategory = state.prvexGrouping === "category";
  const categories = new Map(state.products.map(product => [product.id, product.category]));
  const groupBy = item => {
    if (byCategory) {
      const category = categories.get(item.product_id) || "";
      return [category, category || "Uncategorized"];
    }
    const location = locations.get(item.stock_location_id);
    const label = location && !state.prvexAddress ? stockLocationLabel(location) :
      location?.name || item.stock_location || "No stock location";
    return [item.stock_location_id ?? item.stock_location ?? "", label];
  };
  const renderRow = item => {
    const locationLabel = byCategory ? (state.prvexAddress ?
      locations.get(item.stock_location_id)?.name : stockItemLocation(item)) || "No stock location" : "";
    const status = stockStatuses.find(([id]) => id === Number(item.status_id))?.[1] || "Unknown status";
    return `<button class="prvex-compact-row" type="button" data-prvex-stock="${item.id}"><span class="compact-main"><strong>${escapeHtml(item.product_name)}</strong><small>${escapeHtml(locationLabel)} · ${escapeHtml(stockStatuses.find(([id])=>id===Number(item.status_id))?.[1] || "Unknown status")}</small></span><span>${escapeHtml(item.current_quantity)} ${escapeHtml(item.quantity_unit || "")}</span><span class="compact-arrow">›</span></button>`;
  };
  return `<section class="panel prvex-list-panel">
    <div class="prvex-list-heading"><h2>My inventory</h2></div>
    <div class="prvex-list-controls">
      ${prvexAddressControl()}
      <label>Group by<select id="prvex-grouping">
        <option value="shelf">Stock location</option>
        <option value="category" ${byCategory ? "selected" : ""}>Product category</option>
      </select></label>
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
    const inventory = stock.map(item => `<button type="button" class="prvex-compact-row" data-product-stock="${item.id}"><strong>2008-${item.id}</strong><span>${escapeHtml(stockItemLocation(item))}</span><span>${escapeHtml(item.current_quantity)} ${escapeHtml(item.quantity_unit)}</span></button>`).join("");
    return `<section class="panel prvex-list-panel"><div class="prvex-list-heading"><button class="prvex-back" id="prvex-back">← Back</button><span class="prvex-tag">1NT-ID ${escapeHtml(selected.public_id)}</span></div><h2>${escapeHtml(selected.name)}</h2><dl class="prvex-facts"><dt>Brand</dt><dd>${escapeHtml(selected.brand)}</dd><dt>Category</dt><dd>${escapeHtml(selected.category)}</dd><dt>Identifier</dt><dd>${escapeHtml(visibleIdentifier(selected))}</dd><dt>Package</dt><dd>${escapeHtml(selected.qty_value)} ${escapeHtml(selected.unit_symbol)}</dd><dt>Made in</dt><dd>${escapeHtml(selected.made_in)}</dd><dt>Info</dt><dd>${escapeHtml(selected.info)}</dd><dt>Note</dt><dd>${escapeHtml(selected.note)}</dd></dl><div class="prvex-detail-actions"><button class="table-action" id="prvex-product-price" type="button">Price history</button><button type="button" class="table-action" data-prvex-action="stock-new">${settingsText("Add to inventory", "Lisää varastoon")}</button></div><h3>${settingsText("Inventory", "Varasto")} (${stock.length})</h3>${inventory || settingsText("No inventory items.", "Ei varastokappaleita.")}${prices.length ? `<h3>Recent prices</h3><div class="prvex-compact-list">${prices.map(price=>`<div class="prvex-compact-row"><span>${escapeHtml(state.locations.find(location=>String(location.id)===String(price.location_ref))?.name || price.location_ref || "No location")}</span><span>${escapeHtml(price.price)} ${escapeHtml(price.currency)}</span><span>${escapeHtml(price.price_date)}</span></div>`).join("")}</div>` : ""}</section>`;
  }
  const renderRow = product => `<button class="prvex-compact-row catalog-row" type="button" data-prvex-product="${product.id}"><span class="compact-main"><strong>${escapeHtml(product.name)}</strong><small>${escapeHtml(product.brand || "")} · ${escapeHtml(product.category || "")}</small></span><span>${escapeHtml(visibleIdentifier(product) || product.public_id)}</span><span class="compact-arrow">›</span></button>`;
  return `<section class="panel prvex-list-panel">
    <div class="prvex-list-heading"><h2>Product catalog</h2><span class="list-count">${state.products.length} products</span></div>
    ${prvexGroupedRows(state.products, product => [product.category || "", product.category || "Uncategorized"],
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
  const products = query && !state.scannedProduct ? state.products.filter(p => [p.name, p.brand, p.category, p.identifier, p.public_id].some(v => String(v || "").toLocaleLowerCase().includes(query))) : [];
  const selected = state.products.find(p => p.id === state.selectedPrvexProductId);
  if (selected) return renderPrvexCatalog();
  if (query) return `<section class="prvex-view"><div class="prvex-form-heading"><button class="prvex-back" id="prvex-back">← Home</button><div><span class="prvex-tag">SEARCH RESULTS</span><h2>${escapeHtml(state.prvexQuery)}</h2></div></div><div class="prvex-results">${products.map(p => `<button type="button" class="prvex-result" data-prvex-product="${p.id}"><span class="prvex-result-icon">${escapeHtml((p.name || "?").slice(0,1).toUpperCase())}</span><span><strong>${escapeHtml(p.name)}</strong><small>${escapeHtml(p.brand || p.category || "Product")} · ${escapeHtml(visibleIdentifier(p) || p.public_id)}</small></span><b>›</b></button>`).join("") || `<div class="prvex-empty">${settingsText("No matching product was found.", "Tuotetta ei löytynyt.")}${state.scannedProduct ? `<button type="button" class="table-action" data-prvex-action="create-scanned">${settingsText("Add to catalog", "Lisää katalogiin")}</button>` : ""}</div>`}</div></section>`;
  const tile = (title, subtitle, badge, color, action, icon) => `<button class="prvex-tile ${color}" type="button" data-prvex-action="${action}"><span class="prvex-tile-top"><span class="prvex-tile-icon">${icon}</span><small>${badge}</small></span><span><strong>${title}</strong><small class="prvex-tile-subtitle">${subtitle}</small></span></button>`;
  return `<section class="prvex-view prvex-shortcuts">
    <section class="prvex-action-section"><h2><i class="section-navy"></i>Inventory // My stock & lifecycle</h2><div class="prvex-tile-grid">${tile("Open inventory", "Location, quantity and status", "INV", "tile-navy", "inventory", "◫")}${tile("Update weight", "Select a stock item and record weight", "INV", "tile-blue", "weight-update", "⚖")}${tile("Add to inventory", "Record a new stock item", "INV", "tile-green", "stock-new", "+")}</div></section>
    <section class="prvex-action-section"><h2><i class="section-gray"></i>Category // Product catalog</h2><div class="prvex-tile-grid">${tile("Open catalog", "Open or edit a product", "CAT", "tile-gray", "catalog", "▣")}${tile("Create product", "Add a new catalog record", "CAT", "tile-gray", "new-product", "+")}${tile("Price history", "Store and compare prices", "CAT", "tile-navy", "prices", "€")}</div></section>
  </section>`;
}

function productDenseTable() {
  return `<table class="dense-data-table"><thead><tr><th>1NT-ID</th><th>Name</th><th>Brand</th><th>Category</th><th>Identifier</th><th>Quantity</th><th>Details</th></tr></thead><tbody>${state.products.map(p=>`<tr><td data-label="1NT-ID">${escapeHtml(p.public_id)}</td><td data-label="Product">${escapeHtml(p.name)}</td><td data-label="Brand">${escapeHtml(p.brand)}</td><td data-label="Category">${escapeHtml(p.category)}</td><td data-label="Identifier">${escapeHtml(visibleIdentifier(p))}</td><td data-label="Quantity">${escapeHtml(p.qty_value)} ${escapeHtml(p.unit_symbol)}</td><td data-label="Details"><button type="button" class="table-action" data-open-pdb-record="${p.id}">Open</button></td></tr>`).join("")||"<tr><td colspan=7>Catalog is empty.</td></tr>"}</tbody></table>`;
}

function renderPdbRecord(record) {
  const inventory = state.productsMode === "inventory";
  const name = inventory ? record.product_name : record.name;
  const fields = inventory ? [
    ["Product 1NT-ID", record.product_ref],
    ["Quantity", [record.current_quantity, record.quantity_unit].filter(value => value != null).join(" ")],
    ["Weight", [record.measured_weight, record.weight_unit].filter(value => value != null).join(" ")],
    ["Location", stockItemLocation(record)],
  ] : [
    ["1NT-ID", record.public_id], ["Brand", record.brand], ["Category", record.category],
    ["Identifier", visibleIdentifier(record)], ["Identifier type", record.identifier_type],
    ["Package", [record.qty_value, record.unit_symbol].filter(value => value != null).join(" ")],
    ["Made in", record.made_in], ["Budget 1NT-ID", record.default_budget_ref],
    ["Extra data", record.extra_data ? JSON.stringify(record.extra_data) : null],
  ];
  fields.push(["Info", record.info], ["Note", record.note]);
  const facts = fields.map(([label, value]) => `<dt>${label}</dt><dd>${escapeHtml(value || "-")}</dd>`).join("");
  return `<section class="panel prvex-list-panel">
    <button type="button" class="table-action" id="pdb-record-back">${inventory ? "Back to inventory" : "Back to catalog"}</button>
    <h2 id="pdb-record-heading" tabindex="-1">${escapeHtml(name)}</h2>
    <dl class="prvex-facts">${facts}</dl>
    ${inventory ? `<details><summary>Update weight</summary><form class="weight-form" data-stock-id="${record.id}"><label>Update weight<input name="measured_weight" type="number" step="0.001" required></label><label>Unit<input name="weight_unit" value="${escapeHtml(record.weight_unit || "g")}"></label><label>Note<input name="note"></label><button>Save weight</button></form></details>
      <details><summary>Change location</summary>${stockLocationForm(record)}</details>`
      : `<div class="form-actions"><button type="button" class="table-action" data-edit-product="${record.id}">Edit</button>
        <button type="button" class="table-action danger-action" data-delete-product="${record.id}">Delete</button></div>`}
  </section>`;
}

function cancelProductWorkflow(){state.productsMode=state.view==="prvex"?(state.selectedStockId?"inventory":state.selectedPrvexProductId?"catalog":"overview"):["catalog","prices"].includes(state.productsMode)?"catalog":"overview";state.productEditorOpen=false;state.editingProductId=null;state.productsSettings=false;render();}

function productTable() {
  return `<table class="data-table responsive-data-table"><thead><tr><th>1NT-ID</th><th>Name</th><th>Brand</th><th>Category</th><th>Identifier</th><th></th></tr></thead><tbody>
    ${state.products.map((product) => `<tr>
      <td data-label="1NT-ID">${escapeHtml(product.public_id)}</td><td data-label="Name">${escapeHtml(product.name)}</td><td data-label="Brand">${escapeHtml(product.brand)}</td><td data-label="Category">${escapeHtml(product.category)}</td><td data-label="Identifier">${escapeHtml(visibleIdentifier(product))}</td>
      <td data-label="Details"><details class="row-details"><summary>Open</summary><div><p><b>Quantity:</b> ${escapeHtml(product.qty_value)} ${escapeHtml(product.unit_symbol)}</p><p><b>Identifier type:</b> ${escapeHtml(product.identifier_type)}</p><p><b>Made in:</b> ${escapeHtml(product.made_in)}</p><p><b>${settingsText("Budget 1NT-ID", "Budjetin 1NT-ID")}</b> ${escapeHtml(product.default_budget_ref)}</p><p><b>Info:</b> ${escapeHtml(product.info)}</p><p><b>Note:</b> ${escapeHtml(product.note)}</p><p><b>Extra data:</b> ${escapeHtml(product.extra_data ? JSON.stringify(product.extra_data) : "")}</p><button class="table-action" data-edit-product="${product.id}">Edit</button> <button class="table-action danger-action" data-delete-product="${product.id}">Delete</button></div></details></td>
    </tr>`).join("") || `<tr><td colspan="6">No products yet.</td></tr>`}
  </tbody></table>`;
}

function stockTable() {
  return `<table class="data-table"><thead><tr><th>Product</th><th>Quantity</th><th>Weight</th><th>Location</th><th>Details</th></tr></thead><tbody>${state.stock.map(s=>`<tr><td>${escapeHtml(s.product_name)}</td><td>${escapeHtml(s.current_quantity)} ${escapeHtml(s.quantity_unit)}</td><td>${escapeHtml(s.measured_weight)} ${escapeHtml(s.weight_unit)}</td><td>${escapeHtml(stockItemLocation(s))}</td><td><details><summary>Open</summary><div><p>${escapeHtml(s.info)}</p><p>${escapeHtml(s.note)}</p><form class="weight-form" data-stock-id="${s.id}"><label>Update weight<input name="measured_weight" type="number" step="0.001" required></label><label>Unit<input name="weight_unit" value="${escapeHtml(s.weight_unit || "g")}"></label><label>Note<input name="note"></label><button>Save weight</button></form>${stockLocationForm(s)}</div></details></td></tr>`).join("")||"<tr><td colspan=5>Inventory is empty.</td></tr>"}</tbody></table>`;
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
  document.querySelector("#product-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const id = Number(form.get("id"));
    const payload = Object.fromEntries(form.entries());
    delete payload.id;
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
      await loadAll(); showNotice("Product saved.", "success");
    } catch (error) { showNotice(`Product could not be saved: ${error.message}`, "error"); }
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
  const needsRefresh = (view, mode) => view === "timtra" || (view === "fleet" && ["fuel-log", "fuel-prices"].includes(mode));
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
    <label>${t("Brand", "Merkki")}<select name="brand">${fleetOptions(lists.brands, record.brand, "name")}</select></label>
    <label>${t("Model", "Malli")}<select name="model">${fleetOptions(fleetModels(record.brand), record.model, "name")}</select></label>
    <label>${t("Body type", "Korityyppi")}<select name="body_type_id">${fleetOptions(lists["body-types"], record.body_type_id)}</select></label>`;
}

function wireFleetFields(form) {
  form.elements.brand.onchange = () => {
    form.elements.model.innerHTML = fleetOptions(fleetModels(form.elements.brand.value), null, "name");
  };
}

function fleetLookupSettings(panel) {
  panel.innerHTML = `<div class="fleet-settings-box"><h4>Fleet</h4><div class="settings-tiles">${Object.keys(fleetRegistryLabels).map(kind =>
    `<a class="settings-tile" href="/settings/fleet-${kind}" data-registry-view="fleet-${kind}"><span>${registryTitle("fleet-" + kind)}</span><span class="settings-tile-arrow">›</span></a>`
  ).join("")}</div></div>`;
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
    <form class="editor-form" id="vehicle-form" data-cost-unit="${costUnit}">
      <input type="hidden" name="id" value="${escapeHtml(vehicle.id || "")}">
      <label>1NT-ID<input name="public_ref" value="${escapeHtml(vehicle.public_ref)}" placeholder="9003-1"></label>
      <label>Registration<input name="registration_number" value="${escapeHtml(vehicle.registration_number)}"></label>
      <label>${settingsText("Owner contact", "Omistajan kontakti")}<select name="owner_contact_id" disabled></select></label>
      <label>${settingsText("Owner name (optional)", "Omistajan nimi (valinnainen)")}<input name="owner_name" value="${escapeHtml(vehicle.owner_name)}"></label>
      <label>${settingsText("Vehicle type", "Ajoneuvotyyppi")}<select name="vehicle_type_id">${fleetOptions(state.fleetLookups.types, vehicle.vehicle_type_id)}</select></label>
      <label>${settingsText("VIN or TEMP identifier", "VIN- tai TEMP-tunnus")}<select name="vin_ref" required ${vehicle.vin_ref && state.vins.some(row => row.vin_ref === vehicle.vin_ref) ? "disabled" : ""}>${vehicleVinOptions(vehicle.vin_ref)}</select></label>
      <div class="span-2" data-vin-preview aria-live="polite"></div>
      <label>Odometer<input name="current_odometer_value" type="number" value="${escapeHtml(vehicle.current_odometer_value)}"></label>
      <label>Unit<input name="current_odometer_unit" value="${escapeHtml(vehicle.current_odometer_unit || "km")}"></label>
      ${fleetCostInput(vehicle.cost_per_km_eur, costUnit)}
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
  const groups = [
    [t("Actions", "Toiminnot"), [
      ["fuel", t("Add refueling", "Lisää tankkaus")],
      ["odometer", t("Update odometer", "Päivitä kilometrit")],
      ["new", t("Add vehicle", "Lisää ajoneuvo")],
      ["vin-new", t("Add VIN record", "Lisää VIN-tietue")],
    ]],
    [t("Tables", "Taulukot"), [
      ["database", t("Vehicle database", "Ajoneuvotietokanta")],
      ["vin", t("VIN database", "VIN-tietokanta")],
      ["fuel-log", t("All refuelings", "Kaikki tankkaukset")],
      ["fuel-prices", t("Fuel prices", "Polttoainehinnat")],
    ]],
  ];
  contentGrid.innerHTML = `<div class="settings-groups" lang="${t("en", "fi")}">${groups.map(([heading, items], index) => `
    <section class="settings-group settings-group-${index + 1}">
      <h3>${heading}</h3>
      <div class="settings-tiles">${items.map(([mode, label]) => `
        <button type="button" class="settings-tile" data-fleet-launch="${mode}"><span>${label}</span><span class="settings-tile-arrow" aria-hidden="true">›</span></button>`).join("")}</div>
    </section>`).join("")}</div>`;
  contentGrid.querySelectorAll("[data-fleet-launch]").forEach(button => button.addEventListener("click", () => {
    switchView("fleet", button.dataset.fleetLaunch);
    viewTitle.tabIndex = -1;
    viewTitle.focus();
  }));
}

function renderFleetFuelPrices() {
  const t = settingsText;
  const columns = [t("Date", "Päivä"), t("Registration", "Rekisteritunnus"), t("Station / location", "Asema / paikka"), t("Fuel", "Polttoaine"), t("Quantity", "Määrä"), t("Total price", "Kokonaishinta"), t("Unit price", "Yksikköhinta")];
  const priceFormat = new Intl.NumberFormat(t("en-GB", "fi-FI"), { minimumFractionDigits: 2, maximumFractionDigits: 3, useGrouping: false });
  const formatter = dateTimeFormat(state.preferences.time_zone);
  const rows = state.fuelRecords.filter(row => row.total_price != null).map(row => {
    const unitPrice = row.quantity > 0 && row.unit ? `${priceFormat.format(row.total_price / row.quantity)} ${row.currency || ""}/${row.unit}` : "–";
    const cells = [
      fuelRecordTime(row.fueled_at, formatter), row.registration_number, row.location_name || row.location_ref,
      row.fuel_type, row.quantity == null ? "" : `${row.quantity} ${row.unit || ""}`,
      `${priceFormat.format(row.total_price)} ${row.currency || ""}`, unitPrice,
    ];
    return `<tr>${cells.map((value, index) => `<td data-label="${columns[index]}">${escapeHtml(value || "–")}</td>`).join("")}</tr>`;
  }).join("");
  contentGrid.innerHTML = `<section class="panel fleet-list-view" lang="${t("en", "fi")}">
    <div class="fleet-list-heading"><h2>${t("Fuel prices", "Polttoainehinnat")}</h2></div>
    <p class="table-summary">${t("Prices from recorded refuelings.", "Kirjattujen tankkausten hinnat.")}</p>
    <div class="fleet-table-scroll"><table class="data-table dense-data-table"><thead><tr>${columns.map(label => `<th scope="col">${label}</th>`).join("")}</tr></thead>
    <tbody>${rows || `<tr><td colspan="${columns.length}">${t("No fuel prices recorded yet.", "Polttoainehintoja ei ole vielä kirjattu.")}</td></tr>`}</tbody></table></div>
  </section>`;
}

function renderFleetFuelLog() {
  const costLabel = `${settingsText("Kilometer cost", "Kilometrikustannus")} (${fleetCostLabel()})`;
  const headings = ["Date", "Registration", "Location", "Fuel", "Quantity", "Price", "Odometer km", "Full tank", "Trip km", fleetConsumptionLabel(), costLabel, "Note"];
  const formatter = dateTimeFormat(state.preferences.time_zone);
  const rows = state.fuelRecords.map(row => {
    const values = [fuelRecordTime(row.fueled_at, formatter), row.registration_number, row.location_name || row.location_ref,
      row.fuel_type, [row.quantity, row.unit].filter(value => value != null).join(" "),
      [row.total_price, row.currency].filter(value => value != null).join(" "), row.odometer_value,
      row.full_tank ? "Yes" : "No", row.trip_distance_km, fleetConsumptionValue(row.consumption_l_per_100km),
      fleetCostInputValue(row.cost_per_km_eur, fleetCostUnit()), row.note];
    return `<tr>${values.map((value, index) => `<td data-label="${headings[index]}">${escapeHtml(value)}</td>`).join("")}</tr>`;
  });
  contentGrid.innerHTML = `<section class="panel fleet-list-view">
    <div class="fleet-list-heading"><h2>All refuelings</h2></div>
    <div class="table-summary"><span id="fuel-row-count">${rows.length} records</span></div>
    <div class="fleet-table-scroll"><table class="dense-data-table filter-grid"><thead>
      <tr class="column-filter-row">${headings.map((label, index) => `<th><input type="search" data-column-filter="${index}" placeholder="Filter…" aria-label="Filter ${label}"></th>`).join("")}</tr>
      <tr>${headings.map(label => `<th scope="col">${label}</th>`).join("")}</tr></thead>
      <tbody>${rows.join("") || `<tr><td colspan="${headings.length}">No refueling records yet.</td></tr>`}</tbody>
    </table></div>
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
        <label>${t("Registration number", "Rekisteritunnus")}<input name="registration_manual" id="fuel-registration" placeholder="ABC-123" ${selected ? "disabled" : "required"}></label>
        <label>${t("Odometer", "Mittarilukema")} (km)<input name="odometer_value" id="fuel-odometer" type="number" min="0" step="1" value="${escapeHtml(selected?.current_odometer_value ?? "")}" ${fuel ? "" : "required"}></label>
      </div>
      ${fuel ? `
        <div class="fuel-form-row">
          ${timeFields}
        </div>
        <div class="fuel-form-row fuel-form-amounts">
          <label>${t("Quantity", "Määrä")} (<span data-quantity-unit>l</span>)<input name="quantity" id="fuel-quantity" type="number" min="0" step="0.001" required></label>
          <label><span>${t("Total price", "Kokonaishinta")} (<span data-fuel-currency>EUR</span>)</span><input name="total_price" type="number" min="0" step="0.01" required></label>
          ${fleetCostInput(selected?.cost_per_km_eur, costUnit)}
          <label class="fuel-full-tank"><input name="full_tank" id="fuel-full-tank" type="checkbox"> ${t("Full tank", "Täysi tankki")}</label>
        </div>
        <p class="fuel-estimate muted" id="fuel-estimate" role="status"></p>
        <div class="fuel-form-row">
          <label>${t("Fuel station", "Tankkausasema")}<select name="address_id">
            <option value="">${t("No linked station", "Ei linkitettyä asemaa")}</option>
            <option value="manual">${t("Enter station name", "Kirjoita aseman nimi")}</option>
          </select></label>
          <label hidden>${t("Station name", "Aseman nimi")}<input name="location_ref" maxlength="30" disabled></label>
        </div>
        <p class="muted" data-fuel-station-status role="status"></p>
        <details class="options-details"><summary>${t("Fuel and notes", "Polttoaine ja muistiinpanot")}</summary><div class="editor-form options-grid">
          <label>${t("Energy source or additive", "Käyttövoima tai lisäaine")}<select name="energy_source_id">${fleetOptions(state.fleetLookups["energy-sources"], selected?.energy_source_id)}</select></label>
          <label>${t("Currency", "Valuutta")}<input name="currency" value="EUR"></label>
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
  let originalCost = fleetCostInEuros(costInput?.value, costUnit);

  function selectedFuelTime() {
    const time = `${form.elements.fuel_date.value}T${form.elements.fuel_time.value}:00`;
    const candidates = utcCandidates(time, formatter);
    const occurrence = form.elements.fuel_time_occurrence;
    occurrence.closest("label").hidden = candidates.length < 2;
    occurrence.required = candidates.length > 1;
    if (candidates.length < 2) occurrence.value = "";
    return candidates.length === 1 ? candidates[0] : candidates[occurrence.value];
  }

  function updateEstimate() {
    if (!fuel) return;
    const registrationNumber = vehicleSelect.value || registration.value.trim().toUpperCase();
    const sourceId = Number(form.elements.energy_source_id.value) || null;
    const unit = state.fleetLookups["energy-sources"].find(row => row.id === sourceId)?.unit || "l";
    form.querySelector("[data-quantity-unit]").textContent = unit;
    if (unit !== "l") { form.querySelector("#fuel-estimate").textContent = ""; return; }
    const previous = state.fuelRecords.find(row => row.energy_source_id === sourceId && row.full_tank && row.odometer_value != null && String(row.registration_number).toUpperCase() === registrationNumber.toUpperCase());
    const distance = previous && odometer.value !== "" ? Number(odometer.value) - Number(previous.odometer_value) : 0;
    const quantity = Number(form.elements.quantity.value);
    form.querySelector("#fuel-estimate").textContent = form.elements.full_tank.checked && distance > 0 && quantity > 0
      ? `${t("Since the previous full tank", "Edellisestä täydestä tankkauksesta")} ${distance} km · ${fleetConsumptionValue(quantity / distance * 100)} ${fleetConsumptionLabel()}`
      : t("Consumption needs two full-tank odometer readings.", "Kulutus lasketaan kahden täyden tankkauksen mittarilukemista.");
  }

  vehicleSelect.onchange = () => {
    const vehicleId = Number(vehicleSelect.selectedOptions[0].dataset.vehicleId);
    const vehicle = state.vehicles.find(item => item.id === vehicleId);
    registration.disabled = Boolean(vehicle);
    registration.required = !vehicle;
    registration.value = "";
    odometer.value = vehicle?.current_odometer_value ?? "";
    if (fuel) {
      form.elements.energy_source_id.value = vehicle?.energy_source_id ?? "";
      costInput.value = fleetCostInputValue(vehicle?.cost_per_km_eur, costUnit);
      originalCost = fleetCostInEuros(costInput.value, costUnit);
    }
    updateEstimate();
  };
  if (fuel) {
    form.elements.energy_source_id.onchange = updateEstimate;
    updateEstimate();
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
    form.elements.currency.oninput = () => { form.querySelector("[data-fuel-currency]").textContent = form.elements.currency.value.trim() || "EUR"; };
  }
  form.oninput = event => {
    if (["fuel_date", "fuel_time"].includes(event.target.name)) {
      form.elements.fuel_time_occurrence.value = "";
      selectedFuelTime();
    }
    updateEstimate();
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
  updateEstimate();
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
        energy_source_id: Number(data.get("energy_source_id")) || null, currency: data.get("currency").trim() || "EUR",
        address_id: data.get("address_id") && data.get("address_id") !== "manual" ? Number(data.get("address_id")) : null,
        location_ref: data.get("location_ref")?.trim() || null,
      });
      if (cost !== originalCost && cost !== null) payload.cost_per_km_eur = cost;
    }
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
      await api(`/api/fleet/${fuel ? "fuel" : "odometer"}`, { method: "POST", body: JSON.stringify(payload) });
      switchView("fleet", fuel ? "fuel-log" : "home");
      await loadAll();
      showNotice(t("Record saved.", "Tietue tallennettu."), "success");
    } catch (error) {
      showNotice(error.message, "error");
    } finally {
      submit.disabled = false;
    }
  };
}

function renderFleet() {
  const editing = state.vehicles.find((item) => item.id === state.editingVehicleId);
  if (state.fleetMode === "home") {
    renderFleetMenu();
  } else if (state.fleetMode === "fuel-prices") {
    renderFleetFuelPrices();
  } else if (state.fleetMode === "database") {
    const activeVehicles = state.vehicles.filter((vehicle) => vehicle.status_id !== 4);
    contentGrid.innerHTML = `<section class="panel fleet-list-view"><div class="fleet-list-heading"><div><p class="eyebrow">FLEET / DATABASE</p><h2>Active vehicles</h2></div></div><div class="fleet-table-scroll">${fleetTable(activeVehicles)}</div></section>`;
  } else if (state.fleetMode === "vehicle-detail") {
    const vehicle = state.vehicles.find(item => item.id === state.selectedVehicleId);
    if (!vehicle) { state.fleetMode = "database"; renderFleet(); return; }
    contentGrid.innerHTML = `<section class="panel vehicle-detail-panel"><div class="fleet-list-heading"><div><p class="eyebrow">FLEET / DATABASE</p><h2>${escapeHtml(vehicle.registration_number || "Vehicle")}</h2></div><button type="button" id="vehicle-detail-back" class="table-action">Back to database</button></div><div class="vehicle-detail-grid"><div><span>Vehicle</span><strong>${escapeHtml([vehicle.brand, vehicle.model].filter(Boolean).join(" ") || "—")}</strong></div><div><span>1NT-ID</span><strong>${escapeHtml(vehicle.public_ref || "—")}</strong></div><div><span>${vehicle.vin || !vehicle.vin_ref ? "VIN" : settingsText("VIN record 1NT-ID", "VIN-tietueen 1NT-ID")}</span><strong>${escapeHtml(vehicle.vin || vehicle.vin_ref || "—")}</strong></div><div><span>Odometer</span><strong>${escapeHtml(vehicle.current_odometer_value ?? "—")} ${escapeHtml(vehicle.current_odometer_unit || "km")}</strong></div><div><span>${settingsText("Kilometer cost", "Kilometrikustannus")} (${fleetCostLabel()})</span><strong>${fleetCostInputValue(vehicle.cost_per_km_eur, fleetCostUnit()) || "—"}</strong></div><div><span>${settingsText("Energy source", "Käyttövoima")}</span><strong>${escapeHtml(vehicle.fuel_type || "—")}</strong></div><div><span>Owner</span><strong>${escapeHtml(vehicle.owner_contact_name || vehicle.owner_name || "—")}</strong></div><div><span>Note</span><strong>${escapeHtml(vehicle.note || "—")}</strong></div></div><div class="vehicle-actions"><button type="button" data-detail-edit="${vehicle.id}">Edit</button><button type="button" data-detail-odometer>Odometer</button><button type="button" data-detail-fuel>Refueling</button><button type="button" data-detail-service>Service</button><button type="button" class="danger-action" data-detail-delete="${vehicle.id}">Delete vehicle</button></div></section>`;
    document.querySelector("#vehicle-detail-back").addEventListener("click", () => { state.fleetMode = "database"; render(); });
    document.querySelector("[data-detail-edit]").addEventListener("click", () => { state.editingVehicleId = vehicle.id; state.fleetMode = "new"; render(); });
    document.querySelector("[data-detail-odometer]").addEventListener("click", () => switchView("fleet", "odometer"));
    document.querySelector("[data-detail-fuel]").addEventListener("click", () => switchView("fleet", "fuel"));
    document.querySelector("[data-detail-service]").addEventListener("click", () => showNotice("Service records are planned for a later release."));
    document.querySelector("[data-detail-delete]").addEventListener("click", async () => {
      if (!window.confirm(`Delete ${vehicle.registration_number}?`)) return;
      try { await api(`/api/fleet/vehicles/${vehicle.id}`, { method: "DELETE" }); state.fleetMode = "database"; await loadAll(); showNotice("Vehicle deleted.", "success"); }
      catch (error) { showNotice(error.message, "error"); }
    });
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
        state.fleetMode = "vin";
        state.editingVin = null;
        for (const tab of state.openWorkspaces) {
          if (tab.view === "fleet" && ["database", "vehicle-detail", "vin"].includes(tab.mode)) tab.content = null;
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
    contentGrid.innerHTML = `<section class="panel fleet-list-view"><div class="fleet-list-heading"><div><p class="eyebrow">FLEET / VIN</p><h2>Active VIN records</h2></div></div><div class="fleet-table-scroll"><table class="data-table dense-data-table"><thead><tr><th>VIN</th><th>Brand</th><th>Model</th><th>Year</th><th>Fuel</th><th>Body</th><th></th></tr></thead><tbody>${activeVins.map((v) => `<tr><td data-label="VIN">${escapeHtml(v.vin || v.vin_ref)}</td><td data-label="Brand">${escapeHtml(v.brand)}</td><td data-label="Model">${escapeHtml(v.model)}</td><td data-label="Year">${escapeHtml(v.model_year)}</td><td data-label="Fuel">${escapeHtml(v.fuel_type)}</td><td data-label="Body">${escapeHtml(v.body_type)}</td><td data-label="Details"><button type="button" class="table-action" data-edit-vin="${escapeHtml(v.vin || v.vin_ref)}">Open</button></td></tr>`).join("") || `<tr><td colspan="7">No active VIN records.</td></tr>`}</tbody></table></div></section>`;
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

function wireColumnFilters() {
  const table = document.querySelector(".filter-grid");
  if (!table) return;
  const filterRow = table.tHead.querySelector(".column-filter-row");
  installFilterToggle(table, filterRow);
  const filters = [...table.querySelectorAll("[data-column-filter]")];
  const rows = [...table.tBodies[0].rows].filter(row => row.cells.length > 1);
  const count = document.querySelector("#fuel-row-count");
  const apply = () => {
    let visible = 0;
    rows.forEach(row => {
      const matches = filters.every(input => !input.value.trim() || matchesTableFilter(row.cells[Number(input.dataset.columnFilter)]?.textContent || "", input.value));
      row.hidden = !matches;
      if (matches) visible++;
    });
    if (count) count.textContent = `${visible} of ${rows.length} records`;
  };
  filters.forEach(input => input.addEventListener("input", apply));
}

function matchesTableFilter(rawValue, rawQuery) {
  const value = String(rawValue ?? "").trim();
  const query = String(rawQuery ?? "").trim();
  const compare = query.match(/^(>=|<=|>|<|=)\s*(-?\d+(?:[.,]\d+)?|\d{4}-\d{2}-\d{2})$/);
  if (compare) {
    const leftDate = Date.parse(value);
    const rightDate = Date.parse(compare[2]);
    const left = Number(value.replace(/[^\d,.-]/g, "").replace(",", "."));
    const right = Number(compare[2].replace(",", "."));
    const a = Number.isFinite(leftDate) && /\d{4}-\d{2}-\d{2}/.test(compare[2]) ? leftDate : left;
    const b = Number.isFinite(leftDate) && /\d{4}-\d{2}-\d{2}/.test(compare[2]) ? rightDate : right;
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
    button.textContent = "Show filters";
    table.parentElement.insertBefore(button, table);
  }
  if (!button.dataset.bound) {
    button.dataset.bound = "true";
    button.addEventListener("click", () => {
      filterRow.hidden = !filterRow.hidden;
      table.classList.toggle("filters-collapsed", filterRow.hidden);
      button.textContent = filterRow.hidden ? "Show filters" : "Hide filters";
      button.setAttribute("aria-expanded", String(!filterRow.hidden));
    });
  }
  filterRow.hidden = true;
  table.classList.add("filters-collapsed");
  button.textContent = "Show filters";
  button.setAttribute("aria-expanded", "false");
}

function fleetTable(vehicles = state.vehicles.filter((vehicle) => vehicle.status_id !== 4)) {
  const costLabel = `${settingsText("Kilometer cost", "Kilometrikustannus")} (${fleetCostLabel()})`;
  return `<table class="data-table dense-data-table"><thead><tr><th>1NT-ID</th><th>Reg</th><th>Vehicle</th><th>VIN</th><th>Odo</th><th>${costLabel}</th><th></th></tr></thead><tbody>
    ${vehicles.map((vehicle) => `<tr data-view-vehicle="${vehicle.id}" tabindex="0"><td data-label="1NT-ID">${escapeHtml(vehicle.public_ref)}</td><td data-label="Reg">${escapeHtml(vehicle.registration_number)}</td><td data-label="Vehicle">${escapeHtml([vehicle.brand, vehicle.model].filter(Boolean).join(" "))}</td><td data-label="VIN">${escapeHtml(vehicle.vin || vehicle.vin_ref)}</td><td data-label="Odo">${escapeHtml(vehicle.current_odometer_value ?? "")} ${escapeHtml(vehicle.current_odometer_unit || "")}</td><td data-label="${costLabel}">${fleetCostInputValue(vehicle.cost_per_km_eur, fleetCostUnit())}</td><td data-label="Actions"><button class="table-action" data-edit-vehicle="${vehicle.id}">Edit</button></td></tr>`).join("") || `<tr><td colspan="7">No vehicles yet.</td></tr>`}
  </tbody></table>`;
}

function wireVehicleRows() {
  document.querySelectorAll("[data-view-vehicle]").forEach(row => row.addEventListener("click", event => {
    if (event.target.closest("button")) return;
    state.selectedVehicleId = Number(row.dataset.viewVehicle); state.fleetMode = "vehicle-detail"; render();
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
  const ownerId = vehicle?.owner_ref ? vehicle.owner_ref.replace(/^9004-/, "") : null;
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
    if (contactId != null && contactId !== "keep") payload.owner_ref = contactId ? `9004-${contactId}` : null;
    payload.cost_per_km_eur = fleetCostInEuros(payload.cost_per_km_eur, event.currentTarget.dataset.costUnit);
    payload.current_odometer_value = payload.current_odometer_value
      ? Number(payload.current_odometer_value)
      : null;
    Object.keys(payload).forEach((key) => {
      if (payload[key] === "") payload[key] = null;
    });
    const path = id ? `/api/fleet/vehicles/${id}` : "/api/fleet/vehicles";
    const method = id ? "PUT" : "POST";
    const submit = vehicleFormElement.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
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
      ["addresses", registryTitle("addresses")],
      ["registry-types", registryTitle("registry-types")],
    ]],
    [t("Preferences", "Käyttöliittymä"), [
      ["themes", t("Themes", "Teemat"), `
        <label class="settings-field">${t("Theme", "Teema")}
          <select id="theme-select"><option value="light">${t("Light", "Vaalea")}</option><option value="dark">${t("Dark", "Tumma")}</option></select>
        </label>`],
      ["language", t("Language", "Kieli"), `
        <label class="settings-field">${t("Language", "Kieli")}
          <select id="language-select"><option value="en" lang="en">English</option><option value="fi" lang="fi">Suomi</option></select>
        </label>
        <p class="muted">${t("Applies to settings and the application menu.", "Kielivalinta koskee asetuksia ja sovellusvalikkoa.")}</p>`],
      ["scale", t("Interface scale", "Käyttöliittymän skaala"), `
        <label class="settings-field">${t("Scale", "Skaala")}
          <select data-preference="ui_scale">${[80, 90, 100, 110, 125, 150].map(value => `<option value="${value}">${value} %${value === 100 ? t(" (default)", " (oletus)") : ""}</option>`).join("")}</select>
        </label>`],
      ["time-zone", t("Time zone", "Aikavyöhyke"), `
        <label class="settings-field">${t("Time zone for recording and display", "Kirjausten ja näytön aikavyöhyke")}
          <select data-preference="time_zone"><option value="local">${t("Device time zone", "Laitteen aikavyöhyke")}</option>
          ${timeZones.map(zone => `<option value="${escapeHtml(zone)}">${escapeHtml(zone)}</option>`).join("")}</select>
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
        ${facts([[t("Username", "Käyttäjätunnus"), profile.username || state.username], [t("Account created", "Tili luotu"), profile.created_at?.slice(0, 10)], [t("Account information", "Tilin tiedot"), profile.info]])}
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
      ["fleet-lookups", "Fleet", ""],
      ["personal", t("My database settings", "Omat asetukset")],
      ["stock-locations", registryTitle("stock-locations")],
      ["links", t("Create 1NT-Link", "Luo 1NT-Link"), undefined, t("Create a 1NT-Link as a QR code that opens the refueling form with the vehicle already selected after signing in.", "QR-koodiksi luotu 1NT-Link avaa tankkauslomakkeen kirjautumisen jälkeen niin, että ajoneuvo on jo valittu.")],
      ["classifications", t("All classifications", "Kaikki luokittelut")],
      ["main-classifications", t("Main classifications", "Pääluokittelut")],
      ["product-categories", registryTitle("product-categories")],
      ["prefixes", t("1NT-ID management", "1NT-ID-hallinta"), ""],
      ["defaults", t("Defaults", "Oletusasetukset"), undefined, t("Currency, fuel types and other shared defaults.", "Valuutta, polttoainelajit ja muut yhteiset oletukset.")],
      ["addons", t("Add-ons", "Lisäosat")],
      ["api", t("API settings", "API-asetukset")],
      ["import", t("Data import", "Tietojen tuonti")],
    ]],
    [t("System", "Järjestelmä"), [
      ["system-info", t("System information", "Järjestelmätiedot"), facts([
        [t("Application", "Sovellus"), settings.app_name],
        [t("Environment", "Ympäristö"), settings.app_env],
        [t("Database backend", "Tietokantamoottori"), settings.db_backend],
      ])],
      ["documentation", t("System documentation", "Järjestelmän dokumentaatio"), `<a href="/docs">${t("Open API documentation", "Avaa API-dokumentaatio")}</a>`],
    ]],
  ];
  const registryModes = new Set(["contacts", "addresses", "registry-types", "stock-locations", "product-categories", "task-groups", "note-books"]);
  contentGrid.innerHTML = `<div class="settings-groups" lang="${profile.language || "en"}">${groups.map(([heading, items], index) => `
    <section class="settings-group settings-group-${index + 1}">
      <h3>${heading}</h3>
      <div class="settings-tiles">${items.map(([id, label, content, description]) => {
        if (registryModes.has(id)) return `<a class="settings-tile" href="/settings/${id}" data-registry-view="${id}"><span>${label}</span><span class="settings-tile-arrow" aria-hidden="true">›</span></a>`;
        if (content === undefined) return `<div class="settings-tile settings-planned" ${description ? `title="${description}"` : ""}><span>${label}</span><small>${t("Planned", "Suunnitteilla")}</small></div>`;
        return `<button class="settings-tile" type="button" data-settings-toggle="${id}" aria-controls="setting-${id}" aria-expanded="${openItems.has(id)}"><span>${label}</span><span class="settings-tile-arrow" aria-hidden="true">⌄</span></button>`;
      }).join("")}</div>
      ${items.filter(([, , content]) => content !== undefined).map(([id, , content]) => `
        <div class="settings-item-content" id="setting-${id}" ${openItems.has(id) ? "" : "hidden"}>
          ${content}${datasets[id] ? '<div class="settings-records" aria-live="polite"></div>' : ""}
        </div>`).join("")}
    </section>`).join("")}</div>`;

  async function loadRecords(item, id) {
    const list = item.querySelector(".settings-records");
    const [path, columns] = datasets[id];
    list.dataset.loaded = "true";
    list.textContent = t("Loading…", "Ladataan…");
    try {
      const rows = await api(path);
      list.innerHTML = rows.length ? `<table class="data-table"><thead><tr>${columns.map(([, label]) => `<th scope="col">${label}</th>`).join("")}</tr></thead><tbody>${rows.map(row => `<tr>${columns.map(([key]) => `<td>${escapeHtml(row[key] ?? "–")}</td>`).join("")}</tr>`).join("")}</tbody></table>` : `<p class="muted">${t("No records yet.", "Ei vielä tietueita.")}</p>`;
    } catch {
      list.textContent = t("Could not load records. Close and reopen this section to retry.", "Tietueita ei voitu ladata. Sulje ja avaa kohta uudelleen.");
      delete list.dataset.loaded;
    }
  }

  fleetLookupSettings(contentGrid.querySelector("#setting-fleet-lookups"));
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

  const defaults = { ui_scale: 100, time_zone: "local", fleet_consumption_unit: "l_per_100km", fleet_cost_unit: "cent_per_km" };
  contentGrid.querySelectorAll("[data-preference]").forEach(select => {
    const key = select.dataset.preference;
    const savedValue = state.preferences[key] ?? defaults[key];
    select.value = [...select.options].some(option => option.value === String(savedValue)) ? savedValue : defaults[key];
    select.onchange = async () => {
      select.disabled = true;
      try {
        const value = key === "ui_scale" ? Number(select.value) : select.value;
        const updated = await api("/api/auth/preferences", { method: "PUT", body: JSON.stringify({ [key]: value }) });
        state.preferences[key] = updated[key];
        applyInterfacePreferences();
        if (key.startsWith("fleet_")) refreshFleetUnitViews();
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
      render();
      contentGrid.querySelector("#language-select")?.focus();
    } catch {
      languageSelect.value = state.profile?.language || "en";
      showNotice(t("Could not save language.", "Kieltä ei voitu tallentaa."), "error");
    } finally {
      languageSelect.disabled = false;
    }
  };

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

function refreshNotebookWorkspaces() {
  state.openWorkspaces.filter(tab => tab.view === "notebook").forEach(tab => { tab.content = null; });
}

function renderNotebook(mode) {
  const t = settingsText;
  const [bookId, pageId] = mode === "books" ? [] : mode.split("/");
  const path = notebookBooksPath + (bookId ? `/${bookId}` : "") + (pageId ? `/pages/${pageId}` : "");
  contentGrid.innerHTML = `<section class="settings-groups notebook" lang="${t("en", "fi")}">
    ${bookId ? `<div><button type="button" class="registry-button" data-notebook-open="${pageId ? bookId : "books"}">← ${pageId ? t("Book", "Kirja") : t("All notebooks", "Kaikki muistikirjat")}</button></div>` : ""}
    <div data-notebook-result></div>
    <p class="registry-status" role="status" hidden></p>
    <button type="button" class="registry-button" data-notebook-retry hidden>${t("Retry", "Yritä uudelleen")}</button>
  </section>`;
  const root = contentGrid.querySelector(".notebook");
  const result = root.querySelector("[data-notebook-result]");
  const status = root.querySelector('[role="status"]');
  const retry = root.querySelector("[data-notebook-retry]");

  async function load() {
    status.hidden = false;
    status.textContent = t("Loading…", "Ladataan…");
    retry.hidden = true;
    try {
      const data = await api(path);
      if (pageId) {
        result.innerHTML = `<section class="settings-group settings-group-3"><h3>${escapeHtml(data.title)}</h3>${renderNotebookPage(data)}</section>`;
      } else {
        const heading = bookId ? data.name : t("Notebooks", "Muistikirjat");
        const entries = bookId ? data.pages : data;
        const empty = bookId ? t("This notebook has no pages yet.", "Tässä muistikirjassa ei ole vielä sivuja.")
          : t("Create a notebook under Settings → User → Manage Books.", "Luo muistikirja kohdassa Asetukset → Käyttäjä → Hallitse kirjoja.");
        const tiles = entries.map(entry => {
          const label = bookId ? entry.title : entry.name;
          const description = bookId
            ? (entry.page_type === "sheet" ? t("Spreadsheet", "Taulukko") : "Markdown")
            : entry.description;
          const target = bookId ? `${bookId}/${entry.id}` : entry.id;
          return `<button type="button" class="settings-tile" data-notebook-open="${escapeHtml(target)}"><span>${escapeHtml(label)}</span>${description ? `<small>${escapeHtml(description)}</small>` : ""}<span class="settings-tile-arrow" aria-hidden="true">›</span></button>`;
        }).join("");
        result.innerHTML = `<section class="settings-group settings-group-3"><h3>${escapeHtml(heading)}</h3>
          ${bookId && data.description ? `<p class="notebook-description">${escapeHtml(data.description)}</p>` : ""}
          ${tiles ? `<div class="settings-tiles">${tiles}</div>` : `<p class="notebook-description muted">${empty}</p>`}
        </section>`;
      }
      status.hidden = true;
    } catch (error) {
      status.textContent = error.status === 404 ? t("This notebook or page is no longer available.", "Muistikirja tai sivu ei ole enää saatavilla.")
        : t("Could not load notebooks.", "Muistikirjoja ei voitu ladata.");
      retry.hidden = error.status === 404;
    }
  }

  retry.onclick = load;
  root.onclick = event => {
    const button = event.target.closest("[data-notebook-open]");
    if (!button) return;
    switchView("notebook", button.dataset.notebookOpen, { addTab: false });
    viewTitle.tabIndex = -1;
    viewTitle.focus();
  };
  load();
}

function renderNotebookPage(page) {
  const t = settingsText;
  if (page.page_type === "markdown") return `<pre class="notebook-markdown">${escapeHtml(page.content)}</pre>`;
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

function renderRegistry(mode) {
  const fleetKind = mode.startsWith("fleet-") ? mode.slice(6) : null;
  const models = fleetKind === "models";
  const returnMode = state.registryReturnMode;
  const t = settingsText;
  const name = t("Name", "Nimi");
  const typeLabel = t("Type", "Tyyppi");
  const showsTaskHistory = mode === "task-groups";
  const showsStockAddresses = mode === "stock-locations";
  const showsAddressGroups = mode === "addresses";
  const addressLabel = t("Address", "Osoite");
  const withoutAddress = t("Without an address", "Ilman osoitetta");
  const unavailableAddress = t("Address unavailable", "Osoite ei ole käytettävissä");
  const openLabel = showsTaskHistory || showsStockAddresses ? t("Open", "Avaa") : t("Edit", "Muokkaa");
  const groupsLabel = t("Groups", "Ryhmät");
  const groupName = group => group.display_name || group.name;
  const addressFields = [
    ["name", name, 255],
    ["address1", t("Street address", "Katuosoite"), 255],
    ["address2", t("Address line 2", "Osoiterivi 2"), 255],
    ["postcode", t("Postal code", "Postinumero"), 20],
    ["city", t("City", "Postitoimipaikka"), 100],
    ["country", t("Country", "Maa"), 50],
    ["type_id", typeLabel],
  ];
  const definitions = {
    addresses: {
      path: "/api/settings/addresses", fields: addressFields,
      columns: [addressFields[0], addressFields[1], addressFields[4], ["location_type", typeLabel], ["group_ids", groupsLabel]],
      addLabel: t("Add address", "Lisää osoite"),
      usesTypes: true,
      removeInEditor: true,
    },
    contacts: {
      path: "/api/settings/contacts",
      fields: [
        ["name", name, 150],
        ["email", t("Email", "Sähköposti"), 254, "email"],
        ["phone", t("Phone", "Puhelin"), 50, "tel"],
        ["type_id", typeLabel],
        ["note", t("Note", "Muistiinpano"), 2000, "textarea"],
      ],
      columns: [["name", name], ["email", t("Email", "Sähköposti")], ["phone", t("Phone", "Puhelin")], ["contact_type", typeLabel]],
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
    "product-categories": {
      path: "/api/settings/product-categories/records",
      fields: [["name", name, 150], ["code", t("Code", "Koodi"), 10], ["parent_id", t("Parent category", "Yläluokka")]],
      columns: [["name", name], ["code", t("Code", "Koodi")], ["parent", t("Parent category", "Yläluokka")]],
      addLabel: t("Add product classification", "Lisää tuoteluokittelu"),
      removeInList: true,
    },
    "task-groups": {
      path: taskGroupsPath, fields: [["display_name", name, 50]],
      addLabel: t("Add task group", "Lisää tehtäväryhmä"), removeInEditor: true,
    },
    "note-books": {
      path: notebookBooksPath,
      fields: [["name", name, 120], ["description", t("Description", "Kuvaus"), 255, "textarea"]],
      addLabel: t("Add notebook", "Lisää muistikirja"),
      removeInList: true,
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
  const { path, fields, columns = fields, addLabel, removeInList, removeInEditor, usesTypes } = definitions[mode];
  const compact = fleetKind || removeInEditor || showsStockAddresses || mode === "note-books";
  const control = ([key, label, maxLength, type]) => {
    let input = `<input name="${key}" type="${type || "text"}" maxlength="${maxLength}" ${key === "name" || key === "display_name" || (fleetKind && key === "code") ? "required" : ""}>`;
    if (type === "textarea") input = `<textarea name="${key}" maxlength="${maxLength}" rows="3"></textarea>`;
    if (key === "unit") input = '<select name="unit"><option>l</option><option>kWh</option><option>kg</option></select>';
    if (key === "type_id") input = `<select name="type_id"><option value="">${t("No type", "Ei tyyppiä")}</option></select>`;
    if (key === "parent_id") input = `<select name="parent_id"><option value="">${t("No parent category", "Ei yläluokkaa")}</option></select>`;
    if (key === "address_id") input = `<select name="address_id"><option value="">${withoutAddress}</option></select>`;
    return `<label class="settings-field">${label}${input}</label>`;
  };
  contentGrid.innerHTML = `
    <section class="registry-workspace" lang="${state.profile?.language || "en"}">
      <div data-registry-list class="${compact ? "registry-compact-list" : ""}">
        <div class="registry-toolbar">
          <a class="registry-button" href="${returnMode ? "/pdb" : "/settings"}" data-registry-back>← ${returnMode === "catalog" ? t("Catalog", "Katalogi") : returnMode ? "PDB" : directoryLabel("Settings")}</a>
          ${models ? `<label class="registry-address-filter">${t("Brand", "Merkki")}<select data-brand-filter></select></label>` : ""}
          ${showsStockAddresses ? `<label class="registry-address-filter"><span>${addressLabel}</span><select data-address-filter>
            <option value="all">${t("All addresses", "Kaikki osoitteet")}</option><option value="unassigned">${withoutAddress}</option>
          </select></label>` : ""}
          <label class="registry-filter"><span class="visually-hidden">${t("Filter records", "Suodata tietueita")}</span><input type="search" placeholder="${showsStockAddresses ? t("Find a stock location…", "Hae varastopaikkaa…") : t("Filter records…", "Suodata tietueita…")}"></label>
          <button type="button" class="registry-button registry-primary" data-registry-add disabled>＋ ${addLabel}</button>
        </div>
        <div class="registry-scroll">
          <table class="registry-table${fleetKind || usesTypes || showsStockAddresses || mode === "note-books" ? " registry-detail-table" : ""}" aria-label="${registryTitle(mode)}">
            <thead><tr>${columns.map(([, label]) => `<th scope="col">${label}</th>`).join("")}<th scope="col" class="registry-actions">${t("Actions", "Toiminnot")}</th></tr></thead>
            <tbody></tbody>
          </table>
        </div>
        <p class="registry-status" role="status"></p>
        <button type="button" class="registry-button" data-registry-retry hidden>${t("Retry", "Yritä uudelleen")}</button>
      </div>
      ${showsStockAddresses ? `<section class="registry-editor" data-stock-location-detail hidden></section>` : ""}
      <form class="registry-editor" hidden>
        <h3></h3>
        <div class="registry-fields">${fields.map(control).join("")}</div>
        ${showsAddressGroups ? `<fieldset class="registry-address-groups"><legend>${groupsLabel}</legend><div></div></fieldset>` : ""}
        <div class="registry-form-actions">
          <button type="submit" class="registry-button registry-primary">${t("Save", "Tallenna")}</button>
          <button type="button" class="registry-button" data-registry-cancel>${t("Back to list", "Takaisin luetteloon")}</button>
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
  const form = root.querySelector("form");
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
  const tableBody = root.querySelector("tbody");
  const status = root.querySelector(".registry-status");
  const retry = root.querySelector("[data-registry-retry]");
  const add = root.querySelector("[data-registry-add]");
  const back = root.querySelector("[data-registry-back]");
  let records = [];
  let addresses = [];
  let groups = [];
  let stockDetailId = null;
  let editingId = null;
  let loading = false;
  let registryRefreshPending = false;
  let historyRequest = 0;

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
    const scope = addressFilter?.value || "all";
    const visibleColumns = showsStockAddresses && scope !== "all" ? [columns[1]] : columns;
    const matchesAddress = row => scope === "all" || (scope === "unassigned" ? !row.location_ref : String(row.address_id) === scope);
    const scoped = records.filter(row => matchesAddress(row) && (!models || !brandFilter.value || row.brand_id === Number(brandFilter.value)));
    const shown = scoped.filter(record => visibleColumns.some(([key]) => String(cellValue(record, key) ?? "").toLocaleLowerCase().includes(query)));
    if (showsStockAddresses) root.querySelector("thead tr").innerHTML = `${visibleColumns.map(([, label]) => `<th scope="col">${label}</th>`).join("")}<th scope="col" class="registry-actions">${t("Actions", "Toiminnot")}</th>`;
    tableBody.innerHTML = shown.map(row => `<tr>${visibleColumns.map(([key, label]) => {
      const value = cellValue(row, key);
      const empty = value == null || value === "";
      return `<td data-label="${escapeHtml(label)}"${empty ? " data-empty" : ""}><span>${escapeHtml(empty ? "–" : value)}</span></td>`;
    }).join("")}<td class="registry-row-actions">
      <button type="button" class="registry-button" data-edit="${escapeHtml(row.id)}" aria-label="${openLabel} ${escapeHtml(row.name)}">${openLabel}</button>
      ${removeInList ? `<button type="button" class="registry-button danger-action" data-remove="${escapeHtml(row.id)}" aria-label="${t("Remove", "Poista")} ${escapeHtml(row.name)}">${t("Remove", "Poista")}</button>` : ""}
    </td></tr>`).join("");
    status.textContent = shown.length ? `${shown.length} / ${scoped.length}` : t("No records to display.", "Ei näytettäviä tietueita.");
  }

  async function loadRecords() {
    if (loading) return;
    loading = true;
    retry.hidden = true;
    add.disabled = true;
    status.textContent = t("Loading…", "Ladataan…");
    try {
      const [rows, types, addressRows, addressGroups] = await Promise.all([
        api(fleetKind ? "/api/fleet/lookups" : path),
        usesTypes ? api(registryTypesPath) : [],
        showsStockAddresses ? api("/api/settings/addresses") : [],
        showsAddressGroups ? api("/api/settings/address-groups") : [],
      ]);
      records = fleetKind ? rows[fleetKind] : rows;
      if (fleetKind) state.fleetLookups = rows;
      if (models) brandFilter.innerHTML = fleetOptions(rows.brands, brandFilter.value, "id", t("Choose a brand", "Valitse merkki"));
      groups = addressGroups;
      if (mode === "product-categories") state.productCategories = rows;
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
      add.disabled = models && !brandFilter.value;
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
      <dl class="settings-facts"><dt>1NT-ID</dt><dd>9008-${escapeHtml(record.id)}</dd>
        <dt>${addressLabel}</dt><dd>${escapeHtml(addressText)}</dd></dl>
      <div class="registry-form-actions">
        <button type="button" class="registry-button registry-primary" data-stock-edit>${t("Edit", "Muokkaa")}</button>
        <button type="button" class="registry-button" data-stock-back>${t("Back to list", "Takaisin luetteloon")}</button>
      </div>
      <h4>${t("Stock items", "Varastossa olevat tuotteet")}</h4>
      ${items.length ? `<ul>${items.map(item => `<li>${escapeHtml(item.product_name)} · 2008-${escapeHtml(item.id)}</li>`).join("")}</ul>`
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
        <small>${escapeHtml(task.legacy_created ?? trackedTime(task.created_at))}</small>
      </li>`).join("");
      historyStatus.textContent = tasks.length ? "" : t("No tasks in this group yet.", "Tässä ryhmässä ei ole vielä tehtäviä.");
    } catch {
      if (request !== historyRequest) return;
      historyStatus.textContent = t("Could not load tasks.", "Tehtäviä ei voitu ladata.");
      historyRetry.hidden = false;
    }
  }

  function openEditor(record) {
    editingId = record?.id ?? null;
    if (remove) remove.hidden = editingId === null || Boolean(record?.is_default);
    heading.textContent = record ? (showsTaskHistory ? record.name : `${t("Edit", "Muokkaa")} · ${record.name}`) : addLabel;
    if (mode === "product-categories") {
      const select = form.elements.parent_id;
      const choices = records.filter(row => row.id !== editingId);
      select.replaceChildren(select.options[0], ...choices.map(row => new Option(row.name, row.id)));
    }
    for (const [key] of fields) form.elements[key].value = record?.[key] ?? (key === "unit" ? "l" : "");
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
    } else {
      form.elements[fields[0][0]].focus();
    }
  }

  function closeEditor() {
    historyRequest++;
    form.hidden = true;
    list.hidden = false;
    editingId = null;
  }

  back.onclick = event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (returnMode) switchView("products", returnMode);
    else switchView("settings");
  };
  add.onclick = () => openEditor();
  filter.oninput = drawRows;
  if (brandFilter) brandFilter.onchange = () => { add.disabled = !brandFilter.value; drawRows(); };
  if (addressFilter) addressFilter.onchange = drawRows;
  retry.onclick = loadRecords;
  if (historyRetry) historyRetry.onclick = loadTaskHistory;
  function refreshRecords() {
    if (loading) registryRefreshPending = true;
    else loadRecords();
  }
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
    submit.disabled = busy;
    cancel.disabled = busy;
    if (remove) remove.disabled = busy;
  }

  function refreshRelatedViews() {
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

  tableBody.onclick = event => {
    const button = event.target.closest("[data-edit], [data-remove]");
    if (!button || loading || (add.disabled && !models)) return;
    const record = records.find(row => String(row.id) === (button.dataset.edit ?? button.dataset.remove));
    if (!record) return;
    if (button.dataset.edit) {
      if (showsStockAddresses) openStockDetail(record);
      else openEditor(record);
      return;
    }
    removeRecord(record);
  };

  async function removeRecord(record) {
    if (!record || add.disabled) return;
    const confirmation = mode === "task-groups"
      ? t(`Remove “${record.name}”? Its tasks will move to the default group.`, `Poistetaanko ”${record.name}”? Tehtävät siirretään oletusryhmään.`)
      : t(`Remove “${record.name}”?`, `Poistetaanko ”${record.name}”?`);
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
    if (submit.disabled || (add.disabled && editingId == null)) return;
    const formData = new FormData(form);
    const data = Object.fromEntries([...formData].map(([key, value]) => [key, value.trim() || null]));
    if (models) data.brand_id = records.find(row => row.id === editingId)?.brand_id ?? Number(brandFilter.value);
    if (showsAddressGroups) data.group_ids = formData.getAll("group_ids").map(Number);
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
        const fallback = fleetKind || mode === "product-categories" ? error.message : t("Could not save. Check the fields and try again.", "Tallennus epäonnistui. Tarkista kentät ja yritä uudelleen.");
        const message = showsStockAddresses && error.message === "A stock location with this name already exists."
          ? t("This address already has a stock location with this name.", "Tälle osoitteelle on jo tallennettu samanniminen varastopaikka.")
          : errorText(error, fallback);
        showNotice(message, "error");
      }
    } finally {
      setEditorBusy(false);
    }
  };
  loadRecords();
}

function renderSearch() {
  const t = settingsText;
  contentGrid.innerHTML = `<section class="panel"><h2>${t("Search & lookup", "Haku")}</h2><p class="muted">${t("Look up a barcode, product code, 1NT-ID or legacy ID.", "Hae viivakoodilla, tuotekoodilla, 1NT-ID:llä tai vanhalla tunnuksella.")}</p><form class="search-box" id="lookup-form"><label>${t("1NT-ID or other identifier", "1NT-ID tai muu tunnus")}<input id="search-value" name="value" placeholder="${t("6410380060282 or 9001-1", "6410380060282 tai 9001-1")}" value="${escapeHtml(state.lookupQuery)}" required></label><button type="submit">${t("Search", "Hae")}</button></form><div id="lookup-result"></div></section>`;
  const output = contentGrid.querySelector("#lookup-result");
  document.querySelector("#lookup-form").addEventListener("submit", async (event) => {
    event.preventDefault(); const value = new FormData(event.currentTarget).get("value");
    state.lookupQuery = barcodeQuery(String(value || "").trim());
    try {
      const result = await api(`/api/lookup/${encodeURIComponent(state.lookupQuery)}`);
      const response = JSON.stringify(result, null, 2);
      if (result.found && /^\d{4}-\d+$/.test(result.target?.ref)) {
        const { ref, title } = result.target;
        output.innerHTML = `<p><strong>1NT-ID ${escapeHtml(ref)}</strong>${title ? ` · ${escapeHtml(title)}` : ""}</p>
          <details><summary>${t("API response", "API-vastaus")}</summary><pre>${escapeHtml(response)}</pre></details>`;
      } else {
        output.textContent = response;
      }
    } catch (error) {
      showNotice(t("Search failed.", "Haku epäonnistui."), "error");
    }
  });
}

function renderData() {
  contentGrid.innerHTML = `<section class="panel data-landing-empty"><h2>Data</h2><p class="muted">Additional data areas can be added here later.</p></section>`;
}

function renderFinance() {
  contentGrid.innerHTML = `<section class="finance-coming panel"><p class="eyebrow">FICO · PERSONAL FINANCE</p><h2>Finance workspace</h2><p class="muted">This area is part of the 1ntdb plan. Its overview, transactions, budgets and receipt bank will use the same event records and account rules.</p><div class="finance-coming-grid"><article><strong>Transactions</strong><span>Income, expenses and account transfers</span></article><article><strong>Budgets</strong><span>Planned amounts and actual totals</span></article><article><strong>Receipts</strong><span>Documents linked to finance events</span></article></div><p class="finance-note">This preview does not create or change financial records.</p></section>`;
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
          <small>${escapeHtml(task.legacy_created ?? trackedTime(task.created_at))}</small></li>`;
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

function renderLogger(kind = "main") {
  if (kind === "note") { showNotice("Note entry is not available in this version."); return; }
  if (kind === "task") {
    renderTaskList();
    return;
  }
  if (kind === "list") {
    contentGrid.innerHTML = `<section class="panel"><h2>List</h2><form id="list-form" class="inline-entry"><input name="line" placeholder="Add a line" required><button type="submit">Add line</button></form><table class="data-table"><thead><tr><th>Added</th><th>Entry</th></tr></thead><tbody id="list-rows"></tbody></table></section>`;
    const rows = JSON.parse(localStorage.getItem("1ntdb-lists") || "[]");
    const draw = () => { document.querySelector("#list-rows").innerHTML = rows.map((row) => `<tr><td>${escapeHtml(row.created)}</td><td>${escapeHtml(row.text)}</td></tr>`).join("") || `<tr><td colspan="2">No list entries yet.</td></tr>`; };
    draw();
    document.querySelector("#list-form").addEventListener("submit", (event) => { event.preventDefault(); rows.unshift({ text: new FormData(event.currentTarget).get("line").trim(), created: new Date().toLocaleString("fi-FI") }); localStorage.setItem("1ntdb-lists", JSON.stringify(rows)); draw(); event.currentTarget.reset(); });
    return;
  }
  contentGrid.innerHTML = `<section class="panel"><h2>Main</h2><form id="logger-form" class="journal-box"><label>Group<input name="group" placeholder="Event group"></label><label>Target<input name="target" placeholder="Enter id or group"></label><label>Destination<input name="destination" placeholder="Enter id or group"></label><label>Event<textarea name="event" required></textarea></label><p class="logger-datetime">${new Date().toLocaleString("fi-FI")}</p><button type="submit">Save event</button></form><div id="logger-history"></div></section>`;
  const showHistory = () => {
    const items = JSON.parse(localStorage.getItem("1ntdb-logger") || "[]");
    document.querySelector("#logger-history").innerHTML = `<h3>Recent events</h3>${items.slice(0, 10).map((item) => `<p><b>${escapeHtml(item.created)}</b> — ${escapeHtml(item.event)}</p>`).join("") || `<p>No events yet.</p>`}`;
  };
  showHistory();
  document.querySelector("#logger-form").addEventListener("submit", (event) => {
    event.preventDefault(); const data = Object.fromEntries(new FormData(event.currentTarget));
    const items = JSON.parse(localStorage.getItem("1ntdb-logger") || "[]"); items.unshift({ ...data, created: new Date().toLocaleString("fi-FI") });
    localStorage.setItem("1ntdb-logger", JSON.stringify(items)); showHistory(); event.currentTarget.reset(); showNotice("Event saved on this device.", "success");
  });
}

function render() {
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
  if (activeTab.content) {
    contentGrid.replaceChildren(activeTab.content);
    activeTab.content = null;
  } else if (state.view === "menu") renderAreaMenu(state.menuGroup);
  else if (state.view === "data") renderData();
  else if (["products", "prvex"].includes(state.view)) renderProducts();
  else if (state.view === "fleet") renderFleet();
  else if (state.view === "settings") renderSettings();
  else if (state.view === "registry") renderRegistry(state.registryMode);
  else if (state.view === "notebook") renderNotebook(state.notebookMode);
  else if (state.view === "search") renderSearch();
  else if (state.view === "logger") renderLogger(state.loggerMode || "main");
  else if (state.view === "timtra") renderTimtra();
  else if (state.view === "finance") renderFinance();
  else renderDashboard();
  activeTab.view = state.view;
  activeTab.mode = workspaceModeFor(state.view);
  activeTab.label = activeTab.view === "menu" ? `${activeTab.mode} menu` : workspaceLabel(activeTab.view, activeTab.mode);
  activeTab.snapshot = Object.fromEntries(workspaceSnapshotKeys.map(key => [key, state[key]]));
  enhanceTableFilters();
  renderSplitPane();
}

function workspaceLabel(view, mode) {
  if (view === "registry") return registryTitle(mode);
  if (view === "notebook") return settingsText("Notebook", "Muistikirjat");
  if (view === "fleet" && mode === "home") return settingsText("Fleet menu", "FLEET-valikko");
  if (view === "fleet" && mode === "fuel-prices") return settingsText("Fuel prices", "Polttoainehinnat");
  if (view === "fleet" && mode === "odometer") return settingsText("Update odometer", "Päivitä kilometrit");
  if (view === "fleet" && mode === "vin-new") return settingsText("Add VIN record", "Lisää VIN-tietue");
  const selected = state.vehicles.find(vehicle => vehicle.id === state.selectedVehicleId);
  const labels = { dashboard: "Home", fleet: mode === "fuel" ? "Add refueling" : mode === "fuel-log" ? "Refuelings" : mode === "database" ? "Vehicles" : mode === "vehicle-detail" ? (selected?.registration_number || "Vehicle details") : mode === "vin" ? "VIN database" : mode === "new" ? "Vehicle form" : "Fleet", products: mode === "catalog" ? "Catalog" : mode === "inventory" ? "Inventory" : "PDB", prvex: mode === "catalog" ? "Product catalog" : mode === "inventory" ? "Product inventory" : "Prvex", logger: mode === "task" ? "Tasks" : "Logger", timtra: "Timtra", finance: "Finance", search: "Search", settings: "Settings", data: "Data" };
  return labels[view] || views[view]?.title || view;
}

function renderAreaMenu(groupName) {
  let items = directoryGroups.find(([group]) => group === groupName)?.[1] || [];
  if (groupName === "Projects") items = [["Projects", null, "planned"], ["Add-ons", null, "planned"]];
  viewCode.textContent = groupName.toUpperCase();
  viewTitle.textContent = `${groupName} menu`;
  quickActions.innerHTML = "";
  contentGrid.innerHTML = `<section class="area-menu-grid">${items.map(([label, target, mode]) => `<button type="button" class="area-menu-tile${mode === "planned" || !target ? " planned" : ""}" data-menu-target="${escapeHtml(target || "")}" data-menu-mode="${escapeHtml(mode === "planned" ? "" : mode || "")}" data-menu-label="${escapeHtml(label)}"><span>${escapeHtml(label)}</span>${mode === "planned" || !target ? "<small>Coming later</small>" : "<small>Open</small>"}</button>`).join("")}</section>`;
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
    const exact = state.products.find(product => String(product.identifier || "") === state.lookupQuery || String(product.public_id || "") === state.lookupQuery);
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
    if (!exact && query) api(`/api/products/${encodeURIComponent(query)}`).then(result => {
      if (state.view !== "prvex" || state.productsMode !== "overview" || state.prvexQuery !== query || state.selectedPrvexProductId) return;
      if (result.found) state.selectedPrvexProductId = result.product.id;
      else if (scanFormat || scannedIdentifierType(query) !== "other") state.scannedProduct = {identifier: query, type: scannedIdentifierType(query, scanFormat)};
      render();
    }).catch(error => showNotice(error.message, "error"));
    return;
  }
  switchView("search");
  const lookupForm = document.querySelector("#lookup-form");
  if (state.lookupQuery && lookupForm) lookupForm.requestSubmit();
  else document.querySelector("#search-value")?.focus();
});
document.querySelector("#global-search-form button").addEventListener("click", event => {
  const form = document.querySelector("#global-search-form");
  if (document.body.classList.contains("prvex-mode") && window.matchMedia("(max-width: 520px)").matches && !form.classList.contains("search-open")) {
    event.preventDefault();
    form.classList.add("search-open");
    document.querySelector("#global-search-input").focus();
  }
});
document.querySelector("#prvex-scanner").addEventListener("click", async () => {
  if (!navigator.mediaDevices?.getUserMedia || !("BarcodeDetector" in window)) {
    showNotice("Barcode scanning is not supported by this browser. Enter the barcode in search.", "info");
    return;
  }
  const dialog = document.createElement("dialog");
  dialog.className = "prvex-scan-dialog";
  dialog.innerHTML = `<form method="dialog"><button class="scan-close" aria-label="Close">×</button></form><h2>Scan barcode</h2><video autoplay playsinline></video><p>Point the camera at a product barcode.</p>`;
  document.body.append(dialog);
  const video = dialog.querySelector("video");
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } } });
    video.srcObject = stream;
    dialog.showModal();
    const detector = new BarcodeDetector();
    const scan = async () => {
      if (!dialog.open) return;
      const codes = await detector.detect(video).catch(() => []);
      if (!dialog.open) return;
      const code = codes.find(item => item.rawValue?.trim());
      if (code) {
        const input = document.querySelector("#global-search-input");
        input.value = code.rawValue;
        dialog.close();
        const searchForm = document.querySelector("#global-search-form");
        searchForm.dataset.scanFormat = code.format || "unknown";
        searchForm.requestSubmit();
      } else requestAnimationFrame(scan);
    };
    dialog.addEventListener("close", () => { stream?.getTracks().forEach(track => track.stop()); dialog.remove(); }, { once: true });
    video.addEventListener("playing", scan, { once: true });
  } catch (error) {
    stream?.getTracks().forEach(track => track.stop());
    dialog.remove();
    showNotice(`Could not start camera: ${error.message}`, "error");
  }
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
document.querySelector("#quick-capture-form").addEventListener("submit", event => {
  event.preventDefault();
  const text = document.querySelector("#quick-capture-text").value.trim();
  if (!text) return;
  const captures = JSON.parse(localStorage.getItem("1ntdb-logger") || "[]");
  captures.unshift({ group: "Quick capture", event: text, created: new Date().toLocaleString("fi-FI") });
  localStorage.setItem("1ntdb-logger", JSON.stringify(captures.slice(0, 100)));
  event.currentTarget.reset(); quickCaptureDialog.close();
  showNotice("Quick capture saved on this device.", "success");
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
  const since = state.authenticatedAt ? new Date(state.authenticatedAt).toLocaleString(t("en", "fi")) : t("this session", "tämä istunto");
  document.querySelector("#session-button-label").textContent = state.username ? t("Log out", "Kirjaudu ulos") : "Log in";
  loginStatus.textContent = state.username ? `${t("Logged in as", "Kirjautunut nimellä")} ${displayName} · ${since}` : "Not logged in";
}
sessionButton.addEventListener("click", () => {
  closeMobileMenu();
  closeDirectory();
  localStorage.removeItem("1ntdb-access-token"); sessionStorage.removeItem("1ntdb-access-token");
  state.accessToken = "";
  state.username = "";
  state.profile = null;
  state.taskGroupId = null;
  const accountView = (view, mode) => ["settings", "registry"].includes(view) || (view === "logger" && mode === "task");
  state.openWorkspaces.filter(tab => accountView(tab.view, tab.mode)).forEach(tab => {
    tab.content = null;
    delete tab.completedInTaskWindow;
  });
  if (accountView(state.view, state.loggerMode)) contentGrid.replaceChildren();
  state.authenticatedAt = null;
  document.body.classList.remove("prvex-mode");
  document.querySelector("#login-screen").hidden = false;
  document.querySelector(".app-shell").hidden = true;
  updateSessionButton();
});
document.querySelector("#directory-toggle").addEventListener("click", () => directory.classList.contains("open") ? closeDirectory() : openDirectory());
document.querySelector("#directory-close").addEventListener("click", closeDirectory);
document.querySelector("#directory-backdrop").addEventListener("click", closeDirectory);
directoryFilter.addEventListener("input", () => {
  const query = directoryFilter.value.trim().toLocaleLowerCase();
  directoryItems.querySelectorAll(".directory-group").forEach(group => {
    const item = group.querySelector("[data-directory-group]");
    group.hidden = !(item.textContent.toLocaleLowerCase().includes(query) || item.dataset.searchText.toLocaleLowerCase().includes(query));
  });
});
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
window.setInterval(() => {
  const clock = document.querySelector("#timtra-clock");
  if (clock) clock.innerHTML = timtraClockText();
}, 15000);

const path = window.location.pathname.replace(/^\//, "");
const registryPath = path.match(/^settings\/(addresses|contacts|registry-types|stock-locations|product-categories|task-groups|note-books|fleet-(?:types|brands|models|body-types|energy-sources))$/)?.[1];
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

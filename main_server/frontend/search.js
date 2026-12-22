// Portal search uses the same workspace destinations as the application menus.
let portalSearchRequest = 0;

function searchKind(target) {
  const t = settingsText;
  return {
    "work.note_books": t("Notebook", "Muistikirja"),
    "work.note_pages": t("Page", "Sivu"),
    "fleet.vehicles": t("Vehicle", "Ajoneuvo"),
    "products.products": t("Product", "Tuote"),
    "products.stock_items": t("Inventory", "Varasto"),
    "products.stock_locations": t("Stock location", "Varastopaikka"),
    "main.contacts": t("Contact", "Yhteystieto"),
    "main.locations": t("Address", "Osoite"),
  }[target.database + "." + target.table];
}

async function openSearchTarget(target, current) {
  const { table, id, navigation } = target;
  if (navigation?.surface === "portal" && !navigation.requires && navigation.action === "open" &&
      ["map", "dashboard", "calendar", "menu", "notebook", "fleet", "products", "settings", "registry", "search", "logger", "finance", "data", "timtra"].includes(navigation.workspace)) {
    switchView(navigation.workspace, navigation.mode);
    return true;
  }
  if (!searchKind(target) || !Number.isSafeInteger(id) || id < 1) return false;
  if (table === "note_books") {
    switchView("notebook", String(id));
  } else if (table === "note_pages") {
    if (!Number.isSafeInteger(target.book_id)) return false;
    switchView("notebook", target.book_id + "/" + id);
  } else if (["contacts", "locations", "stock_locations"].includes(table)) {
    const mode = { contacts: "contacts", locations: "addresses", stock_locations: "stock-locations" }[table];
    switchView("registry", mode, { recordId: id });
  } else {
    const [key, path] = {
      vehicles: ["vehicles", "/api/fleet/vehicles"],
      products: ["products", "/api/products"],
      stock_items: ["stock", "/api/stock"],
    }[table];
    if (!state[key].some(item => item.id === id)) {
      const records = await api(path);
      if (!current()) return false;
      state[key] = records;
      if (!records.some(item => item.id === id)) throw new Error("Missing record");
    }
    if (table === "vehicles") switchView("fleet", "vehicle-detail", { vehicleId: id });
    else if (table === "products") switchView("products", "catalog", { recordId: id });
    else switchView("products", "inventory", { stockId: id });
  }
  return true;
}

function renderSearch() {
  const t = settingsText;
  contentGrid.innerHTML = '<section class="portal-search"><h2>' + t("Search", "Haku") +
    '</h2><form id="lookup-form"><input type="search" id="search-value" name="value" maxlength="160" autocomplete="off" ' +
    'aria-label="' + t("Search", "Haku") + '" placeholder="' +
    t("Name, text, barcode or 1NT-ID", "Nimi, teksti, viivakoodi tai 1NT-ID") + '">' +
    '<button class="registry-button" type="submit">' + t("Search", "Hae") + '</button></form>' +
    '<p role="status"></p><div id="lookup-result"></div></section>';
  const form = contentGrid.querySelector("#lookup-form");
  form.elements.value.value = state.lookupQuery;
  form.onsubmit = event => {
    event.preventDefault();
    runPortalSearch(form.elements.value.value);
  };
  searchHint();
}

function searchHint() {
  contentGrid.querySelector(".portal-search [role=status]").textContent = settingsText(
    "Enter a 1NT-ID to open a record, or search for words in any order.",
    "Avaa tietue 1NT-ID:llä tai hae sanoilla missä järjestyksessä tahansa.");
}

function searchPanel(query) {
  if (state.view !== "search" || !contentGrid.querySelector(".portal-search")) switchView("search");
  const panel = contentGrid.querySelector(".portal-search");
  if (!panel) return null;
  const input = panel.querySelector("input");
  input.value = query;
  const output = panel.querySelector("#lookup-result");
  output.replaceChildren();
  return { input, output, status: panel.querySelector("[role=status]") };
}

function showSearchMatches(panel, data) {
  const t = settingsText;
  const count = data.results.length;
  panel.status.textContent = !count ? t("No matches. Try fewer words.", "Ei osumia. Kokeile vähemmän hakusanoja.")
    : data.has_more ? t("Top " + count + " matches. Refine your search to see others.", "Parhaat " + count + " osumaa. Rajaa hakua nähdäksesi muut.")
    : t("Matches", "Osumia") + " · " + count;
  for (const hit of data.results) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "portal-match";
    button.innerHTML = '<span class="match-kind">' + escapeHtml(searchKind(hit)) + '</span>' +
      '<span><strong>' + escapeHtml(hit.title) + '</strong>' +
      (hit.detail ? '<small>' + escapeHtml(hit.detail) + '</small>' : '') + '</span>' +
      '<span class="match-ref">' + escapeHtml(hit.ref) + '</span><span aria-hidden="true">›</span>';
    button.onclick = async () => {
      const current = () => contentGrid.contains(button);
      button.disabled = true;
      try {
        await openSearchTarget(hit, current);
      } catch {
        if (current()) panel.status.textContent = t("Could not open record.", "Tietuetta ei voitu avata.");
      } finally {
        button.disabled = false;
      }
    };
    panel.output.append(button);
  }
}

async function runPortalSearch(value, format) {
  const kind = ["plate", "vin", "serial"].includes(format) ? format : null;
  const t = settingsText;
  const query = kind ? value.trim() : barcodeQuery(value.trim());
  const request = ++portalSearchRequest;
  const token = state.accessToken;
  state.lookupQuery = query;
  document.querySelector("#global-search-input").value = query;
  const reference = /^\d{1,4}-\d+$/.test(query);
  const identifier = !kind && (reference || /^\d{8,14}$/.test(query));
  let panel = null;
  if (!identifier || query.length > 160) {
    panel = searchPanel(query);
    if (!panel) return;
    if (!query) { searchHint(); panel.input.focus(); return; }
    if (query.length > 160) {
      panel.status.textContent = t("Use up to 160 characters.", "Käytä enintään 160 merkkiä.");
      return;
    }
  }
  const tab = state.activeWorkspaceId;
  const view = state.view;
  const latest = () => request === portalSearchRequest && token === state.accessToken;
  const current = () => latest() && state.activeWorkspaceId === tab && state.view === view;
  try {
    if (identifier) {
      const result = await api("/api/lookup", { method: "POST", body: JSON.stringify({ query }) });
      if (!current()) return;
      if (result.found && await openSearchTarget(result.target, current)) return;
      if (!current()) return;
      if (reference || result.found) {
        panel = searchPanel(query);
        if (!panel) return;
        panel.status.textContent = result.found
          ? [result.target.ref, result.target.title, t("No direct view available.", "Suoraa näkymää ei ole saatavilla.")].filter(Boolean).join(" · ")
          : t("No record found for this ID.", "Tunnuksella ei löytynyt tietuetta.");
        return;
      }
    }
    // Keep free text out of URL histories and access logs.
    if (panel) panel.status.textContent = t("Searching…", "Haetaan…");
    const data = await api(kind ? "/api/search?kind=" + kind : "/api/search", { method: "POST", body: JSON.stringify({ query }) });
    if (kind && current() && !data.has_more && data.results.length === 1) {
      if (await openSearchTarget(data.results[0], current)) return;
    }
    // A cached search tab may finish rendering, but must never take focus back.
    if (!latest() || (!panel && !current())) return;
    panel ??= searchPanel(query);
    if (panel) showSearchMatches(panel, data);
    if (panel && kind && !data.results.length) {
      panel.status.textContent = t("No exact match. Check the identifier or try a general search.",
        "Ei täsmällistä osumaa. Tarkista tunniste tai kokeile yleishakua.");
    }
  } catch {
    if (!latest() || (!panel && !current())) return;
    panel ??= searchPanel(query);
    if (panel) panel.status.textContent = t("Search failed. Try again.", "Haku epäonnistui. Yritä uudelleen.");
  }
}

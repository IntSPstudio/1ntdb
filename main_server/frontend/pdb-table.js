// The same column keys drive rendering, filtering and per-favorite settings.
function pdbColumns(inventory, layout = []) {
  const t = settingsText;
  const definitions = [
    ["reference", "1NT-ID", 112],
    ["name", t("Product", "Tuote"), 230],
    ...(inventory ? [["product_ref", t("Product 1NT-ID", "Tuotteen 1NT-ID"), 140]] : []),
    ["brand", t("Brand", "Tuotemerkki"), 140, !inventory],
    ["category", t("Category", "Kategoria"), 170, !inventory],
    ["identifier", t("Identifier", "Tunniste"), 165, !inventory],
    ["quantity", t("Quantity", "Määrä"), 110],
    ...(inventory ? [
      ["weight", t("Weight", "Paino"), 110],
      ["location", t("Location", "Sijainti"), 180],
      ["expiry_date", t("Expiry date", "Viimeinen käyttöpäivä"), 145, false],
    ] : []),
  ];
  const defaults = definitions.map(([key, label, width, visible = true]) => ({key, label, width, visible}));
  const ordered = [];
  for (const saved of layout) {
    const index = defaults.findIndex(column => column.key === saved.key);
    if (index >= 0) ordered.push({...defaults.splice(index, 1)[0], ...saved});
  }
  return ordered.concat(defaults);
}

function pdbGroups(inventory, filters) {
  const products = new Map(state.products.map(product => [product.id, product]));
  const locations = new Map(state.stockLocations.map(row => [row.id, row]));
  const groupBy = inventory && filters.grouping !== "none"
    ? inventoryGroupBy(locations, filters.address, filters.grouping === "category") : null;
  const groups = new Map();
  const measure = (value, unit) => value == null ? "" : [value, unit].filter(Boolean).join(" ");
  for (const item of inventory ? state.stock : state.products) {
    if (inventory && filters.address && String(locations.get(item.stock_location_id)?.address_id) !== filters.address) continue;
    const product = inventory ? products.get(item.product_id) || {} : item;
    const [key, label] = groupBy ? groupBy(item) : ["", ""];
    if (!groups.has(key)) groups.set(key, {label, rows: []});
    const quantity = inventory ? item.current_quantity : item.qty_value;
    const cells = {
      reference: inventory ? item.public_ref : product.public_id,
      name: inventory ? item.product_name : product.name,
      product_ref: item.product_ref || product.public_id,
      brand: product.brand, category: categoryLabels(pdbClassification(product, inventory ? item : null)),
      identifier: visibleIdentifier(product),
      quantity: measure(quantity, quantityUnitLabel(inventory ? item.quantity_unit : item.unit_symbol)),
      weight: item.weight_tracking ? measure(item.measured_weight, item.weight_unit) : "",
      location: inventory ? stockItemLocation(item) : "",
      expiry_date: item.expiry_date,
    };
    const sortValue = filters.sort_key === "quantity" ? quantity :
      filters.sort_key === "weight" ? (item.weight_tracking ? item.measured_weight : null) : cells[filters.sort_key || "name"];
    groups.get(key).rows.push({id:item.id, cells, sortValue});
  }
  const collator = new Intl.Collator(undefined, {numeric:true, sensitivity:"base"});
  const numeric = ["quantity","weight"].includes(filters.sort_key);
  for (const {rows} of groups.values()) {
    rows.sort((a,b) => {
      const x = a.sortValue, y = b.sortValue;
      const blank = v => v == null || v === "";
      if (blank(x) || blank(y)) return Number(blank(x)) - Number(blank(y));
      return (filters.direction === "desc" ? -1 : 1) * (numeric ? Number(x) - Number(y) : collator.compare(x,y));
    });
  }
  return [...groups.values()].sort((a,b) => collator.compare(a.label,b.label));
}

function pdbTable(inventory, filters) {
  const layout = pdbColumns(inventory, filters.layout);
  const columns = layout.filter(col => col.visible);
  const hidden = layout.filter(col => !col.visible && filters.columns?.[col.key]);
  const groups = pdbGroups(inventory, filters);
  const t = settingsText;
  const actions = inventory ? 150 : 88;
  const total = columns.reduce((sum,col) => sum + col.width, 0);
  const mode = filters.width_mode || "fixed";
  const width = mode === "max" ? "100%" : mode === "content" ? "max-content" : (total + actions) + "px";
  const colWidth = col => {
    if (mode === "content") return "<col>";
    if (mode === "fixed") return `<col style="width:${col.width}px">`;
    const ratio = col.width / total;
    return `<col style="width:calc(${ratio * 100}% - ${ratio * actions}px)">`;
  };
  const headers = columns.map(({key,label}) => {
    const active = (filters.sort_key || "name") === key;
    const desc = filters.direction === "desc";
    return `<th scope="col" aria-sort="${active ? desc ? "descending" : "ascending" : "none"}">
      <button type="button" data-sort="${key}">${escapeHtml(label)} ${active ? desc ? "↓" : "↑" : "↕"}</button></th>`;
  }).join("");
  const span = columns.length + 1;
  const row = ({cells,id}) => `<tr data-row="${id}" ${hidden.map(({key}) => `data-${key}="${escapeHtml(cells[key])}"`).join(" ")}>
    ${columns.map(({key,label}) => `<td data-key="${key}" data-label="${escapeHtml(label)}">${escapeHtml(cells[key])}</td>`).join("")}
    <td data-label="Details"><button type="button" class="table-action" data-open-pdb-record="${id}">${t("Open","Avaa")}</button>
    ${inventory ? `<button type="button" class="table-action" data-edit-stock="${id}">${t("Edit","Muokkaa")}</button>` : ""}</td></tr>`;
  return `<table class="dense-data-table product-list" data-width="${mode}" style="--pdb-width:${width};--pdb-min:${columns.length * 82 + actions}px">
    <colgroup>${columns.map(colWidth).join("")}<col style="width:${actions}px"></colgroup>
    <thead><tr>${headers}<th>${t("Details","Tiedot")}</th></tr></thead>
    ${groups.map(group => `<tbody>${group.label ? `<tr class="portal-inventory-group"><th scope="rowgroup" colspan="${span}">${escapeHtml(group.label)}</th></tr>` : ""}
      ${group.rows.map(row).join("")}</tbody>`).join("")}
    <tbody data-empty hidden><tr><td colspan="${span}">${t("No matching rows.", "Ei vastaavia rivejä.")}</td></tr></tbody>
  </table>`;
}

function renderPdbList(inventory) {
  const t = settingsText;
  const tab = state.openWorkspaces.find(item => item.id === state.activeWorkspaceId);
  const favorite = favoritesFor(inventory ? 1110 : 1101).find(item => item.id === tab.favoriteId);
  const filters = tab.catalogFilters || {};
  const title = favorite?.name || (inventory ? t("My inventory","Oma varasto") : t("Product catalog","Tuotekatalogi"));
  return `<section class="panel fleet-list-view pdb-list ${filters.layout?.length || filters.width_mode === "max" ? "pdb-custom" : ""}">
    <div class="fleet-list-heading"><button type="button" class="table-action" data-products-launch="overview">${t("Back to PDB","Takaisin PDB:hen")}</button>
      <h2>${escapeHtml(title)}</h2>
      <button type="button" class="table-action" data-refresh>↻ ${t("Refresh","Päivitä")}</button>
      <button type="button" class="table-action pdb-tools-toggle" aria-expanded="false" aria-controls="pdb-tools">${t("Tools and filters","Työkalut ja suodattimet")} ▾</button>
    </div>
    ${inventory ? `<dialog class="station-price-dialog" id="edit-stock-dialog"><h2>${t("Edit inventory item","Muokkaa varastotuotetta")}</h2>${stockFormMarkup(true)}</dialog>` : ""}
    <div id="pdb-tools">
      <div class="form-actions">
        <button type="button" class="table-action" data-save-favorite ${state.favoritesUnavailable ? "disabled" : ""}>${t("Save as favorite","Tallenna suosikiksi")}</button>
        <button type="button" class="table-action" data-columns>${t("Columns and sorting","Sarakkeet ja lajittelu")}</button>
        ${inventory ? `<button type="button" class="table-action" data-cell-editor>${t("Edit cells","Muokkaa soluja")}</button>` : ""}
        ${inventory ? `<button type="button" class="table-action" id="pdb-add-inventory">${t("＋ Add item","＋ Lisää tuote")}</button>` :
          `<button type="button" class="table-action" id="pdb-add-product">${t("＋ Add product","＋ Lisää tuote")}</button>
          <button type="button" class="table-action" data-products-launch="categories">${registryTitle("product-categories")}</button>
          <button type="button" class="table-action" data-products-launch="prices">${t("Price history","Hintahistoria")}</button>`}
      </div>
      ${inventory ? `<div class="portal-inventory-controls">${inventoryAddressSelect("portal-address", filters.address)}
        ${inventoryGroupingSelect("portal-grouping", filters.grouping)}</div>` : ""}
      ${catalogFilters()}
    </div>
    <div class="fleet-table-scroll">${pdbTable(inventory, filters)}</div>
  </section>`;
}

// Work on a copy so cancelling or switching tabs never mutates a saved favorite.
function editPdbColumns(tab, inventory) {
  const t = settingsText;
  const dialog = favoriteDialog(t("Columns and sorting", "Sarakkeet ja lajittelu"));
  const filters = tab.catalogFilters;
  const favorite = favoritesFor(inventory ? 1110 : 1101).find(item => item.id === tab.favoriteId);
  const columns = pdbColumns(inventory, filters.layout);
  dialog.classList.add("pdb-columns-dialog");
  dialog.querySelector("[data-body]").innerHTML = `<form class="editor-form">
    <div class="pdb-sort">
      <label>${t("Sort by","Lajittele")}<select name="sortKey">
        ${columns.map(col => `<option value="${col.key}">${escapeHtml(col.label)}</option>`).join("")}</select></label>
      <label>${t("Direction","Suunta")}<select name="direction">
        <option value="asc">${t("Ascending","Nouseva")}</option><option value="desc">${t("Descending","Laskeva")}</option></select></label>
    </div>
    <div class="pdb-sizing">
      <button type="button" class="table-action" data-default>${t("Defaults","Oletukset")}</button>
      <button type="button" class="table-action" data-mode="fixed">${t("Fixed (px)","Kiinteä (px)")}</button>
      <button type="button" class="table-action" data-mode="max">Max</button>
    </div>
    <p data-hint></p>
    <div class="pdb-option-heading"><span>${t("Visible columns","Näkyvät sarakkeet")}</span><span data-width-title></span><span>${t("Order","Järjestys")}</span></div>
    <div data-options></div>
    <div class="form-actions">
      <button class="table-action" type="submit">${t("Apply","Käytä")}</button>
      ${favorite ? `<button class="table-action" type="submit" value="save">${t("Update favorite","Päivitä suosikki")}</button>` : ""}</div>
  </form>`;
  const form = dialog.querySelector("form");
  const list = form.querySelector("[data-options]");
  let mode = filters.width_mode || "fixed";
  function showShares() {
    const rows = [...list.children];
    const weights = rows.map(row => row.querySelector("[type=checkbox]").checked
      ? Number(row.querySelector("[type=number]").value) : 0);
    const total = weights.reduce((sum, value) => sum + value, 0);
    rows.forEach((row, i) => {
      row.querySelector("small").textContent = mode === "max" && weights[i] && total
        ? (100 * weights[i] / total).toFixed(1) + "%" : "";
    });
  }
  list.oninput = showShares;
  function setSizing(next) {
    mode = next;
    form.querySelectorAll("[data-mode], [data-default]").forEach(button =>
      button.setAttribute("aria-pressed", String((button.dataset.mode || "content") === mode)));
    form.querySelector("[data-hint]").textContent = mode === "content"
      ? t("Columns fit their contents.", "Leveys sovitetaan tekstiin.")
      : mode === "max" ? t("Fill the available space in proportion to these values.", "Tila jaetaan sarakkeille lukujen suhteessa.")
      : t("Widths stay fixed in pixels.", "Leveydet pysyvät samoina pikseleinä.");
    form.querySelector("[data-width-title]").textContent = mode === "max" ? t("Ratio","Suhde") : mode === "fixed" ? "px" : "Auto";
    list.querySelectorAll("input[type=number]").forEach(field => {
      field.disabled = mode === "content";
      field.style.visibility = field.disabled ? "hidden" : "";
      field.setAttribute("aria-label", field.parentElement.querySelector("label").textContent.trim() +
        " · " + form.querySelector("[data-width-title]").textContent);
    });
    showShares();
  }
  function populate(items, key, direction) {
    form.elements.sortKey.value = key || "name";
    form.elements.direction.value = direction || "asc";
    list.innerHTML = items.map(col => `<div data-key="${col.key}">
      <label><input type="checkbox" ${col.visible ? "checked" : ""}><span>${escapeHtml(col.label)}</span><small></small></label>
      <input type="number" min="72" max="800" required value="${col.width}" aria-label="${escapeHtml(col.label)} · px">
      <button type="button" class="table-action" data-up aria-label="${t("Move up","Siirrä ylös")} · ${escapeHtml(col.label)}">↑</button>
      <button type="button" class="table-action" data-down aria-label="${t("Move down","Siirrä alas")} · ${escapeHtml(col.label)}">↓</button>
    </div>`).join("");
  }
  populate(columns, filters.sort_key, filters.direction);
  setSizing(mode);
  form.querySelectorAll("[data-mode]").forEach(button => button.onclick = () => setSizing(button.dataset.mode));
  form.querySelector("[data-default]").onclick = () => {
    populate(pdbColumns(inventory));
    setSizing("content");
  };
  list.onclick = event => {
    const button = event.target.closest("button");
    if (!button) return;
    const row = button.parentElement;
    if (button.hasAttribute("data-up") && row.previousElementSibling) list.insertBefore(row,row.previousElementSibling);
    if (button.hasAttribute("data-down") && row.nextElementSibling) list.insertBefore(row.nextElementSibling,row);
    button.focus();
  };
  form.onsubmit = async event => {
    event.preventDefault();
    const layout = [...list.children].map(row => ({
      key: row.dataset.key, visible:row.querySelector("[type=checkbox]").checked,
      width:row.querySelector("[type=number]").valueAsNumber
    }));
    if (!layout.some(col => col.visible)) {
      dialog.querySelector("[role=alert]").textContent = t("Select at least one column.","Valitse vähintään yksi sarake.");
      return;
    }
    const defaults = pdbColumns(inventory).map(({key, visible, width}) => ({key, visible, width}));
    const next = {...filters, layout:JSON.stringify(layout) === JSON.stringify(defaults) ? [] : layout,
      sort_key:form.elements.sortKey.value, direction:form.elements.direction.value, width_mode:mode};
    if (favorite && event.submitter?.value === "save") {
      const {id, ...data} = favorite;
      if (!await changeFavorite(dialog, "PUT", id, {...data, filters:next})) return;
      showNotice(t("Favorite saved.", "Suosikki tallennettu."), "success");
    }
    tab.catalogFilters = next;
    dialog.close();
    render();
  };
  dialog.showModal();
}

async function refreshPdbList(panel, tab, inventory) {
  const session = state.accessToken;
  const [products, categories, options, stock, locations] = await Promise.all([
    api("/api/products"), api("/api/settings/product-categories/records"),
    api("/api/products/catalog/options"), inventory ? api("/api/stock") : null,
    inventory ? api("/api/stock/locations") : null,
  ]);
  if (state.accessToken !== session) return;
  state.products = products;
  state.catalogOptions = options;
  setCategoryRecords(categories);
  if (inventory) {
    state.stock = stock;
    state.stockLocations = locations;
  }
  for (const other of state.openWorkspaces) {
    if (other.content?.querySelector(".pdb-list")) other.content = null;
  }
  if (state.activeWorkspaceId !== tab.id || !panel.isConnected) return;
  const {scrollTop, scrollLeft} = panel.querySelector(".fleet-table-scroll");
  const open = panel.classList.contains("tools-open");
  render();
  if (open) contentGrid.querySelector(".pdb-tools-toggle").click();
  const scroll = contentGrid.querySelector(".fleet-table-scroll");
  scroll.scrollTop = scrollTop;
  scroll.scrollLeft = scrollLeft;
}

function bindPdbList(grid, tab, inventory) {
  const panel = grid.querySelector(".pdb-list");
  if (!panel) return;
  const toggle = panel.querySelector(".pdb-tools-toggle");
  const refresh = panel.querySelector("[data-refresh]");
  refresh.onclick = async () => {
    refresh.disabled = true;
    try { await refreshPdbList(panel, tab, inventory); }
    catch (error) { showNotice(error.message, "error"); }
    finally { refresh.disabled = false; }
  };
  if (inventory) {
    const edit = start => {
      if (start?.dataset.key === "weight" && !state.stock.find(row => row.id === Number(start.parentElement.dataset.row))?.weight_tracking) return;
      editInventoryCells(panel, tab, start);
    };
    panel.querySelector("[data-cell-editor]").onclick = () => edit();
    panel.querySelector(".product-list").ondblclick = event => {
      const cell = event.target.closest("td[data-key]");
      if (cell) edit(cell);
    };
  }
  toggle.onclick = () => toggle.setAttribute("aria-expanded", String(panel.classList.toggle("tools-open")));
  panel.querySelector("[data-columns]").onclick = () => editPdbColumns(tab,inventory);
  panel.querySelectorAll("[data-sort]").forEach(button => button.onclick = () => {
    const prev = tab.catalogFilters;
    const sort_key = button.dataset.sort;
    const direction = (prev.sort_key || "name") === sort_key && prev.direction !== "desc" ? "desc" : "asc";
    tab.catalogFilters = {...prev,sort_key,direction};
    const left = panel.querySelector(".fleet-table-scroll").scrollLeft;
    render();
    grid.querySelector(".fleet-table-scroll").scrollLeft = left;
    grid.querySelector(`[data-sort="${sort_key}"]`)?.focus({preventScroll:true});
  });
  for (const [id,key] of [["portal-address","address"],["portal-grouping","grouping"]]) {
    const select = panel.querySelector("#" + id);
    if (select) select.onchange = () => {
      tab.catalogFilters = {...tab.catalogFilters,[key]:select.value};
      render();
      if (panel.classList.contains("tools-open")) grid.querySelector(".pdb-tools-toggle").click();
      grid.querySelector("#" + id)?.focus();
    };
  }
}

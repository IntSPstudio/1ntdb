// Catalog classification, package deposits and optional nutrition facts.
// The API resolves these stable symbols to unit IDs regardless of Portal language.
function quantityUnitLabel(symbol) {
  switch (symbol?.toLowerCase()) {
    case "pcs": return settingsText("pcs", "kpl");
    case "bag": return settingsText("bag", "pussi");
    case "set": return settingsText("set", "setti");
    default: return symbol || "";
  }
}

function quantityUnitField(name, selected = "") {
  const values = new Set(state.units.map(unit => unit.symbol || unit.name));
  if (selected) values.add(selected);
  const label = settingsText("Quantity unit", "Määräyksikkö");
  return `<label>${name === "unit_symbol"
    ? `<span class="long-unit-label">${label}</span><span class="short-unit-label">${settingsText("Unit", "Yksikkö")}</span>`
    : label}<select name="${name}">
    <option value="">—</option>${[...values].map(symbol =>
      `<option value="${escapeHtml(symbol)}" ${symbol === selected ? "selected" : ""}>${escapeHtml(quantityUnitLabel(symbol))}</option>`
    ).join("")}</select></label>`;
}

function productFormError(error) {
  const message = error.message;
  if (settingsText("en", "fi") === "en") return message;
  const translations = new Map([
    ["This identifier already belongs to another product.", "Tunniste kuuluu jo toiselle tuotteelle."],
    ["This product already has an item with that serial number.", "Tuotteella on jo tämä sarjanumero varastossa."],
    ["Choose an active product class.", "Valitse käytössä oleva pääluokka."],
    ["Choose existing subcategories.", "Valitse olemassa olevat alakategoriat."],
    ["Inventory item was not found.", "Varastotuotetta ei löytynyt."],
    ["Stock location was not found.", "Varastopaikkaa ei löytynyt."],
    ["Product was not found.", "Tuotetta ei löytynyt."],
    ["Unsupported stock status.", "Valitse kelvollinen varastotuotteen tila."],
    ["Enable weight tracking in the catalog before recording weights.", "Ota painonseuranta käyttöön katalogissa ennen punnitusta."],
    ["Weight must be finite and nonnegative.", "Anna painoksi nolla tai positiivinen luku."],
    ["Weight exceeds the supported range.", "Paino on liian suuri."],
    ["Shelf life exceeds the supported date range.", "Säilyvyysaika on liian pitkä."],
    ["Failed to fetch", "Yhteys palvelimeen epäonnistui."],
  ]);
  if (translations.has(message)) return translations.get(message);
  if (message.startsWith("Product was not found:")) return "Tuotetta ei löytynyt.";
  return message;
}

function classLabel(row) {
  const key = row.entity_name;
  const english = row.info && row.info !== key ? row.info : key.charAt(0).toUpperCase() + key.slice(1).replaceAll("_", " ");
  return settingsText(english, Object.hasOwn(classificationNames, key) ? classificationNames[key] : english);
}

function localizedLabel(row) {
  if (!row) return "";
  const label = settingsText(row.name_en, row.name_fi) || row.name || row.name_en || row.name_fi;
  // Older catalogs sometimes stored a registry key as the main class label.
  if (row.public_prefix && label?.includes("_") && Object.hasOwn(classificationNames, label)) {
    return classLabel({ entity_name: label });
  }
  return label;
}

function categoryById(id) {
  return state.categoryIndex?.get(id);
}

function setCategoryRecords(rows) {
  state.productCategories = rows;
  state.categoryIndex = new Map(rows.map(row => [row.id, row]));
}

function refreshCatalogWorkspaces() {
  for (const tab of state.openWorkspaces) {
    if (!tab.content) continue;
    if (tab.view === "registry" && ["product-subcategories", "product-categories"].includes(tab.mode)) {
      if (!tab.content.querySelector("form:not([hidden])")) tab.content = null;
    } else if (["products", "prvex"].includes(tab.view)) {
      const draft = tab.content.querySelector("#product-form");
      if (draft) draft.dispatchEvent(new Event("cataloglabelschange"));
      else if (tab.mode === "catalog" || tab.content.querySelector(".catalog-filters")) tab.content = null;
    }
  }
}

function primaryCategory(product) {
  return localizedLabel(categoryById(product.category_id)) || product.category || "";
}

function categoryLabels(product) {
  const ids = new Set([product.category_id, ...(product.subcategory_ids || [])]);
  return [...ids].map(id => localizedLabel(categoryById(id))).filter(Boolean).join(", ") || product.category || "";
}

function categoryMatches(row, query) {
  return [row.name, row.name_en, row.name_fi, row.system_name].some(value =>
    value?.toLocaleLowerCase().includes(query));
}

function catalogCategoryPicker() {
  const t = settingsText;
  return `<div class="catalog-picker">
    <label>${t("Subcategories", "Alakategoriat")}
      <input type="search" data-category-search maxlength="150" autocomplete="off"
        placeholder="${t("Search all classes", "Hae kaikista pääluokista")}">
    </label>
    <button type="button" class="table-action" data-category-close hidden>${t("Close", "Sulje")}</button>
    <div data-category-chips aria-live="polite"></div>
    <div data-category-results hidden></div>
  </div>`;
}

function bindCatalogCategories(form, product) {
  const t = settingsText;
  const select = form.elements.class_prefix;
  const picker = form.querySelector(".catalog-picker");
  const search = picker.querySelector("[data-category-search]");
  const chips = picker.querySelector("[data-category-chips]");
  const results = picker.querySelector("[data-category-results]");
  const closeButton = picker.querySelector("[data-category-close]");
  function showResults(visible) {
    results.hidden = closeButton.hidden = !visible;
  }
  function dismiss() {
    showResults(false);
    search.blur();
  }
  closeButton.onclick = dismiss;
  const filters = !product && state.view === "products" && state.productsMode === "catalog"
    ? state.openWorkspaces.find(tab => tab.id === state.activeWorkspaceId)?.catalogFilters : null;
  const child = categoryById(filters?.subcategory_id);
  const parent = categoryById(filters?.category_id || child?.parent_id);
  const selected = new Set(product?.subcategory_ids ||
    (parent?.public_prefix && child?.parent_id === parent.id ? [child.id] : []));
  const custom = new Set();
  const catalogPrefix = state.productClasses.find(row => row.entity_name === "product")?.prefix || "";
  const original = product?.class_prefix || product?.public_id?.split("-")[0] || parent?.public_prefix || catalogPrefix;
  select.value = original;
  if (!select.value) select.value = "";
  const initial = select.value;
  let children = state.productCategories.filter(row => row.parent_id != null);
  const uses = new Map();
  for (const item of state.products) {
    for (const id of item.subcategory_ids || []) uses.set(id, (uses.get(id) || 0) + 1);
  }
  function button(label, action) {
    const node = document.createElement("button");
    node.type = "button";
    node.className = "table-action";
    node.textContent = label;
    node.onclick = action;
    return node;
  }
  function renderChips() {
    chips.replaceChildren();
    for (const values of [selected, custom]) {
      for (const key of values) {
        const row = values === selected ? categoryById(key) : null;
        const label = row ? localizedLabel(row) : String(key);
        const chip = button(label + " ×", () => {
          values.delete(key);
          renderChips();
          dismiss();
        });
        chip.setAttribute("aria-label", t("Remove ", "Poista ") + label);
        chip.title = row ? localizedLabel(categoryById(row.parent_id)) : t("New", "Uusi");
        chips.append(chip);
      }
    }
    search.disabled = !select.value;
  }
  function refresh() {
    const query = search.value.trim().toLocaleLowerCase();
    const local = row => categoryById(row.parent_id)?.public_prefix === select.value;
    const matches = children.filter(row => !selected.has(row.id) &&
      (query ? categoryMatches(row, query) : local(row)));
    matches.sort((a, b) => Number(local(b)) - Number(local(a)) ||
      (uses.get(b.id) || 0) - (uses.get(a.id) || 0) ||
      localizedLabel(a).localeCompare(localizedLabel(b), t("en", "fi")));
    results.replaceChildren();
    function add(values, value) {
      values.add(value);
      search.value = "";
      renderChips();
      dismiss();
    }
    const exact = children.some(row => local(row) && [row.name, row.name_en, row.name_fi]
      .some(label => label?.toLocaleLowerCase() === query));
    if (query && !exact && ![...custom].some(label => label.toLocaleLowerCase() === query)) {
      results.append(button(t("+ Add to ", "+ Lisää luokkaan ") + select.value + " · " + search.value.trim(),
        () => add(custom, search.value.trim())));
    }
    for (const row of matches) {
      const parent = categoryById(row.parent_id);
      const option = button(localizedLabel(row), () => add(selected, row.id));
      const context = document.createElement("small");
      context.textContent = [parent?.public_prefix, localizedLabel(parent)].filter(Boolean).join(" · ");
      option.append(context);
      results.append(option);
    }
    showResults(results.childElementCount > 0);
    results.scrollTop = 0;
  }
  search.oninput = search.onfocus = refresh;
  // Keep the search field focused until a pointer click has been handled.
  picker.onmousedown = event => {
    if (event.target.closest("button")) event.preventDefault();
  };
  picker.onkeydown = event => {
    if (event.key === "Escape") {
      event.preventDefault();
      dismiss();
    }
    if (event.target === search && event.key === "Enter") {
      event.preventDefault();
      if (!results.hidden) (results.querySelector("button:has(small)") || results.firstElementChild)?.click();
    }
  };
  picker.onfocusout = event => {
    if (!picker.contains(event.relatedTarget)) showResults(false);
  };
  select.onchange = () => {
    if (!select.value && catalogPrefix) select.value = catalogPrefix;
    search.value = "";
    showResults(false);
    renderChips();
  };
  form.addEventListener("cataloglabelschange", () => {
    children = state.productCategories.filter(row => row.parent_id != null);
    for (const option of select.options) {
      const row = state.productCategories.find(item => item.public_prefix === option.value);
      if (row) option.textContent = option.value + " · " + localizedLabel(row);
    }
    renderChips();
    showResults(false);
  });
  renderChips();
  return payload => {
    const ids = [...selected];
    const changed = initial !== select.value || custom.size ||
      JSON.stringify(ids) !== JSON.stringify(product?.subcategory_ids || []);
    if (!select.value && (ids.length || custom.size)) {
      throw new Error(t("Choose a main class.", "Valitse pääluokka."));
    }
    if (product && !changed) {
      delete payload.class_prefix;
    } else if (select.value) {
      payload.subcategory_ids = ids;
      payload.new_subcategories = [...custom];
    } else {
      payload.category = null;
    }
  };
}

function depositAmount(cents, currency) {
  return new Intl.NumberFormat(settingsText("en", "fi"), { style: "currency", currency }).format(cents / 100);
}

function nutrientLabels() {
  const t = settingsText;
  return { caffeine_mg: t("Caffeine", "Kofeiini") + " (mg)", sugars_g: t("Sugars", "Sokerit") + " (g)",
    energy_kcal: t("Energy", "Energia") + " (kcal)", protein_g: t("Protein", "Proteiini") + " (g)" };
}

const foodProperties = new Set(["sugar_free", "carbonated", "caffeine_free", "vegan", "vegetarian", "lactose_free", "gluten_free", "organic"]);

function isFoodClass(prefix) {
  return Boolean(prefix && state.productClasses.some(row =>
    row.prefix === prefix && row.entity_name === "food_and_drinks" && row.status_id !== 4));
}

function catalogDetailFields(product) {
  const t = settingsText;
  const { deposits, properties } = state.catalogOptions;
  const deposit = product.deposit;
  const nutrition = product.nutrition;
  const choices = food => properties.filter(row => foodProperties.has(row.system_name) === food)
    .map(row => `<label><input type="checkbox" data-property value="${escapeHtml(row.system_name)}"
      ${product.properties?.includes(row.system_name) ? "checked" : ""}>${escapeHtml(localizedLabel(row))}</label>`).join("");
  return `<details class="pdb-other" ${product.properties?.some(key => !foodProperties.has(key)) ? "open" : ""}>
    <summary>${t("Product properties", "Tuotteen ominaisuudet")}</summary>
    <div class="catalog-properties">${choices(false)}</div>
  </details>
  <details data-food-only class="pdb-other catalog-details" ${deposit || nutrition || product.properties?.some(key => foodProperties.has(key)) ? "open" : ""}>
    <summary>${t("Food, deposit and nutrition", "Ruoka, pantti ja ravintoarvot")}</summary>
    <div class="pdb-fields">
      <label>${t("Deposit per container", "Pakkauskohtainen pantti")}<select data-deposit>
        <option value="">${t("No deposit recorded", "Panttia ei kirjattu")}</option>
        ${deposits.map(row => `<option value="${escapeHtml(row.system_name)}" ${row.system_name === deposit?.deposit_type ? "selected" : ""}>
          ${escapeHtml(localizedLabel(row))} · ${depositAmount(row.amount_cents, row.currency)}</option>`).join("")}
      </select></label>
      <label>${t("Containers per product", "Pakkauksia tuotteessa")}<input data-containers type="number" min="1" max="100000" required value="${deposit?.quantity || 1}"></label>
      <output data-deposit-total></output>
      <div class="pdb-wide catalog-properties">${choices(true)}</div>
      <label>${t("Nutrition per", "Ravintoarvot /")}<select data-basis>
        <option value="100ml">100 ml</option><option value="100g" ${nutrition?.basis === "100g" ? "selected" : ""}>100 g</option>
      </select></label>
      ${Object.entries(nutrientLabels()).map(([key, label]) => `<label>${label}<input type="number" min="0" max="999999.999"
        step="0.001" data-nutrient="${key}" value="${nutrition?.[key] ?? ""}"></label>`).join("")}
    </div>
  </details>`;
}

function bindCatalogDetails(form, product) {
  const main = form.elements.class_prefix;
  const select = form.querySelector("[data-deposit]");
  const count = form.querySelector("[data-containers]");
  const total = form.querySelector("[data-deposit-total]");
  function refresh() {
    const type = state.catalogOptions.deposits.find(row => row.system_name === select.value);
    count.disabled = !type;
    total.textContent = type && count.validity.valid ? settingsText("Total ", "Yhteensä ") +
      depositAmount(type.amount_cents * Number(count.value), type.currency) : "";
  }
  select.onchange = count.oninput = refresh;
  function updateClass() {
    const food = isFoodClass(main.value);
    for (const section of form.querySelectorAll("[data-food-only]")) {
      section.hidden = !food;
      for (const field of section.querySelectorAll("input,select")) field.disabled = !food;
    }
    if (food) refresh();
  }
  main.addEventListener("change", updateClass);
  updateClass();
  return payload => {
    payload.properties = [...form.querySelectorAll("[data-property]:checked:not(:disabled)")].map(node => node.value);
    if (!isFoodClass(main.value)) {
      payload.properties.push(...(product?.properties || []).filter(key => foodProperties.has(key)));
      return;
    }
    payload.deposit = select.value ? { deposit_type: select.value, quantity: Number(count.value) } : null;
    const values = [...form.querySelectorAll("[data-nutrient]")].filter(input => input.value !== "");
    payload.nutrition = values.length ? { basis: form.querySelector("[data-basis]").value,
      ...Object.fromEntries(values.map(input => [input.dataset.nutrient, Number(input.value)])) } : null;
  };
}

function structuredFacts(product) {
  const t = settingsText;
  const facts = [[t("Categories", "Kategoriat"), categoryLabels(product)]];
  const food = isFoodClass(product.class_prefix);
  const deposit = food && product.deposit;
  if (deposit) {
    const type = state.catalogOptions.deposits.find(row => row.system_name === deposit.deposit_type);
    facts.push([t("Deposit", "Pantti"), `${localizedLabel(type)} · ${deposit.quantity} × ${depositAmount(deposit.amount_cents, deposit.currency)} = ${depositAmount(deposit.total_cents, deposit.currency)}`]);
  }
  const properties = state.catalogOptions.properties.filter(row =>
    product.properties?.includes(row.system_name) && (food || !foodProperties.has(row.system_name)));
  if (properties.length) facts.push([t("Properties", "Ominaisuudet"), properties.map(localizedLabel).join(", ")]);
  if (!food) return facts;
  for (const [key, label] of Object.entries(nutrientLabels())) {
    if (product.nutrition?.[key] != null) facts.push([label + " / " + product.nutrition.basis, product.nutrition[key]]);
  }
  return facts;
}

function pdbClassification(product, item) {
  if (!item?.category_id || item.category_id === product.category_id) return product;
  return {category_id:item.category_id, category:item.category, subcategory_ids:[]};
}

function matchesCatalogCategory(product, parentId, childId) {
  if (!parentId && !childId) return true;
  return [product.category_id, ...(product.subcategory_ids || [])].some(id => {
    const category = categoryById(id);
    if (!category || (childId && childId !== id)) return false;
    return !parentId || id === parentId || category.parent_id === parentId;
  });
}

function fillCategoryFilter(select, categories, selected) {
  select.length = 1;
  const sorted = categories.slice().sort((a,b) => localizedLabel(a).localeCompare(localizedLabel(b)));
  for (const row of sorted) select.add(new Option(localizedLabel(row), row.id));
  if (selected && !sorted.some(item => item.id === selected)) {
    select.add(new Option(settingsText("Unavailable category", "Luokka ei saatavilla"), selected));
  }
  select.value = selected || "";
}

function catalogFilters() {
  const t = settingsText;
  const amounts = [...new Set(state.catalogOptions.deposits.map(row => row.amount_cents))].sort((a,b) => a-b);
  return `<div class="catalog-filters">
    <input type="search" maxlength="160" aria-label="${t("Catalog search", "Katalogihaku")}"
      placeholder="${t("Product, category, barcode…", "Tuote, kategoria, viivakoodi…")}">
    ${state.view === "products" ? `<select data-main aria-label="${t("Main category", "Pääluokka")}"><option value="">${t("All main categories", "Kaikki pääluokat")}</option></select>
      <select data-sub aria-label="${t("Subcategory", "Alakategoria")}"><option value="">${t("All subcategories", "Kaikki alakategoriat")}</option></select>` : ""}
    <select data-deposit aria-label="${t("Deposit", "Pantti")}">
      <option value="">${t("All products", "Kaikki tuotteet")}</option>
      <option value="any">${t("With deposit", "Pantilliset")}</option>
      ${amounts.map(cents => `<option value="${cents}">${t("Deposit", "Pantti")} · ${depositAmount(cents,"EUR")}</option>`).join("")}
    </select>
    ${state.view === "products" ? `<button type="button" class="table-action" data-reset>${t("Clear filters", "Tyhjennä suodattimet")}</button>` : ""}
    <output></output>
  </div>`;
}

function bindCatalogFilters(grid) {
  const filters = grid.querySelector(".catalog-filters");
  if (!filters) return;
  const input = filters.querySelector("input");
  const select = filters.querySelector("[data-deposit]");
  const main = filters.querySelector("[data-main]");
  const sub = filters.querySelector("[data-sub]");
  const tab = state.openWorkspaces.find(item => item.id === state.activeWorkspaceId);
  const inventory = state.productsMode === "inventory";
  const viewNumber = inventory ? 1110 : 1101;
  const columns = [];
  if (main) {
    bindPdbList(grid, tab, inventory);
    const saved = tab.catalogFilters || {};
    input.value = saved.query || "";
    if (saved.deposit && ![...select.options].some(option => option.value === saved.deposit)) {
      select.add(new Option(settingsText("Unavailable deposit", "Pantti ei saatavilla"), saved.deposit));
    }
    select.value = saved.deposit || "";
    fillCategoryFilter(main, state.productCategories.filter(row => !row.parent_id), saved.category_id);
    const fillChildren = id => fillCategoryFilter(sub, state.productCategories.filter(row =>
      row.parent_id && (!main.value || row.parent_id === Number(main.value))), id);
    fillChildren(saved.subcategory_id);
    main.onchange = () => { fillChildren(null); filter(); };
    sub.onchange = filter;
    const header = grid.querySelector(".product-list thead");
    const line = header.insertRow();
    line.className = "column-filter-row";
    for (const {key, label, visible} of pdbColumns(inventory, saved.layout)) {
      if (!visible && !saved.columns?.[key]) continue;
      const field = document.createElement("input");
      field.type = "search";
      field.maxLength = 100;
      field.placeholder = label;
      field.setAttribute("aria-label", settingsText("Filter ", "Suodata ") + field.placeholder);
      field.value = saved.columns?.[key] || "";
      field.oninput = filter;
      if (visible) {
        const cell = document.createElement("th");
        cell.append(field);
        line.append(cell);
      } else {
        const extra = document.createElement("label");
        extra.textContent = label;
        extra.append(field);
        filters.append(extra);
      }
      columns.push({field, key, index: visible ? line.cells.length - 1 : -1});
    }
    line.insertCell();
    filters.querySelector("[data-reset]").onclick = () => {
      input.value = select.value = main.value = "";
      columns.forEach(({field}) => field.value = "");
      fillChildren(null);
      filter();
      if (inventory && tab.catalogFilters.address) {
        const address = grid.querySelector("#portal-address");
        address.value = "";
        address.onchange();
      }
    };
    grid.querySelector("[data-save-favorite]").onclick = () => {
      const current = favoritesFor(viewNumber).find(item => item.id === tab.favoriteId);
      const category = categoryById(Number(sub.value || main.value));
      saveFavorite(viewNumber, tab.catalogFilters, current, localizedLabel(category) || input.value.trim());
    };
  }
  const byId = new Map(state.products.map(row => [row.id, row]));
  const stock = inventory ? new Map(state.stock.map(row => [row.id, row])) : null;
  const rows = [...grid.querySelectorAll(".product-list tbody tr[data-row], .catalog-row")];
  const weight = inventory && columns.find(col => col.key === "weight" && col.index >= 0);
  const table = weight && grid.querySelector(".product-list");
  const fullWidth = table && table.style.getPropertyValue("--pdb-width");
  function filter() {
    const parentId = Number(main?.value) || null;
    const childId = Number(sub?.value) || null;
    if (main) tab.catalogFilters = {
      ...tab.catalogFilters,
      query: input.value.trim(), deposit: select.value, category_id: parentId, subcategory_id: childId,
      columns: Object.fromEntries(columns.filter(({field}) => field.value.trim()).map(({key, field}) => [key, field.value.trim()])),
    };
    const query = input.value.trim().toLocaleLowerCase();
    let count = 0, tracked = 0;
    for (const row of rows) {
      const id = Number(row.dataset.prvexProduct || row.dataset.row);
      const item = stock?.get(id);
      const product = item ? byId.get(item.product_id) || {name:item.product_name,subcategory_ids:[]} : byId.get(id);
      if (!product) continue;
      const classification = pdbClassification(product, item);
      const matches = !query || [product.name, product.brand, product.public_id, item?.public_ref, item?.stock_location, item?.product_name]
        .some(value => value?.toLocaleLowerCase().includes(query)) ||
        productCodes(product).some(code => code.toLocaleLowerCase().includes(barcodeQuery(query).toLocaleLowerCase())) ||
        [classification.category_id, ...(classification.subcategory_ids || [])].some(id => {
          const category = categoryById(id);
          return category && (categoryMatches(category, query) ||
            (categoryById(category.parent_id) && categoryMatches(categoryById(category.parent_id), query)));
        });
      const deposit = !select.value || (select.value === "any" ? product.deposit :
        product.deposit?.amount_cents === Number(select.value));
      row.hidden = !(matches && deposit && matchesCatalogCategory(classification, parentId, childId) &&
        columns.every(({field, key, index}) => !field.value.trim() || (key === "identifier"
          ? productCodes(product).some(code => matchesTableFilter(code, barcodeQuery(field.value.trim())))
          : matchesTableFilter(index < 0 ? row.dataset[key] : row.cells[index].textContent, field.value))));
      if (!row.hidden) {
        count++;
        if (item?.weight_tracking) tracked++;
      }
    }
    if (weight) {
      const hide = !tracked && !weight.field.value;
      const col = table.querySelector("colgroup").children[weight.index];
      col.hidden = hide;
      for (const row of table.tHead.rows) row.cells[weight.index].hidden = hide;
      for (const row of rows) row.cells[weight.index].hidden = hide;
      const span = table.tHead.rows[0].cells.length - Number(hide);
      table.querySelectorAll("tbody [colspan]").forEach(cell => cell.colSpan = span);
      table.style.setProperty("--pdb-width", hide && fullWidth.endsWith("px")
        ? (parseFloat(fullWidth) - parseFloat(col.style.width)) + "px" : fullWidth);
    }
    for (const group of grid.querySelectorAll(".prvex-list-group")) {
      group.hidden = !group.querySelector(".catalog-row:not([hidden])");
    }
    for (const group of grid.querySelectorAll(".product-list tbody:not([data-empty])")) {
      group.hidden = !group.querySelector("tr[data-row]:not([hidden])");
    }
    const empty = grid.querySelector("[data-empty]");
    if (empty) empty.hidden = count > 0;
    filters.querySelector("output").textContent = count + " / " + rows.length;
  }
  input.oninput = select.onchange = filter;
  filter();
}

function identifierFacts(product) {
  return (product.identifiers || []).map((item, index) => [
    (index ? "" : "★ ") + escapeHtml(item.identifier_type.toUpperCase()),
    index ? item.identifier : visibleIdentifier(product)
  ]);
}

function productCodes(product) {
  return product.identifiers?.map(item => item.identifier) ?? (product.identifier ? [product.identifier] : []);
}

function identifierEditor(product) {
  const t = settingsText;
  const items = product.identifiers?.length ? product.identifiers : [product];
  return `<fieldset class="pdb-wide product-codes">
    <legend>${t("Identifiers", "Tunnisteet")}</legend>
    <div data-codes>${items.map(identifierRow).join("")}</div>
    <datalist id="code-types">${["ean13","ean8","upca","upce","gtin14","isbn13","isbn10","issn","mpn","other"].map(value => `<option value="${value}"></option>`).join("")}</datalist>
    <button class="table-action" type="button" data-add-code>+ ${t("Add identifier", "Lisää tunniste")}</button>
    <button class="table-action" type="button" data-scan-code>${t("Scan barcode", "Lue viivakoodi")}</button>
  </fieldset>`;
}

function identifierRow(item = {}) {
  const t = settingsText;
  return `<div class="product-code">
    <label>${t("Identifier", "Tunniste")}<input data-code maxlength="50" value="${escapeHtml(item.identifier || "")}"></label>
    <label>${t("Type", "Tyyppi")}<input data-kind list="code-types" maxlength="20" placeholder="${t("Automatic", "Automaattinen")}" value="${escapeHtml(item.identifier_type || "")}"></label>
    <strong>★ ${t("Primary", "Ensisijainen")}</strong>
    <button type="button" class="table-action" data-primary>${t("Make primary", "Aseta ensisijaiseksi")}</button>
    <button type="button" class="table-action danger-action" data-remove-code>${t("Remove", "Poista")}</button>
  </div>`;
}

function bindIdentifiers(editor) {
  const rows = editor.querySelector("[data-codes]");
  const add = (item = {}) => {
    rows.insertAdjacentHTML("beforeend", identifierRow(item));
    rows.lastElementChild.querySelector("[data-code]").focus();
  };
  editor.querySelector("[data-add-code]").onclick = () => add();
  editor.querySelector("[data-scan-code]").onclick = () => openScanner("prvex", (code, format) => {
    const empty = [...rows.children].find(row => !row.querySelector("[data-code]").value.trim());
    const kind = scannedIdentifierType(code, format);
    if (!empty) return add({identifier: code, identifier_type: kind});
    empty.querySelector("[data-code]").value = code;
    empty.querySelector("[data-kind]").value = kind;
  });
  rows.onclick = event => {
    const row = event.target.closest(".product-code");
    if (event.target.matches("[data-remove-code]")) row.remove();
    if (event.target.matches("[data-primary]")) rows.prepend(row);
  };
  return () => {
    const items = [];
    const seen = new Set();
    for (const row of rows.children) {
      const identifier = row.querySelector("[data-code]").value.trim();
      const kind = row.querySelector("[data-kind]").value.trim();
      if (!identifier && !kind) continue;
      if (!identifier) throw new Error(settingsText("Enter an identifier or remove the row.", "Anna tunniste tai poista rivi."));
      const key = barcodeQuery(identifier);
      if (seen.has(key)) throw new Error(settingsText("Enter each identifier only once.", "Anna sama tunniste vain kerran."));
      seen.add(key);
      items.push({identifier, identifier_type: kind || scannedIdentifierType(identifier)});
    }
    return items;
  };
}


// Catalog classification, package deposits and optional nutrition facts.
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
  const selected = new Set(product?.subcategory_ids || []);
  const custom = new Set();
  const catalogPrefix = state.productClasses.find(row => row.entity_name === "product")?.prefix || "";
  const original = product?.class_prefix || product?.public_id?.split("-")[0] || catalogPrefix;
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

function catalogDetailFields(product) {
  const t = settingsText;
  const { deposits, properties } = state.catalogOptions;
  const deposit = product.deposit;
  const nutrition = product.nutrition;
  return `<details class="pdb-other catalog-details" ${deposit || nutrition || product.properties?.length ? "open" : ""}>
    <summary>${t("Deposit, properties and nutrition", "Pantti, ominaisuudet ja ravintoarvot")}</summary>
    <div class="pdb-fields">
      <label>${t("Deposit per container", "Pakkauskohtainen pantti")}<select data-deposit>
        <option value="">${t("No deposit recorded", "Panttia ei kirjattu")}</option>
        ${deposits.map(row => `<option value="${escapeHtml(row.system_name)}" ${row.system_name === deposit?.deposit_type ? "selected" : ""}>
          ${escapeHtml(localizedLabel(row))} · ${depositAmount(row.amount_cents, row.currency)}</option>`).join("")}
      </select></label>
      <label>${t("Containers per product", "Pakkauksia tuotteessa")}<input data-containers type="number" min="1" max="100000" required value="${deposit?.quantity || 1}"></label>
      <output data-deposit-total></output>
      <div class="pdb-wide catalog-properties">${properties.map(row => `<label><input type="checkbox" data-property
        value="${escapeHtml(row.system_name)}" ${product.properties?.includes(row.system_name) ? "checked" : ""}>${escapeHtml(localizedLabel(row))}</label>`).join("")}</div>
      <label>${t("Nutrition per", "Ravintoarvot /")}<select data-basis>
        <option value="100ml">100 ml</option><option value="100g" ${nutrition?.basis === "100g" ? "selected" : ""}>100 g</option>
      </select></label>
      ${Object.entries(nutrientLabels()).map(([key, label]) => `<label>${label}<input type="number" min="0" max="999999.999"
        step="0.001" data-nutrient="${key}" value="${nutrition?.[key] ?? ""}"></label>`).join("")}
    </div>
  </details>`;
}

function bindCatalogDetails(form) {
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
  refresh();
  return payload => {
    payload.deposit = select.value ? { deposit_type: select.value, quantity: Number(count.value) } : null;
    payload.properties = [...form.querySelectorAll("[data-property]:checked")].map(node => node.value);
    const values = [...form.querySelectorAll("[data-nutrient]")].filter(input => input.value !== "");
    payload.nutrition = values.length ? { basis: form.querySelector("[data-basis]").value,
      ...Object.fromEntries(values.map(input => [input.dataset.nutrient, Number(input.value)])) } : null;
  };
}

function structuredFacts(product) {
  const t = settingsText;
  const facts = [[t("Categories", "Kategoriat"), categoryLabels(product)]];
  const deposit = product.deposit;
  if (deposit) {
    const type = state.catalogOptions.deposits.find(row => row.system_name === deposit.deposit_type);
    facts.push([t("Deposit", "Pantti"), `${localizedLabel(type)} · ${deposit.quantity} × ${depositAmount(deposit.amount_cents, deposit.currency)} = ${depositAmount(deposit.total_cents, deposit.currency)}`]);
  }
  if (product.properties?.length) facts.push([t("Properties", "Ominaisuudet"),
    state.catalogOptions.properties.filter(row => product.properties.includes(row.system_name)).map(localizedLabel).join(", ")]);
  for (const [key, label] of Object.entries(nutrientLabels())) {
    if (product.nutrition?.[key] != null) facts.push([label + " / " + product.nutrition.basis, product.nutrition[key]]);
  }
  return facts;
}

function catalogFilters() {
  const t = settingsText;
  const amounts = [...new Set(state.catalogOptions.deposits.map(row => row.amount_cents))].sort((a,b) => a-b);
  return `<div class="catalog-filters">
    <input type="search" aria-label="${t("Catalog search", "Katalogihaku")}"
      placeholder="${t("Product, category, barcode…", "Tuote, kategoria, viivakoodi…")}">
    <select aria-label="${t("Deposit", "Pantti")}">
      <option value="">${t("All products", "Kaikki tuotteet")}</option>
      <option value="any">${t("With deposit", "Pantilliset")}</option>
      ${amounts.map(cents => `<option value="${cents}">${t("Deposit", "Pantti")} · ${depositAmount(cents,"EUR")}</option>`).join("")}
    </select>
    <output></output>
  </div>`;
}

function bindCatalogFilters(grid) {
  const filters = grid.querySelector(".catalog-filters");
  if (!filters) return;
  const input = filters.querySelector("input");
  const select = filters.querySelector("select");
  const byId = new Map(state.products.map(row => [row.id, row]));
  const rows = [...grid.querySelectorAll(".product-list tbody tr, .catalog-row")];
  function filter() {
    const query = input.value.trim().toLocaleLowerCase();
    let count = 0;
    for (const row of rows) {
      const product = byId.get(Number(row.dataset.prvexProduct || row.querySelector("[data-open-pdb-record]")?.dataset.openPdbRecord));
      if (!product) continue;
      const matches = !query || [product.name, product.brand, product.identifier, product.public_id]
        .some(value => value?.toLocaleLowerCase().includes(query)) ||
        [product.category_id, ...product.subcategory_ids].some(id => {
          const category = categoryById(id);
          return category && (categoryMatches(category, query) ||
            (categoryById(category.parent_id) && categoryMatches(categoryById(category.parent_id), query)));
        });
      const deposit = !select.value || (select.value === "any" ? product.deposit :
        product.deposit?.amount_cents === Number(select.value));
      row.hidden = !(matches && deposit);
      if (!row.hidden) count++;
    }
    for (const group of grid.querySelectorAll(".prvex-list-group")) {
      group.hidden = !group.querySelector(".catalog-row:not([hidden])");
    }
    filters.querySelector("output").textContent = count + " / " + byId.size;
  }
  input.oninput = select.onchange = filter;
  filter();
}

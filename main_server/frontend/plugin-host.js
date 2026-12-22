// Shared Portal controls. Add-on packages never provide HTML to this renderer.
async function renderPluginTiles(manage = false, container = contentGrid) {
  const t = settingsText;
  const panel = document.createElement("section");
  panel.className = manage ? "plugin-panel" : "settings-group settings-group-2";
  panel.innerHTML = `<h3>${t("Add-ons", "Lisäosat")}</h3><div class="${manage ? "area-menu-grid" : "settings-tiles"}" aria-live="polite"></div>`;
  container.append(panel);
  const grid = panel.lastElementChild;
  if (manage) {
    const back = document.createElement("button");
    back.className = "registry-button";
    back.textContent = "‹ " + directoryLabel("Settings");
    back.onclick = () => workspaceBack("settings");
    panel.prepend(back);
  }
  if (state.profile?.role !== "admin") {
    grid.textContent = t("Administrator access required.", "Vaatii ylläpitäjän oikeudet.");
    return;
  }
  grid.textContent = t("Loading…", "Ladataan…");
  try {
    const plugins = (await api("/api/plugins")).filter(plugin => manage || plugin.enabled);
    grid.textContent = plugins.length ? "" : manage ? t("No add-ons found.", "Lisäosia ei löytynyt.")
      : t("No enabled add-ons.", "Ei käytössä olevia lisäosia.");
    for (const plugin of plugins) {
      if (!manage) {
        const open = document.createElement("button");
        open.type = "button";
        open.className = "settings-tile";
        open.innerHTML = `<span>${escapeHtml(plugin.id.toUpperCase())} ›</span><small>${escapeHtml(plugin.name)}</small>`;
        open.onclick = () => switchView("plugins", plugin.id);
        grid.append(open);
        continue;
      }
      const tile = document.createElement("article");
      tile.className = "area-menu-tile";
      const status = plugin.enabled ? t("Enabled", "Käytössä") : plugin.supported
        ? t("Disabled", "Pois käytöstä") : t("Incompatible", "Ei yhteensopiva");
      const facts = [
        ["UUID", plugin.uuid], ["ID", plugin.id], [t("Author","Tekijä"), plugin.author],
        [t("Database","Tietokanta"), plugin.database], [t("Namespace","Nimiavaruus"), plugin.namespace],
        [t("Active version","Aktiivinen versio"), plugin.enabled && plugin.active_version],
        [t("Components","Osat"), Object.entries(plugin.components).map(([k,v]) => k + " · " + v).join(", ")],
        [t("Declared permissions","Ilmoitetut oikeudet"), plugin.permissions.join(", ")],
        [t("Views","Näkymät"), plugin.views.map(pair => t(...pair)).join(", ")],
        ...Object.entries(plugin.entities).map(([key, table]) => [key, table + " · " + (plugin.prefixes[key] || "–")]),
        ...Object.entries(plugin.prefixes).filter(([key]) => !Object.hasOwn(plugin.entities, key))
      ];
      tile.innerHTML = `<small>${escapeHtml(plugin.id.toUpperCase())} · v${escapeHtml(plugin.version)} · ${status}</small>
        <span>${escapeHtml(plugin.name)}</span>
        <small>${escapeHtml(plugin.description)}</small>
        <details><summary>${t("Details and prefixes", "Tiedot ja etuliitteet")}</summary>
          <dl class="plugin-facts">${facts.filter(([,v]) => v).map(([key, value]) =>
            `<dt>${escapeHtml(key)}</dt><dd>${escapeHtml(value)}</dd>`).join("")}</dl>
        </details><div class="plugin-toolbar"></div>`;
      grid.append(tile);
      if (!plugin.supported) continue;
      const actions = tile.lastElementChild;
      const toggle = document.createElement("button");
      toggle.className = plugin.enabled ? "registry-button" : "registry-button registry-primary";
      toggle.textContent = plugin.enabled ? t("Disable", "Poista käytöstä") : t("Enable", "Ota käyttöön");
      actions.append(toggle);
      toggle.onclick = async () => {
        if (!plugin.enabled && !window.confirm(plugin.name + "\n" + t(
          "This runs Python on the server. Enable only if you trust this package.",
          "Lisäosa suorittaa Python-koodia palvelimella. Ota käyttöön vain luotettu lisäosa."))) return;
        toggle.disabled = true;
        try {
          await api("/api/plugins/" + plugin.id, {method: "PUT", body: JSON.stringify({enabled: !plugin.enabled})});
          if (plugin.enabled) {
            for (const tab of [...state.openWorkspaces]) {
              if (tab.view === "plugins" && tab.mode === plugin.id) closeWorkspace(tab.id);
            }
          }
          if (panel.isConnected) render();
        } catch (error) {
          toggle.disabled = false;
          showNotice(error.message);
        }
      };
    }
  } catch (error) { grid.textContent = error.message; }
}

async function renderPluginWorkspace(id) {
  const t = settingsText;
  const label = pair => t(...pair);
  const base = "/api/plugins/" + encodeURIComponent(id);
  const panel = document.createElement("section");
  panel.className = "plugin-panel";
  contentGrid.replaceChildren(panel);
  panel.textContent = t("Loading…", "Ladataan…");
  let menu;
  try {
    menu = await api(base + "/menu");
  } catch (error) {
    panel.textContent = error.message;
    return;
  }
  if (!menu.items.length) {
    if (panel.isConnected) renderPluginRecords(id);
    return;
  }
  const button = (parent, text, action, primary = false) => {
    const el = document.createElement("button");
    el.type = "button";
    el.className = "registry-button" + (primary ? " registry-primary" : "");
    el.textContent = text;
    el.onclick = action;
    parent.append(el);
    return el;
  };
  function home() {
    panel.innerHTML = '<div class="plugin-toolbar"></div><h2></h2><div class="area-menu-grid"></div>';
    panel.querySelector("h2").textContent = menu.name;
    button(panel.firstElementChild, "‹ " + directoryLabel("Projects"), () => switchView("menu", "Projects"));
    for (const item of menu.items.filter(entry => !entry.nested)) {
      const tile = button(panel.lastElementChild, "", () => show(item));
      tile.className = "area-menu-tile";
      tile.innerHTML = `<span>${escapeHtml(label(item.title))} ›</span><small>${escapeHtml(label(item.description))}</small>`;
    }
  }
  async function show(item, seed = null, message = "", returnTo = null, selection = null) {
    const url = base + "/views/" + encodeURIComponent(item.id);
    panel.innerHTML = `<div class="plugin-toolbar"></div><h2>${escapeHtml(label(item.title))}</h2>
      <form class="plugin-toolbar"><input type="search" maxlength="100" aria-label="${t("Search","Haku")}" placeholder="${t("Search","Haku")}">
      <button class="registry-button">${t("Search","Hae")}</button></form>
      <p role="status"></p><div class="plugin-results"></div>`;
    const toolbar = panel.firstElementChild;
    button(toolbar, "‹ " + id.toUpperCase(), home);
    for (const other of menu.items) {
      if ((other.nested && other.source === item.id) || (item.nested && item.source === other.id))
        button(toolbar, label(other.title), () => show(other));
    }
    const search = panel.querySelector("form");
    const query = search.querySelector("input");
    query.value = selection?.query || "";
    const status = panel.querySelector("p");
    const results = panel.lastElementChild;
    let demo;
    if (item.demo) {
      const check = document.createElement("label");
      check.innerHTML = `<input type="checkbox"> ${t("Demo data", "Esimerkkidata")}`;
      search.append(check);
      demo = check.firstElementChild;
      demo.disabled = true;
      demo.onchange = () => { query.value = ""; load(); };
    }
    let data, sequence = 0;
    const create = item.create && button(toolbar, label(item.create), () => edit(null), true);
    async function openDetail(recordId, readOnly, savedMessage = "", sectionIndex = 0) {
      const currentQuery = query.value;
      const back = () => selection?.parent ? selection.parent() : show(item, null, "", null, {query: currentQuery, demo: readOnly});
      const selected = {id: recordId, query: currentQuery, sectionIndex, demo: readOnly, parent: selection?.parent, parentLabel: selection?.parentLabel};
      const resume = (notice = "") => show(item, null, notice, null, selected);
      const detail = document.createElement("section");
      detail.className = "plugin-detail";
      panel.replaceChildren(detail);
      const summary = document.createElement("aside");
      summary.className = "panel vehicle-summary";
      const pane = document.createElement("section");
      pane.className = "panel history-pane";
      detail.append(summary, pane);
      button(summary, "‹ " + (selection?.parentLabel || label(item.title)), back);
      pane.textContent = t("Loading…", "Ladataan…");
      try {
        const info = await api(url + "/" + recordId + (readOnly ? "?demo=true" : ""));
        if (!panel.contains(detail)) return;
        const title = document.createElement("h2");
        title.textContent = info.title;
        summary.append(title);
        const actions = document.createElement("div");
        actions.className = "plugin-toolbar";
        summary.append(actions);
        if (readOnly) actions.textContent = t("Demo data", "Esimerkkidata");
        else {
          for (const link of menu.items.filter(other => other.source === item.id)) {
            button(actions, label(link.create), () => show(link, {
              [link.source_field]: info.record[link.source_key]
            }, "", notice => {
              if (notice) selected.sectionIndex = Math.max(0, info.sections.findIndex(section => section.view === link.id));
              resume(notice);
            }), true);
          }
          if (item.edit) button(actions, label(item.edit), () => edit(info.record, {}, resume));
        }
        const facts = document.createElement("dl");
        for (const [key, caption] of Object.entries(info.facts)) {
          const pair = document.createElement("div");
          const term = document.createElement("dt");
          const value = document.createElement("dd");
          term.textContent = label(caption);
          value.textContent = info.record[key] === "" ? "–" : info.record[key] ?? "–";
          pair.append(term, value);
          facts.append(pair);
        }
        summary.append(facts);
        pane.replaceChildren();
        if (!info.sections.length) {
          detail.className = "plugin-detail plugin-detail-single";
          pane.hidden = true;
        }
        if (savedMessage) {
          const notice = document.createElement("p");
          notice.role = "status";
          notice.textContent = savedMessage;
          (info.sections.length ? pane : actions).append(notice);
        }
        const tabs = document.createElement("div");
        tabs.className = "history-choices";
        const scroll = document.createElement("div");
        scroll.className = "history-scroll plugin-results";
        pane.append(tabs, scroll);
        function select(index) {
          selected.sectionIndex = index;
          Array.from(tabs.children).forEach((el, i) => el.setAttribute("aria-pressed", String(i === index)));
          const section = info.sections[index];
          scroll.replaceChildren();
          if (!section.rows.length) {
            scroll.textContent = t("No records yet.", "Ei vielä tietueita.");
            return;
          }
          const table = document.createElement("table");
          table.className = "data-table dense-data-table";
          table.setAttribute("aria-label", label(section.title));
          const head = table.createTHead().insertRow();
          const columns = Object.entries(section.columns);
          const target = menu.items.find(other => other.id === section.view && other.detail &&
            (!readOnly || other.demo_detail || other.demo));
          if (target) head.append(document.createElement("th"));
          for (const [, caption] of columns) {
            const th = document.createElement("th");
            th.scope = "col";
            th.textContent = label(caption);
            head.append(th);
          }
          const body = table.createTBody();
          for (const row of section.rows) {
            const tr = body.insertRow();
            if (target) {
              button(tr.insertCell(), t("Open", "Avaa"), () =>
                show(target, null, "", null, {id: row.id, demo: readOnly, parent: resume, parentLabel: info.title}));
            }
            for (const [key, caption] of columns) {
              const cell = tr.insertCell();
              cell.dataset.label = label(caption);
              cell.textContent = row[key] ?? "";
            }
          }
          scroll.append(table);
          scroll.scrollTo(0, 0);
        }
        info.sections.forEach((section, index) =>
          button(tabs, label(section.title) + " (" + section.rows.length + ")", () => select(index)));
        if (info.sections.length) select(sectionIndex);
      } catch (error) { pane.textContent = error.message; }
    }
    function edit(row, initial = {}, finish = returnTo) {
      const form = document.createElement("form");
      form.className = "plugin-editor";
      const title = document.createElement("h2");
      title.textContent = label(row ? item.edit : item.create);
      form.append(title);
      if (!row && (item.notice || data.hint)) {
        const notice = document.createElement("p");
        notice.textContent = label(item.notice || data.hint);
        form.append(notice);
      }
      const fields = [];
      for (const field of data.fields) {
        if ((row && field.create_only) || (!row && field.edit_only)) continue;
        const wrapper = document.createElement("label");
        wrapper.textContent = label(field.label) + (field.required ? " *" : "");
        const input = document.createElement(field.options ? "select" : field.type === "textarea" ? "textarea" : "input");
        if (field.options) {
          const parent = fields.find(([f]) => f.key === field.depends_on)?.[1];
          function refresh() {
            input.replaceChildren(new Option(t("Select…", "Valitse…"), ""));
            for (const [value, text, owner] of field.options) {
              if (!parent || String(owner) === parent.value) input.add(new Option(text, value));
            }
            if (parent && parent.value && input.options.length === 1)
              input.options[0].text = t("No matching options", "Ei valittavia vaihtoehtoja");
          }
          parent?.addEventListener("change", refresh);
          refresh();
        } else {
          input.maxLength = field.max || 10000;
          input.placeholder = field.placeholder || "";
          if (field.pattern) input.pattern = field.pattern;
          if (field.type === "integer") { input.inputMode = "numeric"; input.pattern = "[0-9]+"; }
          if (field.type === "datetime-local") { input.type = field.type; input.step = "1"; }
        }
        input.required = Boolean(field.required);
        input.value = row?.[field.key] ?? initial[field.key] ?? field.default ?? "";
        if ((row && field.lock_on_edit) || (finish && Object.hasOwn(initial, field.key))) input.disabled = true;
        fields.push([field, input]);
        wrapper.append(input);
        form.append(wrapper);
      }
      const errorBox = document.createElement("p");
      errorBox.role = "alert";
      const actions = document.createElement("div");
      actions.className = "plugin-toolbar";
      const save = button(actions, row ? t("Save", "Tallenna") : label(item.create), null, true);
      save.type = "submit";
      const cancel = button(actions, t("Cancel", "Peruuta"), () => finish ? finish() : show(item));
      form.append(errorBox, actions);
      form.onsubmit = async event => {
        event.preventDefault();
        if (save.disabled) return;
        save.disabled = cancel.disabled = true;
        const body = Object.fromEntries(fields.map(([field, input]) =>
          [field.key, field.options || field.type === "integer" ? (input.value === "" ? null : Number(input.value)) : input.value]));
        try {
          const saved = await api(row ? url + "/" + row.id : url, {
            method: row ? "PUT" : "POST", body: JSON.stringify(body)
          });
          const notice = [t("Saved", "Tallennettu"), saved.reference, saved.code].filter(Boolean).join(" · ");
          if (finish) finish(notice);
          else show(item, null, notice);
        } catch (error) {
          errorBox.textContent = error.message;
          save.disabled = cancel.disabled = false;
        }
      };
      panel.replaceChildren(form);
      fields[0]?.[1].focus();
    }
    async function load() {
      const request = ++sequence;
      const readOnly = demo?.checked;
      if (create) create.disabled = true;
      status.textContent = t("Loading…", "Ladataan…");
      results.replaceChildren();
      try {
        const response = await api((readOnly ? base + "/records?demo=true&q=" : url + "?q=") + encodeURIComponent(query.value));
        if (request !== sequence || !panel.contains(results)) return;
        if (!readOnly) data = response;
        if (demo) demo.disabled = false;
        if (selection?.id) {
          await openDetail(selection.id, false, message, selection.sectionIndex);
          return;
        }
        if (selection?.demo && demo && !readOnly) {
          selection = null;
          demo.checked = true;
          return load();
        }
        const columns = Object.entries(data.columns);
        if (create) create.disabled = Boolean(readOnly);
        if (!readOnly && data.fields.some(field => field.required && field.options?.length === 0)) {
          if (create) create.disabled = true;
          const source = menu.items.find(other => other.id === (data.prerequisite || item.source));
          if (source) button(results, label(source.create || source.title), () => show(source, {}), true);
          seed = null;
        }
        if (seed && !readOnly) { edit(null, seed); seed = null; return; }
        const count = response.rows.length;
        status.textContent = [message, readOnly && t("Demo data", "Esimerkkidata"),
          count ? t("Showing ", "Näytetään ") + count : t("No records found.", "Ei tietueita.")].filter(Boolean).join(" · ");
        message = "";
        if (!count) return;
        const links = menu.items.filter(other => other.source === item.id);
        const actions = item.detail || (!readOnly && (item.edit || links.length));
        results.insertAdjacentHTML("beforeend", `<table class="data-table"><thead><tr>${columns.map(([, title]) =>
          `<th>${escapeHtml(label(title))}</th>`).join("")}${actions ? "<th></th>" : ""}</tr></thead><tbody></tbody></table>`);
        const body = results.querySelector("tbody");
        for (const row of response.rows) {
          const tr = body.insertRow();
          for (const [key] of columns) tr.insertCell().textContent = row[key] || "–";
          if (actions) {
            const cell = tr.insertCell();
            if (item.detail) button(cell, t("Open", "Avaa"), () => openDetail(row.id, readOnly), true);
            if (!readOnly && item.edit) button(cell, label(item.edit), () => edit(row));
            if (!readOnly) for (const link of links) button(cell, label(link.create), () => show(link, {[link.source_field]: row[link.source_key]}));
          }
        }
      } catch (error) { if (request === sequence) status.textContent = error.message; }
    }
    search.onsubmit = event => { event.preventDefault(); load(); };
    if (selection?.id && selection.demo) await openDetail(selection.id, true, "", selection.sectionIndex);
    else await load();
  }
  home();
}

function renderPluginRecords(id) {
  const t = settingsText;
  viewCode.textContent = id.toUpperCase();
  viewTitle.textContent = t("Add-ons", "Lisäosat") + " / " + id.toUpperCase();
  contentGrid.innerHTML = `<section class="plugin-panel">
    <form class="plugin-toolbar">
      <button type="button" class="registry-button">‹ ${t("Projects", "Projektit")}</button>
      <input type="search" maxlength="100" aria-label="${t("Search", "Haku")}" placeholder="${t("Reference, code or name", "Viite, koodi tai nimi")}">
      <button class="registry-button registry-primary">${t("Search", "Hae")}</button>
      <label><input type="checkbox"> ${t("Demo data", "Esimerkkidata")}</label>
    </form>
    <p role="status"></p><div></div></section>`;
  const panel = contentGrid.firstElementChild;
  const form = panel.querySelector("form");
  const demo = form.querySelector("[type=checkbox]");
  const input = form.querySelector("[type=search]");
  const status = panel.querySelector("p");
  const results = panel.lastElementChild;
  const labels = {product_ref: t("Reference", "Viite"), name: t("Name", "Nimi"),
    code: t("Code", "Koodi"), version: t("Version", "Versio")};
  let sequence = 0;
  async function load() {
    const request = ++sequence;
    status.textContent = t("Loading…", "Ladataan…");
    results.replaceChildren();
    try {
      const params = new URLSearchParams({q: input.value, demo: demo.checked});
      const data = await api("/api/plugins/" + id + "/records?" + params);
      if (request !== sequence) return;
      status.textContent = (data.demo ? t("Demo data", "Esimerkkidata") : t("Database", "Tietokanta"))
        + " · " + data.prefix + "-… · " + (data.rows.length
          ? t("Showing", "Näytetään") + " " + data.rows.length : t("No records found.", "Ei tietueita."));
      if (data.rows.length) results.innerHTML = `<table class="data-table"><thead><tr>
        ${data.columns.map(key => `<th>${escapeHtml(labels[key] || key)}</th>`).join("")}</tr></thead>
        <tbody>${data.rows.map(row => `<tr>${data.columns.map(key => `<td>${escapeHtml(row[key] ?? "–")}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
    } catch (error) { if (request === sequence) status.textContent = error.message; }
  }
  form.querySelector("button").onclick = () => switchView("menu", "Projects");
  form.onsubmit = event => { event.preventDefault(); load(); };
  demo.onchange = () => { input.value = ""; load(); };
  load();
}

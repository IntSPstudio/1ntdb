function projectPanel(title) {
  const panel = document.createElement("section");
  panel.className = "panel order-panel project-panel";
  panel.dataset.projectEditor = "";
  panel.innerHTML = `<header><h2>${title}</h2>
    <button class="table-action" type="button">${settingsText("Cancel", "Peruuta")}</button></header>
    <p role="status">${settingsText("Loading…", "Ladataan…")}</p>`;
  panel.querySelector("button").onclick = renderProjectsMenu;
  contentGrid.replaceChildren(panel);
  return panel;
}

async function openProjectPicker() {
  const t = settingsText;
  const panel = projectPanel(t("Open project", "Avaa projekti"));
  const status = panel.querySelector("p");
  let projects;
  try {
    projects = await api("/api/projects");
  } catch (error) {
    status.textContent = error.message;
    return;
  }
  panel.insertAdjacentHTML("beforeend", `<form class="editor-form">
    <label class="span-2">${t("Search by name or reference", "Hae nimellä tai viitteellä")}
      <input type="search" autocomplete="off"></label>
    <label class="span-2">${t("Project", "Projekti")}<select required></select></label>
    <footer class="span-2"><button class="registry-button registry-primary">${t("Edit project", "Muokkaa projektia")}</button>
      <button type="button" class="registry-button">${t("New project", "Uusi projekti")}</button></footer>
  </form>`);
  const form = panel.querySelector("form");
  const search = form.querySelector("input");
  const select = form.querySelector("select");
  form.querySelector('[type="button"]').onclick = () => projectEditor();
  search.oninput = () => {
    const query = search.value.trim().toLocaleLowerCase();
    const matches = projects.filter(row => projectLabel(row).toLocaleLowerCase().includes(query));
    select.replaceChildren(...matches.map(row => new Option(projectLabel(row), row.id)));
    const exact = matches.find(row => row.public_ref === query);
    if (exact) select.value = exact.id;
    form.querySelector("button").disabled = !matches.length;
    status.textContent = matches.length ? "" : t("No matching projects.", "Projekteja ei löytynyt.");
  };
  form.onsubmit = event => {
    event.preventDefault();
    if (select.value) projectEditor(Number(select.value));
  };
  search.oninput();
  search.focus();
}

function projectLabel(row) {
  return row.public_ref + " · " + row.title;
}

function projectClosed(row, now) {
  const time = row.closes_time || "23:59:59";
  const end = row.closes_on + "T" + (time.length === 5 ? time + ":00" : time);
  return Boolean(row.closes_on && now > end);
}

function projectStatus(row, now) {
  if (projectClosed(row, now)) return "closed";
  if (row.completed_on) return "completed";
  if (row.status_id !== 1) return String(row.status_id);
  return row.start_date && row.start_date > now.slice(0, 10) ? "planned" : "active";
}

function filterProjects(rows, filters, now) {
  const query = filters.search.trim().toLocaleLowerCase();
  const matches = (filter, id) => !filter || filter === String(id ?? "none");
  return rows.filter(row => matches(filters.group, row.group_id) && matches(filters.category, row.class_id)
    && (!filters.status || projectStatus(row, now) === filters.status)
    && projectLabel(row).toLocaleLowerCase().includes(query));
}

function projectBranches(rows) {
  const groups = new Map();
  for (const row of rows) {
    if (!groups.has(row.group_id)) groups.set(row.group_id, {count: 0, classes: new Map()});
    const group = groups.get(row.group_id);
    group.count++;
    if (!group.classes.has(row.class_id)) group.classes.set(row.class_id, []);
    group.classes.get(row.class_id).push(row);
  }
  return groups;
}

async function allProjects(filters = {tree: false, search: "", group: "", category: "", status: "", collapsed: new Set()}) {
  const t = settingsText;
  const panel = projectPanel(t("All projects", "Kaikki projektit"));
  panel.classList.add("project-browser");
  panel.querySelector("button").textContent = t("Back", "Takaisin");
  const count = panel.querySelector('[role="status"]');
  let rows, groups, classes;
  try {
    [rows, groups, classes] = await Promise.all(["", "/groups", "/classes"].map(path => api("/api/projects" + path)));
  } catch (error) {
    count.textContent = error.message;
    return;
  }
  const labels = new Map([
    ["active", t("Active", "Aktiivinen")], ["planned", t("Planned", "Suunniteltu")],
    ["completed", t("Completed", "Valmistunut")], ["closed", t("Closed", "Suljettu")],
    ["0", t("Inactive", "Ei aktiivinen")], ["2", t("In use", "Käytössä")],
    ["3", t("On hold", "Tauolla")], ["6", t("Expired", "Vanhentunut")],
  ]);
  const ungrouped = t("No group", "Ei ryhmää"), unclassified = t("No class", "Ei luokkaa");
  const groupTitle = t("Group", "Ryhmä"), classTitle = t("Class", "Luokka"), statusTitle = t("Status", "Tila");
  const names = items => new Map(items.map(item => [item.id, item.name +
    (item.status_id === 0 ? t(" (archived)", " (arkistoitu)") : "")]));
  const groupNames = names(groups), classNames = names(classes);
  const ranks = new Map(groups.map((item, index) => [item.id, index]));
  const classRanks = new Map(classes.map((item, index) => [item.id, index]));
  const groupName = id => groupNames.get(id) ?? ungrouped;
  const className = id => classNames.get(id) ?? unclassified;
  const all = t("All", "Kaikki");
  const select = (key, label) => `<label class="settings-field">${label}<select data-${key}></select></label>`;
  panel.insertAdjacentHTML("beforeend", `<div class="registry-toolbar">
    <button class="registry-button" data-list>${t("List", "Lista")}</button>
    <button class="registry-button" data-tree>${t("Tree", "Puu")}</button>
    <button type="button" class="registry-button" data-filters aria-controls="project-filters" aria-expanded="false">${t("Filters", "Rajaukset")}</button>
  </div>
  <div class="registry-fields" id="project-filters">
    <label class="settings-field">${t("Name or reference", "Nimi tai viite")}<input type="search"></label>
    ${select("group", groupTitle)}${select("category", classTitle)}${select("status", statusTitle)}
    <button class="registry-button" data-clear>${t("Clear filters", "Tyhjennä rajaukset")}</button>
  </div><div class="registry-scroll" data-results></div>`);
  const find = key => panel.querySelector(`[data-${key}]`);
  const search = panel.querySelector("input");
  const group = find("group"), category = find("category"), status = find("status"), results = find("results");
  const edit = id => projectEditor(id, () => allProjects(filters));
  const toggle = find("filters");
  function showFilters(open) {
    filters.expanded = open;
    panel.classList.toggle("tools-open", open);
    toggle.setAttribute("aria-expanded", String(open));
  }
  showFilters(Boolean(filters.expanded));
  toggle.onclick = () => showFilters(!filters.expanded);
  search.value = filters.search;
  group.replaceChildren(new Option(all, ""), new Option(ungrouped, "none"),
    ...groups.map(g => new Option(groupName(g.id), g.id)));
  group.value = filters.group;
  function setClasses() {
    const choices = classes.filter(c => !group.value || String(c.group_id) === group.value);
    category.replaceChildren(new Option(all, ""), new Option(unclassified, "none"),
      ...choices.map(c => new Option(group.value ? className(c.id) : groupName(c.group_id) + " / " + className(c.id), c.id)));
    category.value = filters.category;
    category.disabled = group.value === "none";
  }
  setClasses();
  const label = key => labels.get(key) ?? statusTitle + " " + key;
  const currentTime = () => wallTime(Date.now(), dateTimeFormat(state.preferences.time_zone));
  const initialTime = currentTime();
  const statuses = new Set(["active", "planned", "completed", "closed", ...rows.map(row => projectStatus(row, initialTime))]);
  if (filters.status) statuses.add(filters.status);
  status.replaceChildren(new Option(all, ""), ...[...statuses].map(key => new Option(label(key), key)));
  status.value = filters.status;

  const link = row => `<button type="button" class="project-link" data-edit="${row.id}"><span>${escapeHtml(row.public_ref)}</span> ${escapeHtml(row.title)}</button>`;
  const branch = (key, name, size, body) => `<details data-branch="${key}" ${filters.collapsed.has(key) ? "" : "open"}>
    <summary>${escapeHtml(name)} <small>(${size})</small></summary>${body}</details>`;
  function tree(matches, stateLabel) {
    const branches = projectBranches(matches);
    const ordered = (map, order) => [...map.keys()].sort((a, b) =>
      (order.get(a) ?? order.size) - (order.get(b) ?? order.size));
    return ordered(branches, ranks).map(id => {
      const {count, classes} = branches.get(id);
      const children = ordered(classes, classRanks).map(cid => {
        const projects = classes.get(cid);
        const body = projects.map(row => `<div class="project-leaf">${link(row)}<span>${stateLabel(row)}</span></div>`).join("");
        return branch(`c-${id}-${cid}`, className(cid), projects.length, body);
      }).join("");
      return branch("g-" + id, groupName(id), count, children);
    }).join("");
  }
  function list(matches, stateLabel) {
    const headers = [t("Project", "Projekti"), groupTitle, classTitle, statusTitle];
    return `<table class="registry-table"><thead><tr>${headers.map(h => `<th scope="col">${h}</th>`).join("")}</tr></thead>
      <tbody>${matches.map(row => `<tr><td>${link(row)}</td>
        <td>${escapeHtml(groupName(row.group_id))}</td><td>${escapeHtml(className(row.class_id))}</td>
        <td>${stateLabel(row)}</td></tr>`).join("")}</tbody></table>`;
  }
  function draw() {
    Object.assign(filters, {group: group.value, category: category.value, status: status.value, search: search.value});
    find("list").setAttribute("aria-pressed", String(!filters.tree));
    find("tree").setAttribute("aria-pressed", String(filters.tree));
    const now = currentTime();
    const matches = filterProjects(rows, filters, now);
    count.textContent = t("Projects", "Projektit") + " · " + matches.length + " / " + rows.length;
    const stateLabel = row => escapeHtml(label(projectStatus(row, now)));
    results.innerHTML = matches.length ? (filters.tree ? tree : list)(matches, stateLabel)
      : `<p>${rows.length ? t("No matching projects.", "Projekteja ei löytynyt.") : t("No projects yet.", "Ei vielä projekteja.")}</p>`;
  }
  results.onclick = event => {
    const target = event.target.closest("[data-edit]");
    if (target) edit(Number(target.dataset.edit));
  };
  results.addEventListener("toggle", event => {
    const item = event.target;
    if (item.open) filters.collapsed.delete(item.dataset.branch);
    else filters.collapsed.add(item.dataset.branch);
  }, true);
  find("list").onclick = () => { filters.tree = false; draw(); };
  find("tree").onclick = () => { filters.tree = true; draw(); };
  group.onchange = () => { filters.category = ""; setClasses(); draw(); };
  category.onchange = status.onchange = search.oninput = draw;
  find("clear").onclick = () => {
    search.value = group.value = status.value = filters.category = "";
    filters.collapsed.clear();
    setClasses();
    draw();
  };
  draw();
}

function timtraMatches(rows, query, now) {
  const search = query.trim().toLocaleLowerCase();
  return rows.filter(row => !projectClosed(row, now) && projectLabel(row).toLocaleLowerCase().includes(search));
}

async function openTimtraProjectPicker({switching, chooseOnly, now: serverNow, onSelect}) {
  const t = settingsText;
  const dialog = document.createElement("dialog");
  dialog.className = "station-price-dialog";
  dialog.classList.add("timtra-picker");
  const title = chooseOnly ? t("Select project", "Valitse projekti") : switching ? t("Switch project", "Vaihda projektia") : t("Start project", "Aloita projekti");
  dialog.setAttribute("aria-label", title);
  dialog.innerHTML = `<form class="editor-form">
    <h2 class="span-2">${title}</h2>
    <label class="span-2">${t("Filter by name or reference", "Rajaa nimellä tai viitteellä")}
      <input type="search" autocomplete="off" autofocus></label>
    <label class="span-2">${t("Project", "Projekti")}<select required></select></label>
    <p class="span-2" role="status">${t("Loading…", "Ladataan…")}</p>
    <div class="form-actions"><button type="submit" disabled>${chooseOnly ? t("Select", "Valitse") : switching ? t("Switch", "Vaihda") : t("Start", "Aloita")}</button>
    <button type="button">${t("Cancel", "Peruuta")}</button></div></form>`;
  const form = dialog.querySelector("form");
  const search = form.querySelector("input");
  const select = form.querySelector("select");
  const status = form.querySelector("p");
  const submit = form.querySelector('[type="submit"]');
  form.querySelector('[type="button"]').onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
  const now = () => wallTime(serverNow(), dateTimeFormat(state.preferences.time_zone));
  let rows = [];
  function draw() {
    const instant = now();
    const matches = timtraMatches(rows, search.value, instant);
    select.replaceChildren(new Option(t("Select a project", "Valitse projekti"), ""),
      ...matches.map(row => new Option(projectLabel(row), row.id)));
    select.disabled = !matches.length;
    submit.disabled = true;
    status.textContent = !matches.length && !timtraMatches(rows, "", instant).length
      ? t("No open projects. Enable Visible in Timtra on a project.", "Ei avoimia projekteja. Valitse projektin tiedoissa Näytä Timtrassa.")
      : matches.length ? "" : t("No matching projects.", "Projekteja ei löytynyt.");
  }
  select.onchange = () => { submit.disabled = !select.value; };
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled || !select.value) return;
    const id = Number(select.value);
    submit.disabled = search.disabled = select.disabled = true;
    try {
      rows = await api("/api/projects/timtra");
      if (!dialog.open) return;
      const project = timtraMatches(rows, search.value, now()).find(row => row.id === id);
      if (!project) {
        draw();
        status.textContent = t("Project no longer available.", "Projekti ei ole enää valittavissa.");
        return;
      }
      dialog.close();
      onSelect(project);
    } catch (error) {
      status.textContent = error.message;
      submit.disabled = false;
    } finally {
      search.disabled = false;
      if (select.value) select.disabled = false;
    }
  };
  try {
    rows = await api("/api/projects/timtra");
    search.oninput = draw;
    draw();
  } catch (error) {
    status.textContent = error.message;
  }
}

function projectPayload(form) {
  const data = {};
  for (const [key, value] of new FormData(form)) {
    data[key] = value.trim() || null;
    if (key.endsWith("_id") && data[key]) data[key] = Number(data[key]);
  }
  for (const key of ["visible_in_timtra", "is_long_term"]) data[key] = form.elements[key].checked;
  return data;
}

function projectChoices(select, rows, current, label, empty) {
  const options = rows.map(row => new Option(label(row), row.id));
  if (current && !rows.some(row => row.id === current)) {
    options.push(new Option(settingsText("Unavailable", "Ei käytettävissä") + " · " + current, current));
  }
  select.replaceChildren(new Option(empty, ""), ...options);
  select.value = current ?? "";
}

async function projectEditor(id = null, back = renderProjectsMenu) {
  const t = settingsText;
  const title = id ? t("Edit project", "Muokkaa projektia") : t("New project", "Uusi projekti");
  const panel = projectPanel(title);
  const status = panel.querySelector("p");
  const cancel = panel.querySelector("button");
  cancel.onclick = back;
  const path = "/api/projects";
  let row, groups, classes, projects, contacts;
  try {
    [row, groups, classes, projects, contacts] = await Promise.all([
      id ? api(path + "/" + id) : {}, api(path + "/groups"), api(path + "/classes"),
      api(path), api("/api/settings/contacts"),
    ]);
  } catch (error) {
    status.textContent = error.message;
    return;
  }
  if (id) panel.querySelector("h2").textContent = title + " · " + row.public_ref;
  status.textContent = "";
  const form = document.createElement("form");
  form.className = "editor-form";
  const choice = (key, label) => `<label>${label}<select name="${key}"></select></label>`;
  const check = (key, label) => `<label class="project-check"><input type="checkbox" name="${key}">${label}</label>`;
  const when = (key, clock, label) => `<label>${label}<span class="project-moment">
    <input type="date" name="${key}" min="1000-01-01" max="9999-12-31">
    <input type="time" step="1" name="${clock}" aria-label="${label} · ${t("Time","Kellonaika")}"></span></label>`;
  form.innerHTML = `
    <label class="span-2">${t("Project name", "Projektin nimi")} *
      <input name="title" maxlength="255" required></label>
    ${choice("group_id", t("Project group", "Projektiryhmä"))}
    ${choice("class_id", t("Project class", "Projektiluokka"))}
    ${choice("parent_project_id", t("Parent project", "Yläprojekti"))}
    ${choice("client_ref", t("Client", "Asiakas"))}
    <label class="span-2">${t("Location", "Sijainti")}<input name="location" maxlength="255"></label>
    ${check("is_long_term", t("Long-term project", "Pitkäaikainen projekti"))}
    ${check("visible_in_timtra", t("Visible in Timtra", "Näytä Timtrassa"))}
    ${when("start_date", "start_time", t("Start", "Aloitus"))}
    ${when("expected_completion_on", "expected_completion_time", t("Expected completion", "Arvioitu valmistuminen"))}
    ${when("completed_on", "completed_time", t("Completed", "Valmistunut"))}
    ${when("closes_on", "closes_time", t("Closes", "Sulkeutuu"))}
    <label class="span-2">${t("Description", "Kuvaus")}<textarea name="info" maxlength="10000"></textarea></label>
    <footer class="span-2"><button class="registry-button registry-primary">${id ? t("Save", "Tallenna") : t("Create project", "Luo projekti")}</button>
      <span role="alert"></span></footer>`;
  panel.append(form);
  const fields = form.elements;
  for (const input of form.querySelectorAll("input, textarea")) {
    if (input.type === "checkbox") input.checked = row[input.name] === true;
    else input.value = row[input.name] ?? "";
  }
  const none = t("None", "Ei valintaa");
  const categoryLabel = item => item.name + (item.status_id === 1 ? "" : t(" (archived)", " (arkistoitu)"));
  projectChoices(fields.group_id, groups.filter(g => g.status_id === 1 || g.id === row.group_id),
    row.group_id, categoryLabel, none);
  function setClasses(current) {
    const group = Number(fields.group_id.value);
    const available = classes.filter(c => c.group_id === group &&
      ((c.status_id === 1 && c.group_status === 1) || c.id === row.class_id));
    projectChoices(fields.class_id, available, current, categoryLabel, none);
    fields.class_id.disabled = !group;
  }
  fields.group_id.onchange = () => setClasses(null);
  setClasses(row.class_id);
  const parents = new Map(projects.map(p => [p.id, p.parent_project_id]));
  const validParent = project => {
    const seen = new Set([id]);
    for (let key = project.id; key; key = parents.get(key)) {
      if (seen.has(key)) return false;
      seen.add(key);
    }
    return true;
  };
  projectChoices(fields.parent_project_id, projects.filter(validParent), row.parent_project_id, projectLabel, none);
  const prefix = state.entityPrefixes.get("contact");
  const clients = prefix ? contacts.map(c => ({name: c.name, id: prefix + "-" + c.id})) : [];
  projectChoices(fields.client_ref, clients, row.client_ref, client => client.name, none);
  const submit = form.querySelector("button");
  const errorBox = form.querySelector('[role="alert"]');
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    const data = projectPayload(form);
    if (!data.title) {
      errorBox.textContent = t("Enter a project name.", "Anna projektin nimi.");
      fields.namedItem("title").focus();
      return;
    }
    submit.disabled = cancel.disabled = true;
    errorBox.textContent = "";
    try {
      const result = await api(id ? path + "/" + id : path, {
        method: id ? "PUT" : "POST", body: JSON.stringify(data),
      });
      if (contentGrid.contains(panel)) {
        back();
        showNotice(t("Project saved", "Projekti tallennettu") + " · " + result.public_ref, "success");
      } else {
        form.remove();
        cancel.textContent = t("Back", "Takaisin");
        status.textContent = t("Project saved", "Projekti tallennettu") + " · " + result.public_ref;
      }
    } catch (error) {
      errorBox.textContent = error.message;
    } finally {
      submit.disabled = cancel.disabled = false;
    }
  };
  fields.namedItem("title").focus();
}

// Portal favorites store filters for an existing destination, never result rows.
function favoritesFor(viewNumber) {
  const views = Array.isArray(viewNumber) ? viewNumber : [viewNumber];
  return state.savedViews.filter(item => views.includes(item.view_number));
}

function favoriteSource(item) {
  return item.view_number === 1110 ? settingsText("Inventory", "Oma varasto") : settingsText("Catalog", "Katalogi");
}

function favoriteTiles(viewNumber) {
  const items = favoritesFor(viewNumber);
  const empty = state.favoritesUnavailable
    ? settingsText("Favorites could not be loaded.", "Suosikkeja ei voitu ladata.")
    : settingsText("No favorites yet.", "Ei vielä suosikkeja.");
  return `<section class="settings-group settings-group-4">
    <h3>${settingsText("Favorites", "Suosikit")}</h3>
    ${items.length ? `<div class="settings-tiles">${items.map(item =>
      `<button type="button" class="settings-tile" data-favorite="${item.id}"><span>${escapeHtml(item.name)}</span><small>${favoriteSource(item)}</small></button>`
    ).join("")}</div>` : `<p class="favorite-empty">${empty}</p>`}
  </section>`;
}

function favoriteDialog(title) {
  const dialog = document.createElement("dialog");
  dialog.className = "station-price-dialog favorite-dialog";
  dialog.setAttribute("aria-label", title);
  dialog.innerHTML = `<h2>${escapeHtml(title)}</h2><div data-body></div><p role="alert"></p>
    <button class="table-action" type="button" data-close>${settingsText("Close", "Sulje")}</button>`;
  dialog.querySelector("[data-close]").onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  return dialog;
}

async function changeFavorite(dialog, method, id, data) {
  const token = state.accessToken;
  const buttons = dialog.querySelectorAll("button");
  buttons.forEach(button => button.disabled = true);
  dialog.oncancel = event => event.preventDefault();
  const alert = dialog.querySelector("[role=alert]");
  alert.textContent = "";
  try {
    const saved = await api("/api/saved-views" + (id ? "/" + id : ""), {method, body: JSON.stringify(data)});
    if (token !== state.accessToken) return false;
    state.savedViews = state.savedViews.filter(item => item.id !== id);
    if (saved) state.savedViews.push(saved);
    state.savedViews.sort((a,b) => a.sort_order - b.sort_order || a.id - b.id);
    for (const tab of state.openWorkspaces) {
      if (tab.content?.querySelector("[data-favorite-menu]")) tab.content = null;
      if (id && tab.favoriteId === id) {
        if (tab.content?.querySelector(".product-list")) tab.content = null;
        tab.label = saved?.name || favoriteSource({view_number:tab.mode === "inventory" ? 1110 : 1101});
        if (!saved) delete tab.favoriteId;
      }
    }
    renderChrome();
    return true;
  } catch (error) {
    alert.textContent = error.message;
    return false;
  } finally {
    buttons.forEach(button => button.disabled = false);
    dialog.oncancel = null;
  }
}

function saveFavorite(viewNumber, filters, current, suggestedName) {
  const t = settingsText;
  const dialog = favoriteDialog(t("Save as favorite", "Tallenna suosikiksi"));
  dialog.querySelector("[data-body]").innerHTML = `<form class="editor-form">
    <label>${t("Name", "Nimi")}<input name="title" maxlength="80" required autofocus></label>
    <div class="form-actions">
      ${current ? `<button type="submit" value="update" class="table-action">${t("Update favorite", "Päivitä suosikki")}</button>` : ""}
      <button type="submit" value="create" class="table-action">${current ? t("Save a copy", "Tallenna kopio") : t("Save", "Tallenna")}</button>
    </div></form>`;
  const form = dialog.querySelector("form");
  form.elements.title.value = current?.name || suggestedName || "";
  form.onsubmit = async event => {
    event.preventDefault();
    const update = event.submitter?.value === "update";
    const name = form.elements.title.value.trim();
    const items = favoritesFor(viewNumber);
    if (!name || items.some(item => (!update || item.id !== current.id) && item.name.toLowerCase() === name.toLowerCase())) {
      dialog.querySelector("[role=alert]").textContent = t("Choose a unique name.", "Anna nimi, joka ei ole jo käytössä.");
      return;
    }
    const sort_order = update ? current.sort_order : Math.min(999999, (items.at(-1)?.sort_order || 0) + 10);
    if (await changeFavorite(dialog, update ? "PUT" : "POST", update ? current.id : null,
        {view_number: viewNumber, name, filters, sort_order})) {
      dialog.close();
      render();
      showNotice(t("Favorite saved.", "Suosikki tallennettu."), "success");
    }
  };
  dialog.showModal();
  form.elements.title.select();
}

function manageFavorites(viewNumber, open) {
  const t = settingsText;
  const dialog = favoriteDialog(t("Manage favorites", "Hallitse suosikkeja"));
  const body = dialog.querySelector("[data-body]");
  function refresh() {
    body.replaceChildren();
    const items = favoritesFor(viewNumber);
    if (!items.length) body.textContent = t("No favorites yet.", "Ei vielä suosikkeja.");
    for (const item of items) {
      const form = document.createElement("form");
      form.className = "editor-form";
      form.innerHTML = `<strong>${favoriteSource(item)}</strong><label>${t("Name", "Nimi")}<input required maxlength="80" name="title"></label>
        <label>${t("Order", "Järjestys")}<input type="number" min="0" max="999999" required name="position"></label>
        <div class="form-actions">
          <button type="button" class="table-action" data-open>${t("Open", "Avaa")}</button>
          <button type="submit" class="table-action">${t("Save", "Tallenna")}</button>
          <button type="button" class="table-action danger-action" data-remove>${t("Delete", "Poista")}</button>
        </div>`;
      form.elements.title.value = item.name;
      form.elements.position.value = item.sort_order;
      form.querySelector("[data-open]").onclick = () => { dialog.close(); open(item); };
      form.querySelector("[data-remove]").onclick = async () => {
        if (confirm(t("Delete favorite", "Poistetaanko suosikki") + " “" + item.name + "”?") &&
            await changeFavorite(dialog, "DELETE", item.id)) refresh();
      };
      form.onsubmit = async event => {
        event.preventDefault();
        const name = form.elements.title.value.trim();
        if (!name || items.some(other => other.view_number === item.view_number && other.id !== item.id && other.name.toLowerCase() === name.toLowerCase())) {
          dialog.querySelector("[role=alert]").textContent = t("Choose a unique name.", "Anna yksilöllinen nimi.");
          return;
        }
        const {id, ...data} = item;
        if (await changeFavorite(dialog, "PUT", id, {...data, name, sort_order: Number(form.elements.position.value)})) refresh();
      };
      body.append(form);
    }
  }
  refresh();
  dialog.showModal();
}

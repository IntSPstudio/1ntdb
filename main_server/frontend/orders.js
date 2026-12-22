function financeTabLabel(mode) {
  const t = settingsText;
  return ({
    receipts: t("Receipt bank","Kuittipankki"),
    expense: t("Add expense", "Lisää kulu"),
    orders: t("Orders", "Tilaukset"),
    "new-order": t("New order", "Uusi tilaus"),
    pending: t("Pending confirmation", "Vahvistettavat")
  })[mode] || t("Transactions", "Tapahtumat");
}

function orderMoney(minor, currency) {
  if (minor == null) return "—";
  if (!/^[A-Z]{3}$/.test(currency || "")) return String(minor / 100);
  return (minor / 100).toLocaleString(settingsText("en-GB", "fi-FI"), {style: "currency", currency});
}

function orderTotal(order, signed = false) {
  const currency = order.items[0]?.currency;
  if (!order.items.length || order.items.some(i => i.unit_price_minor == null || i.currency !== currency)) return null;
  const total = order.items.reduce((sum, i) => sum + i.quantity * i.unit_price_minor, 0);
  return signed && order.order_type !== "shipped_sale" ? -total : total;
}

async function pendingList(root, types) {
  const t = settingsText;
  root.innerHTML = `<h2>${financeTabLabel("pending")}</h2><p role="status">${t("Loading…", "Ladataan…")}</p>
    <ul class="pending-list"></ul>`;
  const status = root.querySelector("p");
  const list = root.querySelector("ul");
  try {
    const [expenses, orders, addresses] = await Promise.all([
      api(expensePath + "?pending=true"), api("/api/orders"), api("/api/settings/addresses")
    ]);
    const venues = new Map(addresses.map(a => [a.id, a.name]));
    const rows = expenses.map(row => pendingExpense(row, venues));
    for (const order of orders) {
      if (order.payment_review !== "pending") continue;
      rows.push({
        date: order.ordered_on, ref: order.ref, title: order.title,
        detail: [types[order.order_type], order.store_name || order.counterparty].filter(Boolean).join(" · "),
        amount: orderTotal(order, true),
        currency: order.items[0]?.currency, review: () => renderOrders("pending", order)
      });
    }
    const timestamp = row => [row.date, row.time].filter(Boolean).join(" ");
    rows.sort((a, b) => timestamp(b).localeCompare(timestamp(a)));
    status.hidden = rows.length > 0;
    status.textContent = rows.length ? "" : t("Nothing awaiting confirmation.", "Ei vahvistettavia tapahtumia.");
    for (const row of rows) {
      const item = document.createElement("li");
      item.innerHTML = `<div><time></time><small></small></div><div><b></b><small></small></div>
        <strong></strong><button class="table-action">${t("Review", "Tarkista")}</button>`;
      item.querySelector("time").textContent = timestamp(row) || "—";
      item.querySelector("small").textContent = row.ref || "";
      item.querySelector("b").textContent = row.title;
      item.querySelector("b + small").textContent = row.detail;
      item.querySelector("strong").textContent = orderMoney(row.amount, row.currency);
      const button = item.querySelector("button");
      button.setAttribute("aria-label", button.textContent + " · " + row.title);
      button.onclick = row.review;
      list.append(item);
    }
  } catch (e) { status.textContent = e.message; }
}

async function renderOrders(mode, selected = null) {
  const t = settingsText;
  const root = document.createElement("section");
  root.className = "panel order-panel";
  contentGrid.replaceChildren(root);
  const types = {
    online_purchase: t("Purchase", "Osto"),
    pickup_delivery: t("Pickup for someone", "Nouto toiselle"),
    shipped_sale: t("Sale", "Myynti")
  };
  if (mode === "pending" && !selected) return pendingList(root, types);
  const next = mode === "new-order" ? "orders" : "new-order";
  const label = selected ? t("Back", "Takaisin") : financeTabLabel(next);
  root.innerHTML = `<header><h2>${selected ? t("Review order", "Tarkista tilaus") : financeTabLabel(mode)}</h2>
    <button class="table-action">${label}</button></header>
    <p role="status">${t("Loading…", "Ladataan…")}</p><div></div>`;
  const action = root.querySelector("header button");
  const openNext = () => selected ? renderOrders("pending") : switchView("finance", next);
  action.onclick = openNext;
  const status = root.querySelector("p");
  const body = root.lastElementChild;
  try {
    const [addresses, contacts, orders] = await Promise.all([
      api("/api/settings/addresses"),
      api("/api/settings/contacts"),
      selected ? [selected] : mode === "new-order" ? [] : api("/api/orders")
    ]);
    status.textContent = "";
    if (mode === "new-order") {
      orderEditor(body, addresses, contacts, types);
      return;
    }
    const docs = new Map();
    if (orders.some(o => o.document_ids?.length)) {
      try {
        for (const doc of await api("/api/files")) docs.set(doc.id, doc);
      } catch {
        // Keep orders usable and retain the links even if file titles are unavailable.
      }
    }
    if (!selected) status.textContent = orders.length ? t("Orders", "Tilauksia") + " · " + orders.length : t("No orders here.", "Ei tilauksia.");
    for (const o of orders) {
      const card = document.createElement(selected ? "article" : "details");
      const address = addresses.find(a => a.id === o.store_address_id);
      const currency = o.items[0]?.currency;
      const total = orderTotal(o, Boolean(selected));
      const review = {pending:t("Pending","Odottaa vahvistusta"), confirmed:t("Confirmed","Vahvistettu"),
        dismissed:t("Dismissed","Ohitettu")}[o.payment_review] || "";
      const esc = escapeHtml;
      const heading = selected ? "header" : "summary";
      card.innerHTML = `<${heading}><span>${selected ? "" : "▸ "}${esc(o.ref)}</span><strong>${esc(o.title)}</strong>
        <span>${esc(types[o.order_type])} · ${esc(o.ordered_on || "—")}</span>
        <span>${review}</span><b>${esc(orderMoney(total, currency))}</b></${heading}>
        <p>${esc([o.store_name, address && addressChoiceLabel(address), o.counterparty].filter(Boolean).join(" · "))}</p>
        <p>${o.expected_on ? t("Expected / needed by", "Arvio / tarvepäivä") + " " + esc(o.expected_on) : ""}</p>
        <ul>${o.items.map(i => `<li>${esc(i.description)} ${esc(i.product_ref)}
          · ${i.quantity} × ${esc(orderMoney(i.unit_price_minor, i.currency))}</li>`).join("")}</ul>
        <p>${esc(o.note)}</p>`;
      body.append(card);
      for (const id of o.document_ids || []) {
        const doc = docs.get(id) || {id, title: t("Document", "Asiakirja") + " #" + id};
        bankButton(card, doc.title, () => previewFile(doc)).classList.add("order-document");
      }
      if (o.payment_review !== "confirmed") {
        const edit = document.createElement("button");
        edit.className = "table-action";
        edit.textContent = t("Edit order", "Muokkaa tilausta");
        edit.onclick = () => {
          const editor = document.createElement("div");
          editor.dataset.orderEdit = o.id;
          const heading = document.createElement("h3");
          heading.textContent = edit.textContent + " · " + o.ref;
          editor.append(heading);
          body.hidden = true;
          status.hidden = true;
          root.append(editor);
          action.textContent = t("Cancel", "Peruuta");
          action.onclick = () => {
            editor.remove();
            status.hidden = body.hidden = false;
            action.textContent = label;
            action.onclick = openNext;
            edit.focus();
          };
          orderEditor(editor, addresses, contacts, types, o, action, docs);
        };
        card.append(edit);
      }
      if (!selected) continue;
      const payment = document.createElement("form");
      payment.className = "editor-form";
      payment.innerHTML = `<label>${t("Payment date", "Maksupäivä")}<input type="date" name="paid_on" required></label>
        <button>${o.order_type === "shipped_sale" ? t("Confirm income", "Vahvista tulo") : t("Confirm expense", "Vahvista meno")}</button>
        <button type="button" class="table-action">${t("Dismiss payment", "Ohita maksu")}</button>`;
      card.append(payment);
      async function resolve(action) {
        const buttons = payment.querySelectorAll("button");
        buttons.forEach(b => b.disabled = true);
        try {
          const suffix = action === "dismiss" ? "?revision=" + o.revision : "";
          await api(`/api/orders/${o.id}/${action}${suffix}`, {method:"POST",
            body: action === "confirm" ? JSON.stringify({paid_on:payment.elements.paid_on.value,revision:o.revision}) : undefined});
          if (contentGrid.contains(card)) renderOrders("pending");
        } catch (e) {
          buttons.forEach(b => b.disabled = false);
          showNotice(e.message, "error");
        }
      }
      payment.onsubmit = e => { e.preventDefault(); resolve("confirm"); };
      payment.lastElementChild.onclick = () => {
        if (confirm(t("Keep the order without a payment?", "Säilytetäänkö tilaus ilman maksukirjausta?"))) resolve("dismiss");
      };
    }
  } catch (e) { status.textContent = e.message; }
}

function orderEditor(body, addresses, contacts, types, order = null, cancel = null, docs = new Map()) {
  const t = settingsText;
  const form = document.createElement("form");
  form.className = "editor-form";
  body.append(form);
  form.innerHTML = `
    <label>${t("Order type","Tilaustyyppi")}<select name="order_type"></select></label>
    <label>${t("Title","Otsikko")}<input required maxlength="255" name="title"></label>
    <label>${t("Store","Kauppa")}<input name="store_name" maxlength="255"></label>
    <label>${t("Store address","Myymälän osoite")}<select name="store_address_id"></select></label>
    <label><span data-party></span><select name="party_contact_id"></select></label>
    <label>${t("Or enter name","Tai kirjoita nimi")}<input name="counterparty" maxlength="255"></label>
    <label>${t("Ordered","Tilattu")}<input name="ordered_on" type="date"></label>
    <label><span data-due></span><input name="expected_on" type="date"></label>
    <label class="span-2">${t("Notes","Lisätiedot")}<textarea name="note" maxlength="2000"></textarea></label>
    <header class="span-2"><h3>${t("Products","Tuotteet")}</h3>
      <label>${t("Currency","Valuutta")}<select name="currency"></select></label></header>
    <datalist id="order-products"></datalist><div class="span-2" data-lines></div>
    <footer class="span-2"><button type="button" class="table-action" data-add>+ ${t("Add product","Lisää tuote")}</button>
      <strong>${t("Total","Yhteensä")} <output data-total></output></strong></footer>
    <label class="span-2 review-choice"><input type="checkbox" name="review"><span data-review></span></label>
    <p class="span-2" role="alert"></p>
    <div class="span-2 order-documents" aria-live="polite"></div>
    <footer class="form-actions order-actions">
      <button type="submit">${order ? t("Save changes","Tallenna muutokset") : t("Save order","Tallenna tilaus")}</button>
      <button type="button" data-documents>${t("Add document","Lisää asiakirja")}</button>
    </footer>`;
  const chosen = new Set(order?.document_ids || []);
  const attachments = form.querySelector(".order-documents");
  const attach = form.querySelector("[data-documents]");
  function drawAttachments() {
    attachments.replaceChildren();
    for (const id of chosen) {
      const doc = docs.get(id) || {id, title: t("Document", "Asiakirja") + " #" + id};
      const row = document.createElement("div");
      row.className = "bank-row";
      attachments.append(row);
      bankButton(row, doc.title, () => previewFile(doc));
      bankButton(row, t("Detach","Irrota"), () => { chosen.delete(id); drawAttachments(); });
    }
  }
  drawAttachments();
  attach.onclick = async () => {
    const dialog = bankDialog(t("Order documents", "Tilauksen asiakirjat"));
    const box = dialog.querySelector("div");
    const note = document.createElement("p");
    note.textContent = t("Files stay in File bank even if you cancel. Save the order to link them.",
      "Tiedostot säilyvät tiedostopankissa myös peruttaessa. Liitä ne tilaukseen tallentamalla tilaus.");
    box.append(note);
    const list = document.createElement("div");
    list.className = "bank-choices";
    const filter = document.createElement("input");
    filter.type = "search";
    filter.placeholder = t("Filter files", "Hae tiedostoja");
    filter.setAttribute("aria-label", filter.placeholder);
    filter.oninput = paint;
    function paint() {
      list.replaceChildren();
      const query = filter.value.trim().toLowerCase();
      const sorted = [...docs.values()].sort((a,b) => Number(chosen.has(b.id)) - Number(chosen.has(a.id)));
      for (const doc of sorted) {
        if (!doc.title.toLowerCase().includes(query)) continue;
        const label = document.createElement("label");
        label.className = "bank-pick";
        const input = document.createElement("input");
        input.type = "checkbox";
        input.checked = chosen.has(doc.id);
        input.onchange = () => {
          if (input.checked) chosen.add(doc.id);
          else chosen.delete(doc.id);
          drawAttachments();
        };
        label.append(input, doc.title + " · " + doc.mime_type.split("/")[1].toUpperCase());
        list.append(label);
      }
    }
    filePicker(box, () => "documents", doc => {
      if (!dialog.open) return;
      docs.set(doc.id, doc);
      chosen.add(doc.id);
      filter.value = "";
      paint();
      drawAttachments();
    }, true);
    const heading = document.createElement("h3");
    heading.textContent = t("Select from File bank", "Valitse tiedostopankista");
    box.append(heading, filter, list);
    paint();
    try {
      for (const doc of await api("/api/files")) docs.set(doc.id, doc);
      if (dialog.open) paint();
    } catch (err) {
      dialog.querySelector("[role=alert]").textContent = err.message;
    }
  };
  const f = form.elements;
  for (const [value,label] of Object.entries(types)) f.order_type.add(new Option(label,value));
  f.store_address_id.add(new Option("—",""));
  addresses.forEach(a => f.store_address_id.add(new Option(addressChoiceLabel(a),a.id)));
  f.party_contact_id.add(new Option("—",""));
  contacts.forEach(c => f.party_contact_id.add(new Option(c.name + " · #" + c.id,c.id)));
  for (const code of ["EUR","SEK","USD","GBP","NOK","DKK"]) f.currency.add(new Option(code,code));
  f.ordered_on.value = wallTime(Date.now(), dateTimeFormat(state.preferences.time_zone)).slice(0,10);
  const catalog = new Map();
  const suggestions = form.querySelector("datalist");
  for (const p of state.products) {
    const label = p.name + " · " + p.public_id;
    catalog.set(label,p);
    suggestions.append(new Option(productCodes(p).join(" · "), label));
  }
  function changeType() {
    const sale = f.order_type.value === "shipped_sale";
    const pickup = f.order_type.value === "pickup_delivery";
    f.store_name.parentElement.hidden = f.store_address_id.parentElement.hidden = sale;
    f.party_contact_id.parentElement.hidden = f.counterparty.parentElement.hidden = !sale && !pickup;
    f.expected_on.parentElement.hidden = sale;
    form.querySelector("[data-party]").textContent = sale ? t("Buyer","Ostaja") : t("Requester","Pyytäjä");
    form.querySelector("[data-due]").textContent = pickup ? t("Needed by","Tarvitaan viimeistään") : t("Expected arrival","Arvioitu saapuminen");
    form.querySelector("[data-review]").textContent = sale ? t("Send income for confirmation","Lähetä tulo vahvistettavaksi")
      : t("Send my expense for confirmation","Lähetä oma meno vahvistettavaksi");
    f.review.checked = false;
    f.party_contact_id.value = f.counterparty.value = "";
    f.counterparty.disabled = false;
  }
  f.party_contact_id.onchange = () => { f.counterparty.disabled = !!f.party_contact_id.value; };
  f.order_type.onchange = changeType;
  if (order) f.order_type.value = order.order_type || "online_purchase";
  changeType();
  if (order) {
    for (const key of ["title","store_name","store_address_id","party_contact_id","ordered_on","expected_on","note"]) {
      f[key].value = order[key] ?? "";
    }
    f.counterparty.value = order.party_contact_id ? "" : order.counterparty || "";
    f.party_contact_id.onchange();
    f.currency.value = order.items[0]?.currency || "EUR";
    f.review.checked = order.payment_review === "pending";
  }
  const lines = form.querySelector("[data-lines]");
  function readLines() {
    return [...lines.children].map(row => {
      const [name,qty,price] = row.querySelectorAll("input");
      const product = catalog.get(name.value.trim());
      const cents = price.value === "" ? null : Math.round(price.valueAsNumber * 100);
      row.querySelector("output").textContent = orderMoney(cents == null ? null : cents * Number(qty.value),f.currency.value);
      return {...(row.dataset.id ? {id:Number(row.dataset.id)} : {}),
        description:product?.name || name.value.trim(), product_id:product?.id || null,
        quantity:Number(qty.value), unit_price_minor:cents};
    });
  }
  function refresh() {
    const items = readLines();
    const total = items.some(i => i.unit_price_minor == null) ? null : items.reduce((v,i)=>v+i.quantity*i.unit_price_minor,0);
    form.querySelector("[data-total]").textContent = orderMoney(total,f.currency.value);
    lines.querySelectorAll("button").forEach(b => b.disabled = items.length === 1);
    form.querySelector("[data-add]").disabled = items.length >= 200;
  }
  function addLine(item = null) {
    const line = document.createElement("div");
    line.className = "order-line";
    line.innerHTML = `<label>${t("PDB product or description","PDB-tuote tai kuvaus")}
      <input list="order-products" required maxlength="300" autocomplete="off"></label>
      <label>${t("Qty","Kpl")}<input type="number" value="1" min="1" max="10000" required></label>
      <label>${t("Unit price","Yksikköhinta")}<input type="number" min="0" max="10000000" step="0.01"></label>
      <output></output><button type="button" class="table-action">${t("Remove","Poista")}</button>`;
    lines.append(line);
    if (item) {
      const [name,qty,price] = line.querySelectorAll("input");
      line.dataset.id = item.id;
      const product = item.product_ref && state.products.find(p => p.public_id === item.product_ref);
      name.value = product ? product.name + " · " + product.public_id : item.description;
      if (item.product_ref && !product) {
        name.value += " · " + item.product_ref;
        name.setCustomValidity(t("Select a current product or enter a free description.",
          "Valitse nykyinen tuote tai kirjoita vapaa kuvaus."));
        name.oninput = () => name.setCustomValidity("");
      }
      qty.value = item.quantity;
      price.value = item.unit_price_minor == null ? "" : (item.unit_price_minor / 100).toFixed(2);
    }
    line.querySelector("button").onclick = () => { line.remove(); refresh(); };
    if (!item) {
      refresh();
      line.querySelector("input").focus();
    }
  }
  form.querySelector("[data-add]").onclick = () => addLine();
  form.oninput = refresh;
  if (order?.items.length) {
    order.items.forEach(addLine);
    refresh();
    const missing = order.items.findIndex(i => i.unit_price_minor == null);
    if (missing >= 0) lines.children[missing].querySelectorAll("input")[2].focus();
    else f.title.focus();
  } else {
    addLine();
    f.title.focus();
  }
  form.onsubmit = async e => {
    e.preventDefault();
    const submit = form.querySelector("[type=submit]");
    if (submit.disabled) return;
    const sale = f.order_type.value === "shipped_sale";
    const payload = {
      title:f.title.value, order_type:f.order_type.value, ordered_on:f.ordered_on.value || null,
      expected_on:sale ? null : f.expected_on.value || null, note:f.note.value || null,
      store_name:sale ? null : f.store_name.value.trim() || null,
      store_address_id:sale ? null : Number(f.store_address_id.value) || null,
      party_contact_id:Number(f.party_contact_id.value) || null,
      counterparty:f.counterparty.disabled ? null : f.counterparty.value.trim() || null,
      currency:f.currency.value, review:f.review.checked, items:readLines(), document_ids:[...chosen]
    };
    if (chosen.size > 30) {
      form.querySelector("[role=alert]").textContent = t("Select up to 30 documents.", "Valitse enintään 30 asiakirjaa.");
      return;
    }
    if (payload.review && (payload.items.some(i => i.unit_price_minor == null) ||
        !payload.items.some(i => i.unit_price_minor > 0))) {
      form.querySelector("[role=alert]").textContent = t("Enter all prices and a positive total or save without review.",
        "Täytä kaikki hinnat ja tarkista, että summa on positiivinen, tai tallenna ilman vahvistuspyyntöä.");
      return;
    }
    if (order) payload.revision = order.revision;
    submit.disabled = true;
    attach.disabled = attachments.inert = true;
    if (cancel) cancel.disabled = true;
    try {
      const result = await api(order ? "/api/orders/" + order.id : "/api/orders",
        {method:order ? "PUT" : "POST",body:JSON.stringify(payload)});
      showNotice(result.ref + (payload.review ? t(" sent for confirmation"," lähetetty vahvistettavaksi")
        : t(" saved"," tallennettu")),"success");
      if (order) {
        delete body.dataset.orderEdit;
        if (contentGrid.contains(body)) renderOrders(state.financeMode);
        return;
      }
      form.reset();
      chosen.clear();
      drawAttachments();
      lines.replaceChildren();
      changeType();
      addLine();
      if (contentGrid.contains(body)) switchView("finance","orders",{addTab:false});
    } catch (err) {
      form.querySelector("[role=alert]").textContent = err.message;
    } finally {
      attach.disabled = attachments.inert = false;
      if (cancel) cancel.disabled = false;
      submit.disabled = false;
    }
  };
}

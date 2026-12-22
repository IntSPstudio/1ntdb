const expensePath = "/api/finance/expenses";

function expenseTypes() {
  const t = settingsText;
  return {general:t("General expense","Yleinen kulu"),groceries:t("Groceries","Ruokaostokset"),
    restaurant:t("Restaurant","Ravintola"),entertainment:t("Entertainment","Viihde"),
    accommodation:t("Accommodation","Majoitus"),travel:t("Travel","Matkailu"),
    parking:t("Parking","Pysäköinti"),vehicle:t("Vehicle","Ajoneuvo"),healthcare:t("Healthcare","Terveydenhuolto"),
    subscription:t("Subscription","Tilausmaksu"),other:t("Other","Muu")};
}

function pendingExpense(row, venues) {
  const t = settingsText;
  if (row.fuel_id && row.revision === 1 && !row.flow_id) {
    // Only the initial Fleet suggestion uses UTC. Keep later manual edits intact.
    const instant = Date.parse(row.fueled_at_utc.replace(" ", "T") + "Z");
    const local = wallTime(instant, dateTimeFormat(state.preferences.time_zone));
    row.paid_on = local.slice(0,10);
    row.paid_time = local.slice(11,16);
  }
  const prefix = state.entityPrefixes?.get("fuel_log");
  return {
    date: row.paid_on, time: row.paid_time,
    ref: row.fuel_id && prefix ? prefix + "-" + row.fuel_id : "",
    title: row.title || expenseTypes()[row.kind],
    detail: [row.fuel_id ? t("Refueling", "Tankkaus") : row.title && expenseTypes()[row.kind],
      row.venue || venues.get(row.address_id), row.activity].filter(Boolean).join(" · "),
    amount: -row.amount_minor, currency: row.currency,
    review: () => expenseEditor(row)
  };
}

async function expenseEditor(row = null) {
  const t = settingsText;
  const panel = document.createElement("section");
  panel.className = "panel order-panel expense-panel";
  panel.dataset.expenseEditor = "";
  contentGrid.replaceChildren(panel);
  panel.innerHTML = `<header><h2>${row ? t("Edit expense","Muokkaa kulua") : financeTabLabel("expense")}</h2>
    <button class="table-action">${t("Cancel","Peruuta")}</button></header><p>${t("Loading…","Ladataan…")}</p>`;
  function back(pending) {
    delete panel.dataset.expenseEditor;
    if (contentGrid.contains(panel)) switchView("finance",pending ? "pending" : "",{addTab:false});
  }
  panel.querySelector("button").onclick = () => back(row && !row.flow_id);
  if (row?.fuel_id && !row.flow_id) {
    panel.querySelector("h2").textContent = t("Review refueling","Tarkista tankkaus");
  }
  let options, addresses;
  try {
    [options,addresses] = await Promise.all([api(expensePath + "/options" + (row ? "?expense_id="+row.id : "")),api("/api/settings/addresses")]);
  } catch (err) {
    panel.querySelector("p").textContent = err.message;
    return;
  }
  panel.querySelector("p").remove();
  const form = document.createElement("form");
  form.className = "editor-form";
  const price = 'type="number" step="0.01" min="0" max="10000000000" inputmode="decimal"';
  const field = (name,label,attrs='maxlength="255"') =>
    `<label><span>${label}</span>${attrs==="select" ? `<select name="${name}"></select>` : `<input name="${name}" ${attrs}>`}</label>`;
  form.innerHTML = `
    ${field("kind",t("Expense type","Kulutyyppi"),"select")}
    ${field("title",t("Description","Kuvaus"))}
    ${field("amount_minor",t("Paid total including tip","Maksettu yhteensä, sis. tipin"),price+' required placeholder="0,00"')}
    ${field("currency",t("Currency","Valuutta"),"select")}
    ${field("paid_on",t("Date","Päivä"),'type="date" required')}
    ${field("paid_time",t("Time","Kellonaika"),'type="time"')}
    ${field("venue","")}
    ${field("address_id",t("Saved address","Tallennettu osoite"),"select")}
    ${field("tip_minor",t("Tip included","Summaan sisältyvä tippi"),price)}
    ${field("activity",t("Activity","Aktiviteetti"))}
    ${field("persons",t("Persons","Henkilöitä"),'type="number" min="1" max="10000"')}
    <details class="span-2" data-address><summary>${t("New address","Uusi osoite")}</summary>
      <div class="fuel-form-row">
        ${field("place",t("Name","Nimi"))}${field("street",t("Street","Katuosoite"))}
        ${field("city",t("City","Kaupunki"),'maxlength="100"')}
        <button type="button" class="table-action">${t("Save to shared registry","Tallenna yhteiseen rekisteriin")}</button>
      </div><p role="status"></p></details>
    <details class="span-2" data-purchases><summary>${t("Purchase lines","Ostosrivit")}</summary>
      <p>${t("You can itemize only part of the total.","Voit eritellä myös vain osan ostoksesta.")}</p>
      <datalist id="expense-products"></datalist><div data-lines></div>
      <footer><button type="button" class="table-action" data-add>+ ${t("Add item","Lisää ostos")}</button>
        <output></output></footer></details>
    <details class="span-2" data-more><summary>${t("Payment, category and budget","Maksu, luokittelu ja budjetti")}</summary>
      <div class="fuel-form-row">
        ${field("card_id",t("Payment card","Maksukortti"),"select")}
        ${field("account_id",t("Account","Tili"),"select")}${field("charged_minor","",price)}
        ${field("payment_method",t("Payment method","Maksutapa"),"select")}
      </div><div class="fuel-form-row">
        ${field("class_id",t("Transaction class","Tapahtumaluokka"),"select")}
        ${field("budget_id",t("Budget","Budjetti"),"select")}
        ${field("project_id",t("Project","Projekti"),"select")}
      </div></details>
    <label class="span-2">${t("Notes","Lisätiedot")}<textarea name="note" maxlength="4000"></textarea></label>
    ${field("receipt_id",t("Receipt from Receipt bank","Kuitti kuittipankista"),"select")}
    <div class="span-2 bank-tools" data-receipt-draft aria-live="polite" hidden></div>
    <p role="alert" class="span-2"></p>
    <div class="span-2 expense-actions">
      <button type="submit">${!row ? t("Save expense","Tallenna kulu") : row.flow_id ? t("Save changes","Tallenna muutokset") : t("Confirm expense","Vahvista kulu")}</button>
      ${row?.flow_id ? "" : `<button type="submit" value="pending" class="table-action">${t("Save as pending","Jätä vahvistettavaksi")}</button>`}
      <button type="button" class="table-action" data-scan>${t("Scan receipt","Skannaa kuitti")}</button>
    </div>`;
  panel.append(form);
  const f = form.elements;
  const error = form.querySelector("[role=alert]");
  function choices(select, values, optional=true) {
    if (optional) select.add(new Option("—",""));
    for (const [value,name] of values) select.add(new Option(name,value));
  }
  choices(f.kind,Object.entries(expenseTypes()),false);
  const currencies = new Set(["EUR","SEK","NOK","DKK","USD","GBP","CHF","PLN"]);
  if (row?.currency) currencies.add(row.currency);
  choices(f.currency,[...currencies].map(c=>[c,c]),false);
  choices(f.payment_method,[["cash",t("Cash","Käteinen")],["debit","Debit"],["credit","Credit"],
    ["transfer",t("Transfer","Tilisiirto")],["mobile",t("Mobile","Mobiilimaksu")],["other",t("Other","Muu")]]);
  choices(f.address_id,addresses.map(a=>[a.id,addressChoiceLabel(a)]));
  choices(f.card_id,options.cards.map(c=>[c.id,cardLabel(c)]));
  const links = {account_id:"accounts",class_id:"classes",budget_id:"budgets",project_id:"projects",receipt_id:"receipts"};
  for (const [key,table] of Object.entries(links)) {
    choices(f[key],options[table].map(o=>[o.id,[o.class_code,o.name,o.currency].filter(Boolean).join(" · ")]));
  }
  const now = wallTime(Date.now(),dateTimeFormat(state.preferences.time_zone));
  f.paid_on.value = now.slice(0,10);
  f.paid_time.value = now.slice(11,16);
  if (row) {
    for (const [key,value] of Object.entries(row)) {
      const input = f.namedItem(key);
      if (!input) continue;
      input.value = value == null ? "" : key.endsWith("_minor") ? (value/100).toFixed(2) : value;
      if (value != null && input.tagName === "SELECT" && !input.value) {
        input.add(new Option(t("Unavailable","Ei saatavilla") + " #" + value,value,false,true));
      }
    }
    if (row.fuel_id && row.revision === 1 && !row.class_id) {
      f.class_id.value = options.classes.find(c=>c.class_code===86)?.id || "";
    }
    form.querySelector("[data-more]").open = !!(row.account_id || row.charged_minor || row.fuel_id);
  }
  const scan = form.querySelector("[data-scan]");
  const summary = form.querySelector("[data-receipt-draft]");
  let draft = null;
  function showReceipt() {
    summary.replaceChildren();
    summary.hidden = !draft;
    f.receipt_id.parentElement.hidden = !!draft;
    scan.textContent = draft ? t("Edit receipt","Muokkaa kuittia") : t("Scan receipt","Skannaa kuitti");
    scan.disabled = !!f.receipt_id.value;
    if (!draft) return;
    const title = document.createElement("strong");
    title.textContent = [draft.title, draft.issued_on, t("Files","Tiedostoja") + " · " + draft.document_ids.length].filter(Boolean).join(" · ");
    summary.append(title);
    bankButton(summary, t("Detach","Irrota"), () => { draft = null; showReceipt(); });
  }
  f.receipt_id.onchange = showReceipt;
  showReceipt();
  scan.onclick = async () => {
    scan.disabled = true;
    const token = state.accessToken;
    try {
      const docs = await api("/api/files");
      if (!contentGrid.contains(panel) || token !== state.accessToken || saving || f.receipt_id.value) return;
      const initial = draft || {
        title: f.venue.value.trim() || f.title.value.trim(),
        issued_on: f.paid_on.value
      };
      receiptEditor(docs, [], receipt => {
        draft = receipt;
        showReceipt();
      }, null, null, false, initial);
    } catch (err) {
      error.textContent = err.message;
    } finally {
      scan.disabled = saving || !!f.receipt_id.value;
    }
  };
  function changeKind(suggest) {
    const restaurant = f.kind.value === "restaurant";
    const entertainment = f.kind.value === "entertainment";
    f.venue.previousElementSibling.textContent = restaurant ? t("Restaurant","Ravintola") : t("Venue or store","Paikka tai kauppa");
    f.tip_minor.parentElement.hidden = !restaurant && !f.tip_minor.value;
    f.activity.parentElement.hidden = !entertainment && !f.activity.value;
    f.persons.parentElement.hidden = !restaurant && !entertainment && !f.persons.value;
    if (suggest) {
      const code = {restaurant:76,entertainment:81,groceries:74}[f.kind.value];
      f.class_id.value = options.classes.find(c=>c.class_code===code)?.id || "";
    }
  }
  changeKind(false);
  let manualClass = !!row?.class_id;
  f.class_id.onchange = () => { manualClass = true; };
  f.kind.onchange = () => changeKind(!manualClass);
  function debit() {
    const currency = options.accounts.find(a=>String(a.id)===f.account_id.value)?.currency;
    f.charged_minor.parentElement.hidden = !currency || currency===f.currency.value;
    f.charged_minor.previousElementSibling.textContent = t("Account debit","Tiliveloitus") + " " + (currency || "");
  }
  debit();
  const selectedCard = () => options.cards.find(c=>String(c.id)===f.card_id.value);
  f.card_id.onchange = () => {
    const card = selectedCard();
    if (!card) return;
    if (Number(f.account_id.value)!==card.account_id) f.charged_minor.value="";
    f.account_id.value = card.account_id;
    f.payment_method.value = card.card_type;
    debit();
  };
  f.payment_method.onchange = () => {
    if (![selectedCard()?.card_type,"mobile"].includes(f.payment_method.value)) f.card_id.value="";
  };
  f.account_id.onchange = () => {
    if (selectedCard()?.account_id !== Number(f.account_id.value)) f.card_id.value="";
    f.charged_minor.value="";
    debit();
  };
  f.currency.onchange = () => { f.charged_minor.value=""; debit(); };
  const registry = form.querySelector("[data-address]");
  registry.querySelector("button").onclick = async e => {
    const btn = e.currentTarget;
    const message = registry.querySelector("p");
    const name = f.place.value.trim() || f.venue.value.trim();
    if (!name) { f.place.focus(); return; }
    btn.disabled = true;
    try {
      const a = await api("/api/settings/addresses",{method:"POST",body:JSON.stringify({
        name, address1:f.street.value.trim() || null, city:f.city.value.trim() || null
      })});
      f.address_id.add(new Option(addressChoiceLabel(a),a.id,false,true));
      f.place.value=f.street.value=f.city.value=message.textContent="";
      registry.open = false;
    } catch (err) { message.textContent=err.message; }
    finally { btn.disabled=false; }
  };
  const lines = form.querySelector("[data-lines]");
  const suggestions = form.querySelector("datalist");
  const add = form.querySelector("[data-add]");
  const catalog = new Map();
  const cents = input => input.value === "" ? null : Math.round(input.valueAsNumber*100);
  function items() {
    return [...lines.children].map(line => {
      const [name,qty,unit] = line.querySelectorAll("input");
      const product = catalog.get(name.value.trim());
      const quantity = Number(qty.value);
      const unit_price_minor = cents(unit);
      line.querySelector("output").textContent = orderMoney(unit_price_minor == null ? null : quantity*unit_price_minor,f.currency.value);
      return {description:product?.name || name.value.trim(),product_id:product?.id || null,quantity,unit_price_minor};
    });
  }
  function refresh() {
    const total = items().reduce((s,i)=>s+i.quantity*(i.unit_price_minor || 0),0);
    form.querySelector("footer output").textContent = t("Itemized ","Eritelty ") + orderMoney(total,f.currency.value);
    add.disabled = lines.children.length >= 200;
  }
  function addLine(item) {
    if (!catalog.size) {
      for (const p of state.products) {
        const label = p.name + " · " + p.public_id;
        catalog.set(label,p);
        suggestions.append(new Option(productCodes(p).join(" · "),label));
      }
    }
    const line = document.createElement("div");
    line.className = "order-line";
    line.innerHTML = `<label>${t("Product or description","Tuote tai kuvaus")}<input list="expense-products" maxlength="300" required></label>
      <label>${t("Qty","Kpl")}<input type="number" min="1" max="10000" required></label>
      <label>${t("Unit price","Yksikköhinta")}<input ${price}></label>
      <output></output><button type="button" class="table-action">${t("Remove","Poista")}</button>`;
    lines.append(line);
    const [name,qty,unit] = line.querySelectorAll("input");
    const product = item?.product_id && state.products.find(p=>p.id===item.product_id);
    name.value = product ? product.name + " · " + product.public_id : item?.description || "";
    qty.value = item?.quantity || 1;
    unit.value = item?.unit_price_minor == null ? "" : (item.unit_price_minor/100).toFixed(2);
    line.querySelector("button").onclick = () => { line.remove(); refresh(); };
    if (!item) { refresh(); name.focus(); }
  }
  add.onclick = () => addLine();
  row?.items.forEach(addLine);
  form.querySelector("[data-purchases]").open = !!row?.items.length;
  refresh();
  form.oninput = refresh;
  f.amount_minor.focus();
  let saving = false;
  form.onsubmit = async e => {
    e.preventDefault();
    if (saving) return;
    if ([f.place,f.street,f.city].some(i=>i.value.trim())) {
      registry.open = true;
      error.textContent = t("Save or clear the new address first.","Tallenna tai tyhjennä uusi osoite ensin.");
      return;
    }
    const payload = {items:items(),pending:e.submitter?.value==="pending"};
    if (draft) payload.new_receipt = draft;
    if (row) payload.revision = row.revision;
    for (const key of ["kind","title","currency","paid_on","paid_time","activity","venue","payment_method","note"]) {
      payload[key] = f[key].value.trim() || null;
    }
    for (const key of ["address_id","persons","card_id",...Object.keys(links)]) payload[key] = Number(f[key].value) || null;
    for (const key of ["amount_minor","tip_minor","charged_minor"]) payload[key] = cents(f[key]);
    if (payload.items.reduce((s,i)=>s+i.quantity*(i.unit_price_minor || 0),payload.tip_minor || 0)>payload.amount_minor) {
      error.textContent = t("Items and tip exceed the paid total.","Ostosrivit ja tippi ylittävät maksetun summan.");
      return;
    }
    saving = true;
    const buttons = panel.querySelectorAll("button");
    buttons.forEach(b=>b.disabled=true);
    try {
      await api(row ? expensePath+"/"+row.id : expensePath,{method:row?"PUT":"POST",body:JSON.stringify(payload)});
      back(payload.pending);
      showNotice(payload.pending ? t("Saved for review.","Jätetty vahvistettavaksi.") : t("Expense saved.","Kulu tallennettu."),"success");
    } catch (err) {
      error.textContent = err.message;
      saving = false;
      buttons.forEach(b=>b.disabled=false);
      showReceipt();
      refresh();
    }
  };
}

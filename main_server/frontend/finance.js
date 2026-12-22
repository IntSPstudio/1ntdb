function cardLabel(card) {
  return [card.name || card.card_name, card.last_four ? "•••• " + card.last_four : ""].filter(Boolean).join(" ");
}

async function paymentRegistry(mode) {
  const t = settingsText;
  const cards = mode === "payment-cards";
  const table = cards ? "cards" : "accounts";
  const other = cards ? "finance-accounts" : "payment-cards";
  const panel = document.createElement("section");
  panel.className = "panel order-panel";
  contentGrid.replaceChildren(panel);
  const types = cards ? {debit:"Debit",credit:"Credit"} : {
    current:t("Current account","Käyttötili"), savings:t("Savings","Säästötili"),
    credit:t("Credit account","Luottotili"), cash:t("Cash","Käteinen"), other:t("Other","Muu")
  };
  panel.innerHTML = `<header><h2>${registryTitle(mode)}</h2>
    <button class="table-action" data-back>${t("Back to registry","Takaisin rekistereihin")}</button>
    <button class="table-action" data-other>${registryTitle(other)}</button></header>
    <p>${t("Use nicknames only. Never enter full account or card numbers, PINs or security codes.",
      "Käytä kutsumanimiä. Älä syötä koko tili- tai korttinumeroa, PIN-koodia tai turvakoodia.")}</p>
    <form class="editor-form" autocomplete="off">
      <label>${t("Nickname","Kutsumanimi")}<input name="label" required maxlength="160"></label>
      <label>${t("Type","Tyyppi")}<select name="kind"></select></label>
      ${cards ? `<label>${t("Linked account","Liitetty tili")}<select name="account" required></select></label>
        <label>${t("Last four digits (optional)","Neljä viimeistä numeroa (valinnainen)")}<input name="digits" pattern="[0-9]{4}" maxlength="4" inputmode="numeric"></label>`
        : `<label>${t("Currency","Valuutta")}<input name="currency" maxlength="3" required pattern="[a-zA-Z]{3}" value="EUR"></label>`}
      <label class="review-choice"><input type="checkbox" name="active" checked>${t("Active","Käytössä")}</label>
      <footer class="span-2"><button type="submit" class="table-action"></button>
        <button type="button" class="table-action" hidden>${t("Cancel","Peruuta")}</button></footer>
    </form><p role="status"></p><div data-entries></div>`;
  panel.querySelector("[data-back]").onclick = () => switchView("settings","registry");
  panel.querySelector("[data-other]").onclick = () => switchView("registry",other);
  const form = panel.querySelector("form");
  const f = form.elements;
  const submit = form.querySelector("[type=submit]");
  const cancel = form.querySelector("[type=button]");
  const status = panel.querySelector("[role=status]");
  const entries = panel.querySelector("[data-entries]");
  for (const [value,name] of Object.entries(types)) f.kind.add(new Option(name,value));
  let editing, accounts;
  function edit(row) {
    editing = row?.id;
    form.reset();
    f.label.value = row?.name || "";
    f.kind.value = row?.card_type || row?.account_type || Object.keys(types)[0];
    f.active.checked = !row || row.status_id === 1;
    if (cards) {
      f.account.replaceChildren(new Option("—",""));
      for (const a of accounts.filter(a=>a.status_id===1 || a.id===row?.account_id)) {
        f.account.add(new Option(`${a.name} · ${a.currency}`,a.id));
      }
      f.account.value = row?.account_id || "";
      f.digits.value = row?.last_four || "";
    } else f.currency.value = row?.currency || "EUR";
    cancel.hidden = !row;
    submit.textContent = row ? t("Save changes","Tallenna muutokset") :
      cards ? t("Add card","Lisää kortti") : t("Add account","Lisää tili");
    if (row) f.label.focus();
  }
  cancel.onclick = () => edit(null);
  async function load() {
    submit.disabled = true;
    const data = await api("/api/finance/payment-registry");
    accounts = data.accounts;
    edit(null);
    entries.replaceChildren();
    for (const row of data[table]) {
      const item = document.createElement("footer");
      item.className = "expense-record";
      item.innerHTML = `<strong></strong><span></span><button class="table-action">${t("Edit","Muokkaa")}</button>`;
      item.querySelector("strong").textContent = cards ? cardLabel(row) : row.name;
      const linked = accounts.find(a=>a.id===row.account_id);
      item.querySelector("span").textContent = [types[row.account_type || row.card_type],linked?.name,row.currency,
        row.status_id!==1 || (cards && linked?.status_id!==1) ? t("Inactive","Ei käytössä") : ""].filter(Boolean).join(" · ");
      item.querySelector("button").onclick = () => edit(row);
      entries.append(item);
    }
    submit.disabled = cards && !accounts.length;
    if (submit.disabled) status.textContent = t("Add an account first.","Lisää ensin tili.");
  }
  form.onsubmit = async ev => {
    ev.preventDefault();
    if (submit.disabled) return;
    const data = {name:f.label.value.trim(), active:f.active.checked, ...(cards ?
      {account_id:Number(f.account.value),card_type:f.kind.value,last_four:f.digits.value || null} :
      {account_type:f.kind.value,currency:f.currency.value.toUpperCase()})};
    submit.disabled = true;
    try {
      await api(`/api/finance/${table}`+(editing ? "/"+editing : ""),{method:editing?"PUT":"POST",body:JSON.stringify(data)});
      status.textContent = t("Saved.","Tallennettu.");
      for (const tab of state.openWorkspaces) {
        if (tab.view==="registry" && tab.mode===other) tab.content=null;
      }
      await load();
    } catch (err) { status.textContent=err.message; submit.disabled=false; }
  };
  try { await load(); } catch (err) { status.textContent=err.message; }
}
function transactionGrid(grid, events) {
  const t = settingsText;
  const kinds = expenseTypes();
  const labels = {...kinds,income:t("Income","Tulo"),expense:t("Expense","Meno"),
    transfer:t("Transfer","Tilisiirto"),order:t("Order","Tilaus"),legacy:t("Other event","Muu tapahtuma")};
  const category = e => e.kind || ({76:"restaurant",74:"groceries",81:"entertainment"})[e.class_code]
    || (e.order_id ? "order" : e.event_type || "legacy");
  const amount = e => e.amount_minor ?? (e.amount == null ? null : Math.round(e.amount*100));
  const card = e => e.card_id ? cardLabel(e) : "";
  const place = e => e.venue || (e.expense_id && e.destination_name) || "";
  const date = e => [e.day_value,e.clock_value?.slice(0,5)].filter(Boolean).join(" ");
  const columns = [
    [t("Date","Päivä"),date], [t("Description","Kuvaus"),e=>e.title],
    [t("Amount","Summa"),amount], [t("Type","Tyyppi"),e=>labels[category(e)] || category(e)],
    [t("Receipt","Kuitti"),e=>e.receipt_id],
    [t("Place","Paikka"),place],
    [t("Account","Tili"),e=>e.account_name], [t("Card","Kortti"),card],
    [t("Class","Luokka"),e=>e.class_name], [t("Budget","Budjetti"),e=>e.budget_name],
    [t("Due","Eräpäivä"),e=>e.due_on], [t("Paid","Maksettu"),e=>e.paid_on],
    ["ID",e=>e.id]
  ];
  const all = t("All","Kaikki");
  grid.innerHTML = `<header><h2>${financeTabLabel("")}</h2><button class="table-action" data-new>+ ${financeTabLabel("expense")}</button></header>
    <div data-quick></div>
    <form class="editor-form">
      <label>${t("Search","Haku")}<input type="search" name="query"></label>
      <label>${t("Type","Tyyppi")}<select name="kind"></select></label>
      <label>${t("Account","Tili")}<select name="account"></select></label>
      <label>${t("Card","Kortti")}<select name="card"></select></label>
      <label>${t("From","Alkaen")}<input type="date" name="start"></label>
      <label>${t("To","Asti")}<input type="date" name="end"></label>
      <label>${t("Rows","Rivejä")}<select name="size"><option>25</option><option selected>50</option><option>100</option><option>250</option><option value="0">${all}</option></select></label>
    </form>
    <footer><span role="status"></span><button class="table-action" data-reset>${t("Clear filters","Tyhjennä suodattimet")}</button>
      <button class="table-action" data-prev>‹ ${t("Previous","Edellinen")}</button>
      <button class="table-action" data-next>${t("Next","Seuraava")} ›</button></footer>
    <div class="ledger-scroll"><table><thead><tr></tr></thead><tbody></tbody></table></div>
    <div class="ledger-totals" aria-live="polite">
      <span data-page-total></span>
      <strong data-filtered-total></strong>
    </div>`;
  function totalText(rows) {
    const sums = new Map();
    let missing = 0;
    for (const row of rows) {
      const minor = amount(row);
      if (minor == null || !Number.isFinite(Number(minor))) {
        missing++;
        continue;
      }
      const currency = row.currency?.trim().toUpperCase() || "";
      sums.set(currency, (sums.get(currency) || 0) + Number(minor));
    }
    const totals = [...sums.keys()].sort().map(currency => {
      const value = orderMoney(sums.get(currency),currency);
      return currency ? value : value + t(" (unknown currency)"," (valuutta puuttuu)");
    });
    if (missing) totals.push(t("Missing amounts","Puuttuvia summia") + " " + missing);
    return totals.join("  ·  ") || "—";
  }
  const form = grid.querySelector("form");
  form.onsubmit = ev=>ev.preventDefault();
  const f = form.elements;
  const head = grid.querySelector("tr");
  const body = grid.querySelector("tbody");
  const prev = grid.querySelector("[data-prev]");
  const next = grid.querySelector("[data-next]");
  const status = grid.querySelector("[role=status]");
  const quick = grid.querySelector("[data-quick]");
  let page=0, sort=0, direction=-1;
  function choices(select, values) {
    select.add(new Option(all,""));
    for (const [id,label] of values) if (id) select.add(new Option(label || "#"+id,id));
  }
  choices(f.kind,new Map([...Object.entries(labels),...events.map(e=>[category(e),labels[category(e)] || category(e)])]));
  choices(f.account,new Map(events.map(e=>[e.account_id,e.account_name])));
  choices(f.card,new Map(events.map(e=>[e.card_id,card(e)])));
  function button(parent,text,action) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "table-action";
    b.textContent = text;
    b.onclick = action;
    parent.append(b);
    return b;
  }
  for (const kind of ["","restaurant","groceries","entertainment"]) {
    button(quick,kinds[kind] || all,()=>{
      f.kind.value=kind && f.kind.value===kind ? "" : kind;
      restart();
    }).dataset.kind=kind;
  }
  for (const [index,[name]] of columns.entries()) {
    const th = document.createElement("th");
    if (index===2) th.className="money";
    button(th,name,()=>{
      direction=sort===index ? -direction : 1;
      sort=index;
      restart();
    });
    head.append(th);
  }
  head.append(document.createElement("th"));
  function draw() {
    const q = f.query.value.trim().toLocaleLowerCase();
    const filtered = events.filter(e=>
      (!f.kind.value || category(e)===f.kind.value) &&
      (!f.account.value || String(e.account_id)===f.account.value) &&
      (!f.card.value || String(e.card_id)===f.card.value) &&
      (!f.start.value || e.day_value>=f.start.value) &&
      (!f.end.value || e.day_value && e.day_value<=f.end.value) &&
      (!q || [...columns.map(c=>c[1](e)),e.note,e.activity,e.venue,e.currency,e.event_type,
        orderMoney(amount(e),e.currency)].join(" ").toLocaleLowerCase().includes(q)));
    const key = columns[sort][1];
    filtered.sort((a,b)=>{
      const x=key(a), y=key(b);
      if (x==null || y==null) return Number(x==null)-Number(y==null);
      return direction*((typeof x==="number" ? x-y : String(x).localeCompare(String(y))) || a.id-b.id);
    });
    for (const b of quick.children) b.setAttribute("aria-pressed",String(f.kind.value===b.dataset.kind));
    columns.forEach(([name],i)=>{
      head.children[i].firstChild.textContent=name+(i===sort ? direction===1 ? " ↑" : " ↓" : "");
      head.children[i].setAttribute("aria-sort",i!==sort ? "none" : direction===1 ? "ascending" : "descending");
    });
    const size = Number(f.size.value) || filtered.length || 1;
    page = Math.min(page,Math.max(0,Math.ceil(filtered.length/size)-1));
    const offset=page*size;
    const visible=filtered.slice(offset,offset+size);
    grid.querySelector("[data-filtered-total]").textContent =
      t("Filtered total","Suodatetut yhteensä") + "  " + totalText(filtered);
    grid.querySelector("[data-page-total]").textContent = filtered.length > visible.length
      ? t("This page","Tämä sivu") + "  " + totalText(visible) : "";
    prev.disabled=!page;
    next.disabled=offset+size>=filtered.length;
    status.textContent = visible.length ? `${offset+1}–${offset+visible.length} / ${filtered.length}` : t("No matches","Ei tapahtumia");
    body.replaceChildren();
    for (const e of visible) {
      const tr = body.insertRow();
      for (const [i,[,read]] of columns.entries()) {
        const td = tr.insertCell();
        if (i===4) {
          button(td,e.receipt_id ? t("View","Näytä") : t("+ Link","+ Liitä"),()=>receiptForEvent(e,draw));
          continue;
        }
        const value = i===2 ? orderMoney(amount(e),e.currency) : read(e);
        td.textContent=value || "—";
        td.title=td.textContent;
        if (i===2) td.className="money";
      }
      const actions=tr.insertCell();
      if (e.expense_id) button(actions,t("Edit","Muokkaa"),async ()=>{
        try {
          const expenses = await api(expensePath);
          const row = expenses.find(r=>r.id===e.expense_id);
          if (!row) throw new Error(t("Expense unavailable.","Kulua ei löytynyt."));
          if (contentGrid.contains(grid)) expenseEditor(row);
        } catch (err) { showNotice(err.message,"error"); }
      });
    }
    grid.querySelector(".ledger-scroll").scrollTop=0;
  }
  function restart() { page=0;  draw(); }
  form.oninput=restart;
  grid.querySelector("[data-reset]").onclick=()=>{form.reset();sort=0;direction=-1;restart();};
  grid.querySelector("[data-new]").onclick=()=>switchView("finance","expense");
  prev.onclick=()=>{page--;draw();};
  next.onclick=()=>{page++;draw();};
  draw();
}

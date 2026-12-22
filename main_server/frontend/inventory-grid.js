// The editor stages changes against the values displayed when the grid opened.
function inventoryColumns(t) {
  return [
    ["public_ref", "1NT-ID", "read"], ["product_name", t("Product","Tuote"), "read"],
    ["current_quantity", t("Quantity","Määrä"), "amount"],
    ["measured_weight", t("Weight","Paino"), "amount"],
    ["stock_location_id", t("Location","Sijainti"), "location"],
    ["expiry_date", t("Expiry date","Päiväys"), "date"],
    ["batch_number", t("Batch number","Eränumero"), "text"],
    ["serial_number", t("Serial number","Sarjanumero"), "text"],
    ["condition_name", t("Condition","Kunto"), "text"],
    ["note", t("Note","Huomautus"), "note"]
  ];
}

function inventoryMatrix(text) {
  const rows = [[]];
  let field = "", quoted = false;
  text = text.replace(/\r\n?/g, "\n").replace(/\n$/, "");
  for (let i=0; i<text.length; i++) {
    const char = text[i];
    if (quoted && char === '"' && text[i+1] === '"') { field += '"'; i++; }
    else if (char === '"' && (quoted || !field)) quoted = !quoted;
    else if (!quoted && (char === "\t" || char === "\n")) {
      rows.at(-1).push(field);
      field = "";
      if (char === "\n") rows.push([]);
    } else field += char;
  }
  rows.at(-1).push(field);
  if (quoted || rows.some(row => row.length !== rows[0].length)) throw new Error(settingsText("Paste a rectangular selection.","Liitä suorakulmainen alue."));
  return rows;
}

function inventoryValue(column, raw, locations) {
  const [key,label,kind] = column;
  const text = raw.trim();
  const invalid = () => { throw new Error(label + " · " + settingsText("Invalid value","Virheellinen arvo")); };
  if (kind === "read") throw new Error(label + " · " + settingsText("Read only","Vain luku"));
  if (kind === "amount") {
    if (!/^\d{1,9}([,.]\d{1,3})?$/.test(text)) invalid();
    return Number(text.replace(",","."));
  }
  if (kind === "location") {
    const matches = locations.filter(item => item.label === text || item.name === text);
    if (matches.length !== 1) invalid();
    return matches[0].id;
  }
  if (kind === "note") return raw || null;
  if (!text) return null;
  if (kind === "date") {
    const date = new Date(text);
    if (!/^\d{4}-\d\d-\d\d$/.test(text) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0,10) !== text) invalid();
  }
  if (text.length > (key === "condition_name" ? 100 : 120)) invalid();
  return text;
}

function editInventoryCells(panel, tab, start) {
  const t = settingsText;
  const byId = new Map(state.stock.map(item => [item.id,item]));
  const rows = [...panel.querySelectorAll("tr[data-row]:not([hidden])")].map(row => byId.get(Number(row.dataset.row)));
  if (!rows.length || rows.some(row => !row)) return showNotice(t("Refresh or check the filters.","Päivitä tai tarkista suodattimet."));
  const tracking = rows.some(item => item.weight_tracking);
  const columns = inventoryColumns(t).filter(([key]) => tracking || key !== "measured_weight");
  const blocked = (r,c) => columns[c][0] === "measured_weight" && !rows[r].weight_tracking;
  const locations = state.stockLocations.map(item => ({...item, label:stockLocationLabel(item) + " (#" + item.id + ")"}));
  const pending = new Map();
  const value = (r,c) => {
    const key = columns[c][0], changes = pending.get(r);
    return changes && Object.hasOwn(changes,key) ? changes[key] : rows[r][key];
  };
  const display = (r,c) => blocked(r,c) ? "" : columns[c][2] === "location"
    ? locations.find(item => item.id === value(r,c))?.label || rows[r].stock_location || ""
    : String(value(r,c) ?? "");
  const unit = (r,c) => columns[c][0] === "measured_weight" ? rows[r].weight_unit : quantityUnitLabel(rows[r].quantity_unit);
  const dialog = favoriteDialog(t("Edit inventory cells","Muokkaa varaston soluja"));
  dialog.classList.add("inventory-sheet");
  const body = dialog.querySelector("[data-body]");
  const message = dialog.querySelector("[role=alert]");
  const close = dialog.querySelector("[data-close]");
  body.innerHTML = `<p>${t("Double-click or type to edit. Shift + click selects a range. Copy and paste with Ctrl+C / Ctrl+V. Measurements use each row’s unit.",
    "Muokkaa kaksoisnapsauttamalla tai kirjoittamalla. Valitse alue vaihto + napsautus. Kopioi ja liitä Ctrl+C / Ctrl+V. Mittaukset käyttävät rivin yksikköä.")}</p>
    <div class="sheet-actions"><button data-copy>${t("Copy","Kopioi")}</button>
      <button data-fill>${t("Fill down","Täytä alas")}</button>
      <button data-edit>${t("Edit cell","Muokkaa solua")}</button>
      <button data-reset>${t("Discard edits","Hylkää muutokset")}</button>
      <button data-commit disabled>${t("Save changes","Tallenna muutokset")}</button><output></output></div>
    <div class="sheet-scroll"><table><thead><tr>${columns.map(([,label]) => `<th>${label}</th>`).join("")}</tr></thead>
    <tbody>${rows.map((item,r) => `<tr>${columns.map(([key,,kind],c) =>
      `<td tabindex="-1" data-kind="${blocked(r,c) ? "read" : kind}" data-r="${r}" data-c="${c}" data-unit="${escapeHtml(kind === "amount" && !blocked(r,c) ? unit(r,c) : "")}">${escapeHtml(display(r,c))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  const save = body.querySelector("[data-commit]");
  const table = body.querySelector("tbody");
  const cell = (r,c) => table.rows[r].cells[c];
  let anchor = [0,2], end = anchor, editor = null, busy = false;
  const bounds = () => [Math.min(anchor[0],end[0]),Math.min(anchor[1],end[1]),Math.max(anchor[0],end[0]),Math.max(anchor[1],end[1])];
  function select(r,c,extend=false) {
    if (!rows[r] || !columns[c]) return;
    if (!extend) anchor = [r,c];
    end = [r,c];
    const [top,left,bottom,right] = bounds();
    table.querySelectorAll(".selected").forEach(td => td.classList.remove("selected"));
    for (let i=top;i<=bottom;i++) for (let j=left;j<=right;j++) cell(i,j).classList.add("selected");
    cell(r,c).focus();
  }
  function status() {
    save.disabled = !pending.size || busy;
    body.querySelector("output").textContent = t("Changed rows","Muutettuja rivejä") + " " + pending.size + " / " + rows.length;
  }
  function write(top,left,matrix) {
    if (busy) return false;
    message.textContent = "";
    const updates = [];
    try {
      matrix.forEach((line,i) => line.forEach((raw,j) => {
        const r = top+i, c = left+j;
        if (!rows[r] || !columns[c]) throw new Error(t("Selection exceeds the grid.","Alue ylittää taulukon rajat."));
        if (raw === display(r,c)) return;
        if (blocked(r,c)) throw new Error(t("Weight tracking is off.","Painonseuranta ei ole käytössä."));
        const next = inventoryValue(columns[c],raw,locations);
        updates.push({r,c,next});
      }));
    } catch (error) { message.textContent = error.message; return false; }
    for (const {r,c,next} of updates) {
      const key = columns[c][0], changes = pending.get(r) || {};
      const old = rows[r][key];
      const same = old === next || (old != null && columns[c][2] === "amount" && Number(old) === next);
      if (same) delete changes[key];
      else changes[key] = next;
      if (Object.keys(changes).length) pending.set(r,changes);
      else pending.delete(r);
      cell(r,c).classList.toggle("changed", !same);
      cell(r,c).textContent = display(r,c);
    }
    status();
    return true;
  }
  function begin(initial) {
    if (editor || busy) return;
    const [r,c] = end, kind = columns[c][2];
    if (kind === "read" || blocked(r,c)) return;
    const td = cell(r,c);
    const input = document.createElement(kind === "location" ? "select" : kind === "note" ? "textarea" : "input");
    if (kind === "location") {
      input.add(new Option("—",""));
      locations.forEach(item => input.add(new Option(item.label,item.label)));
    }
    if (kind === "date") input.type = "date";
    if (kind === "amount") input.inputMode = "decimal";
    input.value = initial ?? display(r,c);
    input.setAttribute("aria-label",columns[c][1]);
    editor = input;
    td.replaceChildren(input);
    input.focus();
    if (initial == null && input.select && kind !== "date") input.select();
    function finish(cancel=false) {
      if (editor !== input) return;
      editor = null;
      if (!cancel) write(r,c,[[input.value]]);
      td.textContent = display(r,c);
    }
    input.onblur = () => finish();
    input.onkeydown = event => {
      event.stopPropagation();
      if (event.key === "Enter" && event.shiftKey && kind === "note") return;
      if (!["Escape","Enter","Tab"].includes(event.key)) return;
      event.preventDefault();
      finish(event.key === "Escape");
      const step = event.shiftKey ? -1 : 1;
      select(event.key === "Enter" && rows[r+step] ? r+step : r,event.key === "Tab" && columns[c+step] ? c+step : c);
    };
  }
  function copyText() {
    const [top,left,bottom,right] = bounds();
    const lines = [];
    for (let r=top;r<=bottom;r++) {
      const fields = [];
      for (let c=left;c<=right;c++) {
        const raw = display(r,c);
        fields.push(/["\n\r\t]/.test(raw) ? '"' + raw.replaceAll('"','""') + '"' : raw);
      }
      lines.push(fields.join("\t"));
    }
    return lines.join("\n");
  }
  table.oncopy = event => {
    if (editor) return;
    event.preventDefault();
    event.clipboardData.setData("text/plain",copyText());
  };
  body.querySelector("[data-copy]").onclick = async () => {
    try { await navigator.clipboard.writeText(copyText()); }
    catch {
      const field = document.createElement("textarea");
      dialog.append(field);
      field.value = copyText();
      field.select();
      if (!document.execCommand("copy")) message.textContent = t("Use Ctrl+C to copy.","Kopioi painamalla Ctrl+C.");
      field.remove();
      cell(...end).focus();
    }
  };
  table.onpaste = event => {
    if (editor || busy) return;
    event.preventDefault();
    try {
      const [top,left,bottom,right] = bounds();
      let matrix = inventoryMatrix(event.clipboardData.getData("text/plain"));
      if (matrix.length === 1 && matrix[0].length === 1) {
        matrix = Array(bottom-top+1).fill(Array(right-left+1).fill(matrix[0][0]));
      }
      if (write(top,left,matrix)) {
        anchor = [top,left];
        select(top+matrix.length-1,left+matrix[0].length-1,true);
      }
    } catch (error) { message.textContent = error.message; }
  };
  body.querySelector("[data-fill]").onclick = () => {
    const [top,left,bottom,right] = bounds();
    if (top === bottom) { message.textContent = t("Select at least two rows.","Valitse vähintään kaksi riviä."); return; }
    const line = Array.from({length:right-left+1},(_,i) => display(top,left+i));
    write(top+1,left,Array(bottom-top).fill(line));
    cell(...end).focus();
  };
  body.querySelector("[data-edit]").onclick = () => begin();
  let dragging = false;
  table.onpointerdown = event => {
    const td = event.target.closest("td");
    if (!td || editor || event.button !== 0) return;
    dragging = event.pointerType === "mouse";
    select(Number(td.dataset.r),Number(td.dataset.c),event.shiftKey);
  };
  table.onpointerover = event => {
    const td = event.target.closest("td");
    if (td && dragging && event.buttons === 1 && !editor) select(Number(td.dataset.r),Number(td.dataset.c),true);
  };
  table.onpointerup = () => { dragging = false; };
  table.onfocusin = event => {
    const td = event.target.closest("td");
    if (td && !editor && cell(...end) !== td) select(Number(td.dataset.r),Number(td.dataset.c));
  };
  table.ondblclick = () => begin();
  table.onkeydown = event => {
    if (editor || busy || event.ctrlKey || event.metaKey || event.altKey) return;
    const move = {ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1],Tab:[0,event.shiftKey ? -1 : 1]}[event.key];
    if (move) {
      event.preventDefault();
      select(end[0]+move[0],end[1]+move[1],event.shiftKey && event.key !== "Tab");
    } else if (event.key === "Enter" || event.key === "F2") {
      event.preventDefault(); begin();
    } else if (event.key.length === 1) {
      event.preventDefault(); begin(event.key);
    }
  };
  const discard = () => !busy && (!pending.size || confirm(t("Discard unsaved edits?","Hylätäänkö tallentamattomat muutokset?")));
  close.onclick = () => { if (discard()) dialog.close(); };
  dialog.oncancel = event => { if (!discard()) event.preventDefault(); };
  body.querySelector("[data-reset]").onclick = () => {
    if (!discard()) return;
    pending.clear();
    table.querySelectorAll(".changed").forEach(td => {
      td.textContent = display(Number(td.dataset.r),Number(td.dataset.c));
      td.classList.remove("changed");
    });
    message.textContent = "";
    status();
  };
  save.onclick = async () => {
    if (busy || !pending.size) return;
    const edits = [...pending].map(([r,after]) => {
      const item = rows[r];
      const before = Object.fromEntries(Object.keys(after).map(key => [key,item[key] ?? null]));
      return {id:item.id,before,after,quantity_unit:item.quantity_unit,weight_unit:item.weight_unit};
    });
    busy = true;
    status();
    const token = state.accessToken;
    try {
      await api("/api/stock/cells",{method:"PATCH",body:JSON.stringify({rows:edits})});
    } catch (error) {
      message.textContent = error.message;
      busy = false;
      status();
      return;
    }
    dialog.close();
    if (token !== state.accessToken) return;
    try {
      await refreshPdbList(panel,tab,true);
      showNotice(t("Inventory saved.","Varasto tallennettu."),"success");
    } catch {
      showNotice(t("Saved. Refresh the table to see changes.","Tallennettu. Päivitä taulukko nähdäksesi muutokset."),"error");
    }
  };
  dialog.showModal();
  status();
  const key = {quantity:"current_quantity",weight:"measured_weight",location:"stock_location_id",expiry_date:"expiry_date"}[start?.dataset.key];
  const index = start ? rows.findIndex(item => item.id === Number(start.parentElement.dataset.row)) : 0;
  select(Math.max(0,index),Math.max(2,columns.findIndex(([name]) => name === key)));
  if (key) begin();
}

function ositiumUrl(mode) {
  return /^\d+(?:\/\d+)?$/.test(mode) ? "/ositium/" + mode : "/ositium";
}

function mobileOsitium() {
  return browserDisplay.isMobile();
}

function notebookSetupHint(t) {
  return t("Create a notebook in Portal under Settings → User → Manage Books.",
    "Luo muistikirja Portalissa kohdassa Asetukset → Käyttäjä → Hallitse kirjoja.");
}

function editPageName(parent, t, current, commit, remove, publicRef) {
  const dialog = document.createElement("dialog");
  dialog.className = "quick-capture-dialog note-name-dialog";
  const heading = current ? t("Page settings", "Sivun asetukset") : t("New page", "Uusi sivu");
  dialog.setAttribute("aria-label", heading);
  const reference = publicRef ? '<div>1NT-ID <code>' + escapeHtml(publicRef) + '</code></div>' : "";
  dialog.innerHTML = '<form><strong>' + heading + '</strong>' + reference + '<label>' + t("Page name", "Sivun nimi") +
    '<input required autofocus maxlength="255" autocomplete="off"></label>' +
    '<div class="form-actions"><button type="button" class="registry-button">' + t("Cancel", "Peruuta") +
    '</button><button type="submit" class="registry-button registry-primary">' +
    (current ? t("Save", "Tallenna") : t("Create", "Luo")) + '</button></div></form>';
  const input = dialog.querySelector("input");
  input.value = current;
  input.oninput = () => input.setCustomValidity("");
  dialog.querySelector("button").onclick = () => dialog.close();
  if (remove) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "registry-button danger-action";
    button.textContent = t("Delete page", "Poista sivu");
    button.onclick = () => {
      if (!window.confirm(t('Delete the page “' + current + '”?', 'Poistetaanko sivu ”' + current + '”?'))) return;
      dialog.close();
      remove();
    };
    dialog.querySelector(".form-actions").prepend(button);
  }
  dialog.querySelector("form").onsubmit = event => {
    event.preventDefault();
    const name = input.value.trim();
    if (!name) {
      input.setCustomValidity(t("Enter a page name.", "Anna sivulle nimi."));
      input.reportValidity();
      return;
    }
    dialog.close();
    commit(name);
  };
  dialog.onclose = () => dialog.remove();
  parent.append(dialog);
  dialog.showModal();
  input.select();
}

// Notebook is mounted once per Portal tab. Drafts only live in that tab.
function createNotebook({ api, path, mode, t, renderSheet, manageBooks, onMode, standalone = false, listOnly = false }) {
  const root = document.createElement("section");
  root.className = "notebook settings-groups";
  root.lang = t("en", "fi");
  const find = selector => root.querySelector(selector);
  let book, page, editor, timer, saving, removing = false, disposed = false;
  let request = 0;

  function pending() {
    return Boolean(removing || saving || editor?.dirty());
  }

  function dispose() {
    disposed = true;
    clearTimeout(timer);
    request++;
  }

  function updateList() {
    const list = find(".note-pages");
    list.replaceChildren();
    for (const item of book.pages) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = item.title;
      if (item.id === page?.id) button.setAttribute("aria-current", "page");
      if (item.page_type === "sheet") button.className = "note-sheet";
      button.onclick = () => navigate("page", item.id);
      list.append(button);
    }
  }

  async function save() {
    clearTimeout(timer);
    if (saving) {
      if (!await saving) return false;
      return save();
    }
    if (!editor?.dirty() || disposed) return true;
    const draft = editor.read();
    if (!draft.title) {
      editor.status(t("Enter a page title.", "Anna sivulle otsikko."), true);
      return false;
    }
    const creating = !page.id;
    if (!creating) draft.revision = page.revision;
    editor.status(t("Saving…", "Tallennetaan…"));
    const url = path + "/" + book.id + "/pages" + (creating ? "" : "/" + page.id);
    saving = api(url, { method: creating ? "POST" : "PUT", body: JSON.stringify(draft) })
      .then(result => {
        if (disposed) return false;
        Object.assign(page, result);
        if (creating) book.pages.push({ id: page.id, page_type: "markdown" });
        book.pages.find(item => item.id === page.id).title = page.title;
        if (creating) onMode(book.id + "/" + page.id);
        updateList();
        editor.status(editor.dirty() ? t("Unsaved", "Tallentamatta") : t("Saved", "Tallennettu"));
        return true;
      })
      .catch(error => {
        if (disposed) return false;
        const message = error.status === 409
          ? t("Changed elsewhere. Save your version as a copy.", "Sivua on muutettu muualla. Tallenna oma versiosi kopiona.")
          : error.status === 422
            ? t("Check the title and content length (max 1,000,000 characters).", "Tarkista otsikko ja tekstin pituus (enintään 1 000 000 merkkiä).")
            : t("Save failed. Try again.", "Tallennus epäonnistui. Yritä uudelleen.");
        editor.status(message, true);
        if (error.status === 409) {
          editor.offerCopy(() => {
            if (saving || disposed) return;
            Object.assign(page, { id: null, revision: null, title: "", content: "" });
            editor.prepareCopy();
            save();
          });
        }
        return false;
      })
      .finally(() => { saving = null; });
    return saving;
  }

  async function removePage() {
    if (removing || disposed || !page?.id) return;
    ++request;
    removing = root.inert = true;
    try {
      if (!await save() || disposed || editor.dirty()) return;
      const url = path + "/" + book.id + "/pages/" + page.id;
      await api(url, { method: "DELETE", headers: { "X-Note-Revision": page.revision } });
      if (disposed) return;
      book.pages = book.pages.filter(item => item.id !== page.id);
      page = editor = null;
      onMode(String(book.id), { replace: true });
      showBook(book, null);
    } catch (error) {
      if (disposed) return;
      const message = error.status === 409
        ? t("Page changed elsewhere. Reopen it before deleting.", "Sivua on muutettu muualla. Avaa se uudelleen ennen poistamista.")
        : t("Could not delete the page. Try again.", "Sivun poisto epäonnistui. Yritä uudelleen.");
      editor?.status(message, true);
    } finally {
      removing = root.inert = false;
    }
  }

  function changed() {
    clearTimeout(timer);
    editor.status(editor.dirty() ? t("Unsaved", "Tallentamatta") : "");
    timer = setTimeout(save, 900);
  }

  async function navigate(action, id, selected) {
    if (removing) return false;
    const current = ++request;
    if (pending() && !await save()) return false;
    if (current !== request || disposed) return;
    if (editor?.dirty()) return false;
    if (action === "books") return load();
    if (action === "book") return load(id, selected);
    if (action === "new") {
      display({ title: id, content: "", page_type: "markdown" });
      find(".note-text").focus();
      return save();
    }
    if (action === "page" && id === page?.id) return;
    const area = find(".note-area");
    area.onkeydown = null;
    editor = page = null;
    updateList();
    area.textContent = t("Loading…", "Ladataan…");
    try {
      const data = await api(path + "/" + book.id + "/pages/" + id);
      if (current === request) display(data);
    } catch {
      if (current === request) area.textContent = t("Could not load page. Select it to retry.", "Lataus epäonnistui. Valitse sivu uudelleen.");
    }
  }

  function display(data) {
    page = data;
    const area = find(".note-area");
    if (standalone) find(".note-window").classList.add("note-open");
    if (page.id) onMode(book.id + "/" + page.id);
    updateList();
    if (page.page_type === "sheet") {
      editor = null;
      area.innerHTML = '<h3>' + escapeHtml(page.title) + '</h3>' + renderSheet(page);
    } else {
      editor = mountNoteEditor(area, page, t, changed, save, removePage);
      if (standalone) {
        const name = document.createElement("strong");
        name.className = "ositium-book";
        name.textContent = book.name;
        area.querySelector(".note-top").prepend(name);
      }
    }
    if (standalone) {
      const back = document.createElement("button");
      back.className = "ositium-up";
      back.textContent = "← " + t("Pages", "Sivut");
      back.onclick = () => history.back();
      area.prepend(back);
      if (mobileOsitium()) window.scrollTo(0, 0);
    }
  }

  function showBook(data, selected) {
    book = data;
    root.innerHTML = '<div class="note-window">' +
      '<nav class="note-sidebar"><button class="note-back">← ' + t("All notebooks", "Kaikki muistikirjat") + '</button>' +
      '<strong>' + escapeHtml(book.name) + '</strong>' +
      '<button class="note-new">＋ ' + t("New page", "Uusi sivu") + '</button>' +
      (standalone ? '<div class="ositium-pages">' + t("Pages", "Sivut") + '</div>' : '') +
      '<div class="note-pages"></div></nav><div class="note-area"></div></div>';
    find(".note-back").onclick = () => standalone ? history.back() : navigate("books");
    find(".note-new").onclick = () => editPageName(root, t, "", name => navigate("new", name));
    const mobile = standalone && mobileOsitium();
    const first = selected === undefined && !mobile
      ? book.pages.find(item => item.page_type === "markdown") || book.pages[0]
      : book.pages.find(item => item.id === selected);
    if (first) return navigate("page", first.id);
    updateList();
    if (mobile) window.scrollTo(0, 0);
    const area = find(".note-area");
    if (!selected && book.pages.length) area.classList.add("note-choose-page");
    area.innerHTML = '<div class="note-empty"><strong></strong><p></p></div>';
    area.querySelector("strong").textContent = book.name;
    area.querySelector("p").textContent = selected
      ? t("Page not found. Choose another page.", "Sivua ei löytynyt. Valitse toinen sivu.")
      : book.pages.length ? t("Choose a page.", "Valitse sivu.")
        : t("Choose New page to start writing.", "Aloita valitsemalla Uusi sivu.");
  }

  function showBooks(books) {
    const manage = standalone ? "" : '<div><button class="registry-button">' +
      t("Manage books", "Hallitse kirjoja") + '</button></div>';
    root.innerHTML = manage + '<div class="settings-group settings-group-3"><h3>' +
      t("Notebooks", "Muistikirjat") + '</h3><div class="settings-tiles"></div></div>';
    if (!standalone) find(".registry-button").onclick = manageBooks;
    const tiles = find(".settings-tiles");
    for (const item of books) {
      const button = document.createElement("button");
      button.className = "settings-tile";
      button.innerHTML = "<span>" + escapeHtml(item.name) + "</span>" +
        (item.description ? "<small>" + escapeHtml(item.description) + "</small>" : "") +
        '<span class="settings-tile-arrow" aria-hidden="true">›</span>';
      button.onclick = () => load(item.id);
      tiles.append(button);
    }
    if (!books.length) {
      tiles.className = "notebook-description";
      tiles.textContent = notebookSetupHint(t);
    }
  }

  async function load(id, selected) {
    const current = ++request;
    editor = page = book = null;
    onMode(id ? String(id) + (selected ? "/" + selected : "") : "books");
    root.textContent = t("Loading…", "Ladataan…");
    try {
      const data = await api(id ? path + "/" + id : path);
      if (current !== request) return;
      if (id) showBook(data, selected);
      else showBooks(data);
    } catch {
      if (current !== request) return;
      root.innerHTML = '<p role="alert">' + t("Could not load notebooks.", "Muistikirjoja ei voitu ladata.") +
        '</p><div><button class="registry-button">' + t("Retry", "Yritä uudelleen") + '</button></div>';
      find("button").onclick = () => load(id, selected);
      if (id) {
        const back = document.createElement("button");
        back.className = "registry-button";
        back.textContent = t("All notebooks", "Kaikki muistikirjat");
        back.onclick = () => load();
        find("div").append(back);
      }
    }
  }

  const [bookId, pageId] = mode.split("/").map(Number);
  load(bookId, listOnly ? null : pageId);
  return { root, pending, dispose, selectBook: (id, selected) => id ? navigate("book", id, selected) : navigate("books") };
}

// Ositium keeps its book picker outside the editor so switching books can flush drafts first.
function mountOsitium(shell, options) {
  const { api, path, t } = options;
  shell.lang = t("en", "fi");
  shell.innerHTML = '<header class="app-header ositium-bar"><span class="brand-mark">1NT</span>' +
    '<button type="button" aria-expanded="false" aria-controls="ositium-picker">' +
    '<span class="ositium-icon" aria-hidden="true"></span>Notebook <span aria-hidden="true">⌄</span></button>' +
    '<div id="ositium-picker" hidden><div class="ositium-choices"></div>' +
    '<div role="alert"></div></div></header><main></main>';
  const find = selector => shell.querySelector(selector);
  const main = find("main");
  const toggle = find(".ositium-bar > button");
  const picker = find("#ositium-picker");
  const choices = find(".ositium-choices");
  const error = find('[role="alert"]');
  let editor, selected, disposed = false, generation = 0;
  let activeUrl = location.pathname;
  let restoring = 0;

  function route() {
    const [, , book, page] = location.pathname.split("/");
    return [Number(book) || null, Number(page) || null];
  }

  // Give a fresh deep link a book and a library to return to, once per entry.
  const [initialBook, initialPage] = route();
  const firstVisit = !history.state?.ositium;
  if (firstVisit) {
    history.replaceState({ ositium: true }, "", "/ositium");
    if (initialBook) history.pushState({ ositium: true }, "", ositiumUrl(initialBook));
    if (initialBook && initialPage) history.pushState({ ositium: true, previous: location.pathname }, "", activeUrl);
  }

  async function restoreRoute() {
    const previous = activeUrl;
    const change = ++restoring;
    const [book, page] = route();
    showPicker(false);
    const result = await selectBook(book, page);
    if (disposed || change !== restoring) return;
    restoring = 0;
    if (result === false) history.pushState({ ositium: true }, "", previous);
    activeUrl = location.pathname;
  }
  window.addEventListener("popstate", restoreRoute);

  function showPicker(open) {
    picker.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    if (open) (choices.querySelector('[aria-current]') || choices.querySelector("button") || toggle).focus();
  }

  function selectBook(id, pageId) {
    showPicker(false);
    toggle.focus();
    if (editor) return editor.selectBook(id, pageId);
    editor = createNotebook({
      ...options, standalone: true, mode: id ? String(id) + (pageId ? "/" + pageId : "") : "books",
      listOnly: pageId === null,
      onMode(mode, { replace = false } = {}) {
        const url = ositiumUrl(mode);
        if (!restoring && url !== location.pathname) {
          if (replace) {
            const alreadyListed = history.state?.previous === url;
            history.replaceState({ ositium: true }, "", url);
            if (alreadyListed) history.back();
          } else {
            history.pushState({ ositium: true, previous: location.pathname }, "", url);
          }
        }
        if (!restoring) activeUrl = url;
        selected = Number(mode.split("/")[0]);
        for (const button of choices.children) {
          if (Number(button.value) === selected) button.setAttribute("aria-current", "true");
          else button.removeAttribute("aria-current");
        }
      },
    });
    main.replaceChildren(editor.root);
  }

  async function refresh(initial = false) {
    const current = ++generation;
    try {
      const books = await api(path);
      if (disposed || generation !== current) return;
      error.textContent = "";
      choices.replaceChildren();
      for (const book of books) {
        const button = document.createElement("button");
        button.textContent = book.name;
        button.value = String(book.id);
        if (book.id === selected) button.setAttribute("aria-current", "true");
        button.onclick = () => selectBook(book.id);
        choices.append(button);
      }
      if (initial && !editor && books.length) selectBook(books[0].id);
      if (!books.length) {
        choices.textContent = notebookSetupHint(t);
        if (!editor) main.textContent = notebookSetupHint(t);
      }
    } catch {
      if (disposed || generation !== current) return;
      error.textContent = t("Could not load notebooks. Reopen the menu to retry.", "Lataus epäonnistui. Avaa valikko uudelleen.");
      showPicker(true);
    }
  }

  toggle.onclick = () => {
    showPicker(picker.hidden);
    if (!picker.hidden) refresh();
  };
  shell.onkeydown = event => {
    if (event.key === "Escape" && !picker.hidden) {
      showPicker(false);
      toggle.focus();
    }
  };
  shell.onpointerdown = event => {
    if (!event.target.closest(".ositium-bar")) showPicker(false);
  };
  if (initialBook || !firstVisit || mobileOsitium()) selectBook(initialBook, initialPage);
  else refresh(true);
  return {
    pending: () => Boolean(editor?.pending()),
    dispose() {
      disposed = true;
      window.removeEventListener("popstate", restoreRoute);
      editor?.dispose();
      shell.onpointerdown = shell.onkeydown = null;
      shell.replaceChildren();
    },
  };
}

// Render a small Markdown subset. Never interpret stored HTML or load embedded resources.
function noteInline(text, depth = 0) {
  if (depth > 6 || text.length > 16384) return escapeHtml(text);
  const tokens = /(\x60[^\x60]+\x60|\[[^\]]+\]\(https?:\/\/[^\s()]+\)|\*\*\*.+?\*\*\*|\*\*.+?\*\*|~~.+?~~|\*[^*]+\*)/gi;
  return text.split(tokens).map((part, index) => {
    if (!(index % 2)) return escapeHtml(part);
    if (part.startsWith("\x60")) return "<code>" + escapeHtml(part.slice(1, -1)) + "</code>";
    if (part.startsWith("[")) {
      const split = part.indexOf("](");
      return '<a target="_blank" rel="noopener noreferrer" href="' + escapeHtml(part.slice(split + 2, -1)) +
        '">' + escapeHtml(part.slice(1, split)) + "</a>";
    }
    const mark = part.startsWith("***") ? "***" : part.startsWith("**") ? "**" : part.startsWith("~~") ? "~~" : "*";
    const tag = { "**": "strong", "*": "em", "~~": "s", "***": "strong" }[mark];
    const value = noteInline(part.slice(mark.length, -mark.length), depth + 1);
    return "<" + tag + ">" + (mark === "***" ? "<em>" + value + "</em>" : value) + "</" + tag + ">";
  }).join("");
}

// Preserve the original spelling of unchanged blocks when another block is edited.
const originalNoteBlocks = new WeakMap();

function renderNoteText(target, text) {
  const lines = text.split(/\r?\n/);
  const blocks = [];
  const originals = [];
  let list = "";
  function closeList() {
    if (list) blocks.push("</" + list + ">");
    list = "";
  }
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const item = line.match(/^([-*]|\d+\.) (.*)$/);
    if (item) {
      const kind = /^\d/.test(item[1]) ? "ol" : "ul";
      if (list !== kind) {
        closeList();
        list = kind;
        blocks.push("<" + kind + ">");
        originals.push([]);
      }
      originals.at(-1).push(line);
      const task = item[2].match(/^\[([ xX])\] (.*)$/);
      const box = task ? '<input type="checkbox" aria-label="Task"' + (task[1] === " " ? "" : " checked") + "> " : "";
      blocks.push("<li>" + box + noteInline(task ? task[2] : item[2]) + "</li>");
      continue;
    }
    closeList();
    if (line.startsWith("\x60\x60\x60")) {
      const end = lines.indexOf("\x60\x60\x60", i + 1);
      if (end > i) {
        originals.push(lines.slice(i, end + 1));
        blocks.push('<pre data-fence="' + escapeHtml(line) + '">' + escapeHtml(lines.slice(i + 1, end).join("\n")) + "</pre>");
        i = end;
        continue;
      }
    }
    const prefix = line.match(/^(#{1,3}|>) /)?.[0] || "";
    originals.push([line]);
    const tag = prefix === "> " ? "blockquote" : prefix ? "h" + (prefix.length - 1) : "p";
    blocks.push("<" + tag + ">" + (noteInline(line.slice(prefix.length)) || "<br>") + "</" + tag + ">");
  }
  closeList();
  target.innerHTML = blocks.join("");
  [...target.children].forEach((node, i) => {
    originalNoteBlocks.set(node, { html: node.outerHTML, text: originals[i].join("\n") });
  });
}

function noteMarkdown(root) {
  function convert(node) {
    if (node.nodeType === Node.TEXT_NODE) return node.data.replaceAll("\u00a0", " ");
    const tag = node.nodeName;
    if (tag === "BR") return node.parentNode.childNodes.length === 1 ? "" : "\n";
    if (tag === "INPUT") return node.checked ? "[x]" : "[ ]";
    if (tag === "PRE") return (node.dataset.fence || "\x60\x60\x60") + "\n" + node.innerText + "\n\x60\x60\x60";
    const children = [...node.childNodes].map(convert);
    if (tag === "UL" || tag === "OL") return children.join("\n");
    const value = children.join("");
    if (tag === "LI") {
      const parent = node.parentNode;
      return (parent.nodeName === "OL" ? ([...parent.children].indexOf(node) + 1) + ". " : "- ") + value;
    }
    if (tag === "A") return "[" + value + "](" + node.getAttribute("href") + ")";
    const mark = { STRONG: "**", B: "**", I: "*", EM: "*", S: "~~", STRIKE: "~~", CODE: "\x60" }[tag];
    if (mark) return mark + value + mark;
    return ({ H1: "# ", H2: "## ", H3: "### ", BLOCKQUOTE: "> " }[tag] || "") + value;
  }
  return [...root.childNodes].map(node => {
    const original = originalNoteBlocks.get(node);
    if (original && original.html === node.outerHTML) return original.text;
    return convert(node);
  }).join("\n");
}

function mountNoteEditor(area, page, t, changed, save, removePage) {
  const find = selector => area.querySelector(selector);
  const tools = [
    ["bold", "<b>B</b>", t("Bold", "Lihavointi")],
    ["italic", "<i>I</i>", t("Italic", "Kursivointi")],
    ["strikeThrough", "<s>S</s>", t("Strikethrough", "Yliviivaus")],
    ["insertUnorderedList", "• ☰", t("Bullets", "Luettelo")],
    ["insertOrderedList", "1. ☰", t("Numbering", "Numerointi")],
    ["task", "☑", t("Task list", "Tehtävälista")],
    ["blockquote", "❞", t("Quote", "Lainaus")],
    ["link", "↗", t("Link", "Linkki")],
    ["pre", "&lt;/&gt;", t("Code block", "Koodilohko")],
    ["undo", "↶", t("Undo", "Kumoa")],
    ["redo", "↷", t("Redo", "Tee uudelleen")],
  ];
  const settingsLabel = t("Page settings", "Sivun asetukset");
  const bodyLabel = t("Note text", "Muistiinpanon teksti");
  area.innerHTML = '<div class="note-top"><div class="note-modes"><button aria-pressed="true">' +
    t("Normal", "Normaali") + '</button><button aria-pressed="false">Markdown</button></div>' +
    '<span role="status"></span><button class="note-copy" hidden>' + t("Save as copy", "Tallenna kopiona") +
    '</button><button class="note-save">' + t("Save", "Tallenna") + '</button>' +
    '<button class="note-settings" title="' + settingsLabel + '" aria-label="' + settingsLabel + '" aria-haspopup="dialog">⚙</button></div>' +
    '<div class="note-tools" role="group" aria-label="' + t("Formatting", "Muotoilu") + '">' +
    '<select aria-label="' + t("Text style", "Tekstityyli") + '"><option value="p">' + t("Paragraph", "Leipäteksti") +
    '</option>' + [1, 2, 3].map(n => '<option value="h' + n + '">' + t("Heading ", "Otsikko ") + n + '</option>').join("") +
    '</select>' + tools.map(([cmd, icon, label]) => '<button data-command="' + cmd + '" title="' + label +
      '" aria-label="' + label + '">' + icon + '</button>').join("") + '</div>' +
    '<div class="note-paper"><div class="note-text" contenteditable="true" role="textbox" aria-multiline="true" aria-label="' +
    bodyLabel + '"></div><textarea class="note-source" aria-label="Markdown" spellcheck="false" hidden></textarea></div>';
  let title = page.title;
  const rich = find(".note-text");
  const source = find(".note-source");
  const toolbar = find(".note-tools");
  const style = find("select");
  const [normal, markdown] = area.querySelectorAll(".note-modes button");
  const message = find('[role="status"]');
  source.value = page.content;
  renderNoteText(rich, page.content);
  let body = page.content;
  function read() {
    return { title, content: body };
  }
  function dirty() {
    const draft = read();
    if (!page.id) return true;
    return draft.title !== page.title || draft.content !== page.content;
  }
  function status(text, error = false) {
    message.textContent = text;
    message.classList.toggle("note-error", error);
    if (!error && !dirty()) find(".note-copy").hidden = true;
  }
  function offerCopy(copy) {
    const button = find(".note-copy");
    button.hidden = false;
    button.onclick = copy;
  }
  function prepareCopy() {
    find(".note-copy").hidden = true;
    title = Array.from(t("Copy of ", "Kopio – ") + title).slice(0, 255).join("");
  }
  function setMode(raw) {
    if (raw === rich.hidden) return;
    if (raw) source.value = body;
    else renderNoteText(rich, body);
    rich.hidden = toolbar.hidden = raw;
    source.hidden = !raw;
    normal.setAttribute("aria-pressed", String(!raw));
    markdown.setAttribute("aria-pressed", String(raw));
    (raw ? source : rich).focus();
  }
  normal.onclick = () => setMode(false);
  markdown.onclick = () => setMode(true);
  find(".note-settings").onclick = () => editPageName(area, t, title, name => {
    title = name;
    save();
  }, page.id ? removePage : null, page.id ? page.public_ref : null);
  source.oninput = () => { body = source.value; changed(); };
  rich.oninput = () => { body = noteMarkdown(rich); changed(); };
  rich.onchange = event => {
    if (event.target.type === "checkbox") {
      event.target.toggleAttribute("checked", event.target.checked);
      rich.oninput();
    }
  };
  rich.onpaste = event => {
    event.preventDefault();
    document.execCommand("insertText", false, event.clipboardData.getData("text/plain"));
  };
  rich.ondrop = event => event.preventDefault();
  rich.onclick = event => {
    if (event.target.closest("a") && !event.ctrlKey && !event.metaKey) event.preventDefault();
  };
  find(".note-save").onclick = save;
  area.onkeydown = event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
      event.preventDefault();
      save();
    }
  };

  function updateTools() {
    const tag = document.queryCommandValue("formatBlock").toLowerCase();
    style.value = ["h1", "h2", "h3"].includes(tag) ? tag : "p";
    for (const button of toolbar.querySelectorAll("button")) {
      const cmd = button.dataset.command;
      if (["bold", "italic", "strikeThrough", "insertUnorderedList", "insertOrderedList"].includes(cmd)) {
        button.setAttribute("aria-pressed", String(document.queryCommandState(cmd)));
      }
    }
  }
  rich.onkeyup = rich.onmouseup = rich.onfocus = updateTools;
  function format(cmd, value) {
    rich.focus();
    const selection = window.getSelection();
    if (!rich.contains(selection.anchorNode)) return;
    const before = rich.innerHTML;
    if (cmd === "task") {
      if (!document.queryCommandState("insertUnorderedList")) document.execCommand("insertUnorderedList");
      const anchor = selection.anchorNode;
      const li = (anchor.nodeType === 1 ? anchor : anchor.parentElement).closest("li");
      if (li) {
        const box = li.querySelector("input");
        if (box) box.remove();
        else li.insertAdjacentHTML("afterbegin", '<input type="checkbox" aria-label="Task"> ');
      }
    } else if (cmd === "link") {
      const url = window.prompt(t("Link address (HTTP or HTTPS)", "Linkin osoite (HTTP tai HTTPS)"), "https://");
      if (!url || !/^https?:\/\/[^\s()]+$/i.test(url)) return;
      if (selection.isCollapsed) document.execCommand("insertHTML", false, '<a href="' + escapeHtml(url) + '">' + escapeHtml(url) + "</a>");
      else document.execCommand("createLink", false, url);
    } else if (cmd === "pre" || cmd === "blockquote") {
      document.execCommand("formatBlock", false, document.queryCommandValue("formatBlock") === cmd ? "p" : cmd);
    } else document.execCommand(cmd, false, value);
    if (before !== rich.innerHTML) rich.oninput();
    updateTools();
  }
  toolbar.onmousedown = event => { if (event.target.closest("button")) event.preventDefault(); };
  toolbar.onclick = event => {
    const button = event.target.closest("button");
    if (button) format(button.dataset.command);
  };
  style.onchange = () => format("formatBlock", style.value);
  return { read, dirty, status, offerCopy, prepareCopy };
}

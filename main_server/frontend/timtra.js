// The server owns every interval. Only the displayed elapsed time ticks locally.
function timtraDuration(seconds) {
  const value = Math.max(0, Math.floor(seconds));
  return [Math.floor(value / 3600), Math.floor(value / 60) % 60, value % 60]
    .map(n => String(n).padStart(2, "0")).join(":");
}

function timtraHistory(log) {
  const t = settingsText;
  const table = (heading, columns, rows) => `<h3>${heading}</h3>
    <div class="registry-scroll"><table class="data-table"><thead><tr>
      ${columns.map(text => `<th>${text}</th>`).join("")}</tr></thead><tbody>
      ${rows.map(cells => `<tr>${cells.map(text => `<td>${escapeHtml(text)}</td>`).join("")}</tr>`).join("")
        || `<tr><td colspan="${columns.length}">${t("No records", "Ei kirjauksia")}</td></tr>`}
    </tbody></table></div>`;
  const times = row => [trackedTime(row.started_at), row.ended_at ? trackedTime(row.ended_at) : t("Running", "Käynnissä"),
    row.ended_at ? timtraDuration((Date.parse(row.ended_at) - Date.parse(row.started_at)) / 1000) : "–"];
  const headings = [t("Start","Alku"), t("End","Loppu"), t("Duration","Kesto")];
  const project = t("Project","Projekti");
  return table(t("Project time","Projektiaika"), [project, ...headings],
      log.entries.map(row => [projectLabel(row), ...times(row)])) +
    table(t("Workdays","Työpäivät"), headings, log.sessions.map(times)) +
    table(t("Events","Tapahtumat"), [t("Time","Aika"), project, t("Note","Muistio")],
      log.events.map(row => [trackedTime(row.event_at), projectLabel(row), row.info]));
}

function renderTimtra() {
  const t = settingsText;
  const panel = document.createElement("section");
  panel.className = "panel timtra-panel";
  const actions = ["Log in", "Start", "Event", "Log out", "Stop", "Ready", "Project", "State", "Log"];
  panel.innerHTML = `<div class="timtra-grid">
    ${actions.map(action => `<button type="button" disabled data-timtra="${action}">${action}</button>`).join("")}
    </div><div class="timtra-meta">
      <strong data-project></strong><p class="timtra-clock"></p>
      <span data-session></span><strong data-elapsed></strong>
    </div>
    <p role="status">${t("Connecting…", "Yhdistetään…")}</p>
    ${state.standaloneTimtra ? "" : `<a class="standalone-open-link" href="/timtra" target="_blank" rel="noopener">${t("Open Timtra in a separate tab ↗", "Avaa Timtra uuteen välilehteen ↗")}</a>`}
    <section class="timtra-log-panel" hidden></section>`;
  contentGrid.replaceChildren(panel);
  const buttons = Object.fromEntries([...panel.querySelectorAll("button")].map(b => [b.dataset.timtra, b]));
  const status = panel.querySelector('[role="status"]');
  const log = panel.querySelector(".timtra-log-panel");
  const zone = encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
  const active = () => contentGrid.contains(panel) && state.view === "timtra" && Boolean(state.accessToken);
  let snapshot, selected, syncTime, busy = false, offline = false, detailed = false, logRevision;
  let requestId = 0;
  const request = (path, options = {}) => api("/api/timtra/" + path, {
    cache: "no-store", signal: AbortSignal.timeout(8000), ...options,
  });
  const serverNow = () => Date.parse(snapshot.server_time) + performance.now() - syncTime;
  const elapsed = start => timtraDuration((serverNow() - Date.parse(start)) / 1000);

  function tick() {
    if (!snapshot) return;
    panel.querySelector(".timtra-clock").textContent = trackedTime(serverNow());
    panel.querySelector("[data-session]").textContent = snapshot.session
      ? t("Clocked in", "Töissä") + " · " + elapsed(snapshot.session.started_at) : t("Clocked out", "Poissa");
    const text = [];
    if (snapshot.entry) {
      text.push(elapsed(snapshot.entry.started_at));
      if (detailed && snapshot.today_seconds != null) {
        const delta = (performance.now() - syncTime) / 1000;
        text.push(t("Today", "Tänään") + " " + timtraDuration(snapshot.today_seconds + delta),
          t("Total", "Yhteensä") + " " + timtraDuration(snapshot.project_seconds + delta));
      }
    }
    panel.querySelector("[data-elapsed]").textContent = text.join(" · ");
  }

  function controls() {
    const session = snapshot?.session, running = snapshot?.entry;
    const enabled = {"Log in": !session, "Log out": session, Project: session, Start: session,
      Stop: running, Event: running, Ready: running, Log: true, State: true};
    for (const [action, button] of Object.entries(buttons)) {
      button.disabled = busy || (action !== "State" && (!snapshot || offline || !enabled[action]));
    }
    buttons["Log in"].classList.toggle("timtra-current", Boolean(session));
    buttons["Log out"].classList.toggle("timtra-current", Boolean(snapshot && !session));
    buttons.Log.setAttribute("aria-expanded", String(!log.hidden));
    buttons.State.setAttribute("aria-pressed", String(detailed));
  }

  function display(next, keepStopped = false) {
    if (snapshot?.session?.id !== next.session?.id || (snapshot?.entry && !next.entry && !keepStopped)) selected = null;
    if (next.entry) selected = {...next.entry, id: next.entry.project_id};
    snapshot = next;
    syncTime = performance.now();
    panel.querySelector("[data-project]").textContent = selected ? projectLabel(selected) : "";
    tick();
    controls();
  }

  async function update(action, data = {}, revision = snapshot?.revision) {
    if (busy || !active()) return;
    // A user command may overtake a poll. Ignore the older response.
    const id = ++requestId;
    busy = Boolean(action);
    if (action) controls();
    try {
      const wasOffline = offline;
      const previous = snapshot?.revision;
      const next = action
        ? await request(action + "?zone=" + zone, {method: "POST", body: JSON.stringify({revision, ...data})})
        : await request("state?totals=" + detailed + "&zone=" + zone);
      if (!active() || id !== requestId) return;
      offline = false;
      display(next, action === "stop");
      if (action || wasOffline || previous == null) status.textContent = "";
      if (!action && previous != null && previous !== next.revision) {
        status.textContent = t("Updated from another device.", "Tila päivittyi toiselta laitteelta.");
      }
      if (!log.hidden && logRevision !== next.revision) {
        const history = await request("log");
        if (!active() || id !== requestId) return;
        log.innerHTML = timtraHistory(history);
        logRevision = next.revision;
      }
    } catch (error) {
      if (!active() || id !== requestId) return;
      offline = true;
      status.textContent = error.status === 409 ? error.message :
        t("Sync failed. Retrying… ", "Synkronointi epäonnistui. Yritetään uudelleen… ") + error.message;
      if (action && active()) {
        // Never replay a command after a lost response. Read the committed state.
        try {
          const latest = await request("state");
          if (active()) {
            offline = false;
            display(latest);
            if (error.status !== 409) status.textContent = t("Check the refreshed state.", "Tarkista päivitetty tila.");
          }
        } catch { /* The next poll will retry. */ }
      }
    } finally {
      if (id === requestId) {
        busy = false;
        controls();
      }
    }
  }

  async function handle(action) {
    if (busy) return;
    if (action === "State") {
      detailed = !detailed;
      return update();
    }
    if (action === "Log") {
      log.hidden = !log.hidden;
      return update();
    }
    const revision = snapshot.revision;
    if (action === "Project" || action === "Start") {
      const start = project => update("start", {project_id: project.id}, revision);
      if (action === "Start" && selected && !snapshot.entry) return start(selected);
      const chooseOnly = action === "Project" && !snapshot.entry;
      return openTimtraProjectPicker({
        switching: Boolean(snapshot.entry), chooseOnly, now: serverNow,
        onSelect(project) {
          if (!active()) return;
          if (!chooseOnly) return start(project);
          if (revision !== snapshot.revision) return;
          selected = project;
          panel.querySelector("[data-project]").textContent = projectLabel(project);
        },
      });
    }
    if (action === "Event" || action === "Ready") {
      const note = window.prompt(action + " · " + projectLabel(snapshot.entry));
      if (note?.trim()) return update("event", {info: (action === "Ready" ? "Ready · " : "") + note.trim()});
      return;
    }
    const prompts = {
      "Log in": t("Start the workday?", "Aloitetaanko työpäivä?"),
      "Log out": t("End the workday and stop any timer?", "Päätetäänkö työpäivä ja pysäytetäänkö ajanotto?"),
      Stop: t("Stop project time?", "Pysäytetäänkö projektin ajanotto?"),
    };
    if (window.confirm(prompts[action])) return update({"Log in":"login", "Log out":"logout", Stop:"stop"}[action]);
  }
  for (const [action, button] of Object.entries(buttons)) button.onclick = () => handle(action);
  panel.timtraTick = tick;
  panel.timtraSync = () => update();
  update();
}

function syncVisibleTimtra() {
  if (!document.hidden) return contentGrid.querySelector(".timtra-panel")?.timtraSync?.();
}
window.setInterval(() => contentGrid.querySelector(".timtra-panel")?.timtraTick?.(), 1000);
window.setInterval(syncVisibleTimtra, 10000);
window.addEventListener("focus", syncVisibleTimtra);
window.addEventListener("online", syncVisibleTimtra);
document.addEventListener("visibilitychange", syncVisibleTimtra);

// Shared by the Portal shell, workspace navigation and Ositium.
const browserDisplay = (() => {
  const scales = [80, 90, 100, 110, 125, 150];
  const choices = { mode: ["auto", "desktop", "mobile"], scale: scales.map(String) };
  const defaults = { mode: "auto", scale: "100" };
  const keys = { mode: "1ntdb-display-mode", scale: "1ntdb-interface-scale" };
  const phone = window.matchMedia("(max-width: 720px)");
  const narrow = window.matchMedia("(max-width: 980px)");
  const values = { ...defaults };

  function isMobile() {
    return values.mode === "mobile" || (values.mode === "auto" && phone.matches);
  }

  function apply() {
    const root = document.documentElement;
    root.dataset.layout = isMobile() ? "mobile" : "desktop";
    root.dataset.compact = String(isMobile() || narrow.matches);
    root.style.setProperty("--app-scale", String(Number(values.scale) / 100));
    document.querySelectorAll("[data-browser-setting]").forEach(select => {
      select.value = values[select.dataset.browserSetting];
    });
  }

  function load() {
    for (const name of Object.keys(keys)) {
      try {
        const saved = localStorage.getItem(keys[name]);
        values[name] = choices[name].includes(saved) ? saved : defaults[name];
      } catch {
        // Storage can be disabled. Keep in-memory choices for this page.
      }
    }
    apply();
  }

  function save(name, value) {
    if (!choices[name]?.includes(value)) return false;
    values[name] = value;
    apply();
    try {
      localStorage.setItem(keys[name], value);
      return true;
    } catch {
      return false;
    }
  }

  phone.addEventListener("change", apply);
  narrow.addEventListener("change", apply);
  window.addEventListener("storage", event => {
    if (event.key === null || Object.values(keys).includes(event.key)) load();
  });
  load();
  return { scales, isMobile, save, get: name => values[name] };
})();

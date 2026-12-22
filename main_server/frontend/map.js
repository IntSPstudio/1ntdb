const mapSettingsPath = "/api/map/settings";
let disposeMap;
function stopPortalMap() {
  disposeMap?.();
  disposeMap = null;
}

function mapInstallGuide() {
  const t = settingsText;
  const base = "https://download.geofabrik.de/europe/";
  const link = (path, label) =>
    `<a href="${base}${path}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">${label}</a>`;
  const map = "finland-shortbread-1.0.mbtiles";
  const source = "finland-latest.osm.pbf";
  return `<details class="map-install-guide">
    <summary>${t("Download and install maps · Finland", "Karttojen lataus ja asennus · Suomi")}</summary>
    <p>${t("Map data is separate from the server release. For the Finland street map, you only need the MBTiles file.",
      "Kartta-aineistot ladataan erikseen. Suomen katukarttaan riittää yksi MBTiles-tiedosto.")}</p>
    <p>${t("Downloads are manual. Opening a Geofabrik link reveals your IP address and the selected region to Geofabrik. You can also download on another device and copy the files to the server.",
      "Lataukset käynnistetään käsin. Kun avaat Geofabrikin linkin, Geofabrik näkee IP-osoitteesi ja valitsemasi alueen. Voit myös ladata tiedostot toisella laitteella ja kopioida ne palvelimelle.")}</p>
    <p>${link("finland.html", t("Geofabrik · Finland downloads and file sizes", "Geofabrik · Suomen aineistot ja tiedostokoot"))}</p>
    <h4>${t("Finland street map", "Suomen katukartta")}</h4>
    <ol>
      <li>${t("Download", "Lataa")} ${link("finland/" + map, map)} (Shortbread 1.0).</li>
      <li>${t("Create private-data/maps in the 1ntdb server working directory if needed. Save the file at this path.",
        "Luo tarvittaessa kansio private-data/maps 1ntdb-palvelimen käynnistyshakemistoon. Tallenna tiedosto tähän polkuun.")}
        <code>private-data/maps/${map}</code></li>
      <li>${t("Reopen this settings panel and check that the map is installed. As an administrator, select Local only. Enter 9030-1008 in Portal search.",
        "Sulje ja avaa tämä asetuskohta uudelleen. Tarkista, että kartta näkyy asennettuna. Valitse ylläpitäjänä Vain paikallinen ja kirjoita Portaalin ylähakuun 9030-1008.")}</li>
    </ol>
    <details>
      <summary>${t("Optional · Local address lookup", "Valinnainen · Paikallinen osoitehaku")}</summary>
      <p>${t("Save the following file in the same folder to build the address index.", "Lataa osoitehakemiston rakentamista varten samaan kansioon tiedosto")}
        ${link(source, source)}.</p>
      <p>${t("Run these commands from the 1ntdb project root with the Python virtual environment active. The first downloads the import tool. The second builds the index locally.",
        "Suorita komennot 1ntdb:n juurikansiossa Pythonin virtuaaliympäristö aktivoituna. Ensimmäinen lataa tuontityökalun. Toinen rakentaa hakemiston paikallisesti.")}</p>
      <code>python -m pip install osmium==4.4.0</code>
      <code>python -m scripts.build_finland_addresses private-data/maps/${source} private-data/maps/finland-addresses.sqlite</code>
      <p>${t("Reopen Map settings, check the address count and enable local address lookup. Open Addresses with 9030-1300.",
        "Avaa kartta-asetukset uudelleen, tarkista osoitteiden määrä ja ota paikallinen osoitehaku käyttöön. Avaa osoiterekisteri tunnuksella 9030-1300.")}</p>
    </details>
    <p>${t("For custom paths or updates, see README_INSTALL.md in the release. Build updates in a new file and stop the server before replacing the old file.",
      "Poikkeavat tiedostopolut ja päivitysohjeet löytyvät julkaisun README_INSTALL.md-tiedostosta. Tee päivitys uuteen tiedostoon ja pysäytä palvelin ennen vanhan tiedoston vaihtamista.")}</p>
  </details>`;
}

async function loadMapSettings(panel) {
  const t = settingsText;
  const labels = {
    off: t("Off", "Pois käytöstä"),
    local: t("Local only · block external tiles", "Vain paikallinen · estä ulkoiset karttapyynnöt"),
    osm: t("Allow optional external tiles", "Salli valinnaiset ulkoiset karttapyynnöt"),
  };
  async function update(provider, geocoding) {
    panel.textContent = t("Please wait…", "Odota…");
    try {
      const result = geocoding === undefined
        ? await api(mapSettingsPath, provider ? {method: "PUT", body: JSON.stringify({provider})} : {})
        : await api(mapSettingsPath + "/geocoding", {method: "PUT", body: JSON.stringify({enabled: geocoding})});
      panel.replaceChildren();
      const heading = document.createElement("strong");
      heading.textContent = t("All users · ", "Kaikki käyttäjät · ") + labels[result.provider];
      panel.append(heading);
      const status = document.createElement("p");
      status.textContent = result.finland_max_zoom
        ? t("Finland street map installed on this server.", "Suomen katukartta asennettu paikallisesti.")
        : t("Finland map missing or unreadable.", "Suomen kartta puuttuu tai sitä ei voi lukea.");
      panel.append(status);
      const lookup = document.createElement("p");
      const enabled = result.geocoding_enabled;
      const mode = !enabled ? t("Off", "Pois käytöstä") : result.provider === "off"
        ? t("Paused by map switch", "Kartan pääkytkin estää haun") : t("On", "Käytössä");
      lookup.textContent = t("Local address lookup", "Paikallinen osoitehaku") + " · " + mode + " · " +
        (result.address_count ? result.address_count.toLocaleString() + t(" addresses", " osoitetta")
          : t("Index unavailable", "Hakemisto ei ole käytettävissä"));
      panel.append(lookup);
      const note = document.createElement("p");
      note.textContent = t("Open with 9030-1008. The local map stays on this server. Optional external tiles reveal your IP, site origin and viewed area to OpenStreetMap. Address lookup always stays on this server.",
        "Avaa haulla 9030-1008. Paikallinen kartta toimii omalla palvelimella. Ulkoista karttaa käytettäessä OpenStreetMap näkee IP-osoitteen, sivuston alkuperän ja katsotun alueen. Osoitehaku tehdään aina omalla palvelimella.");
      panel.append(note);
      if (!result.can_manage) {
        panel.append(t("Only an administrator can change this setting.", "Vain ylläpitäjä voi muuttaa tätä asetusta."));
        return;
      }
      const controls = document.createElement("div");
      controls.className = "map-tools";
      for (const [key, label] of Object.entries(labels)) {
        const button = document.createElement("button");
        button.className = "registry-button";
        button.type = "button";
        button.textContent = key === "off" ? t("Turn map off for everyone", "Sammuta kartta kaikilta") : label;
        button.disabled = key !== "off" && result.provider === key;
        button.onclick = () => update(key);
        controls.append(button);
      }
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "registry-button";
      toggle.textContent = enabled ? t("Disable address lookup", "Poista osoitehaku käytöstä")
        : t("Enable local address lookup", "Ota paikallinen osoitehaku käyttöön");
      toggle.disabled = !enabled && !result.address_count;
      toggle.onclick = () => update(null, !enabled);
      controls.append(toggle);
      panel.append(controls);
    } catch {
      panel.textContent = t("Could not verify map settings. Reopen to retry.", "Asetusta ei voitu varmistaa. Avaa asetukset uudelleen.");
    }
  }
  await update();
}

let mapAssets;
function loadMapAssets(hasCoastline) {
  function load(path) {
    return new Promise((resolve, reject) => {
      const css = path.endsWith(".css");
      const element = document.createElement(css ? "link" : "script");
      element.onload = resolve;
      element.onerror = reject;
      if (css) element.rel = "stylesheet";
      element[css ? "href" : "src"] = "/static/vendor/" + path;
      document.head.append(element);
    });
  }
  return mapAssets ??= Promise.all([
    load("leaflet/leaflet.css"), load("leaflet.markercluster/MarkerCluster.css"),
    load("leaflet.markercluster/MarkerCluster.Default.css"),
    load("leaflet/leaflet.js").then(() => Promise.all([
      load("leaflet.markercluster/leaflet.markercluster.js"), load("protomaps/protomaps-leaflet.js"),
    ])),
    hasCoastline ? fetch("/static/vendor/leaflet/land.geojson").then(response => response.json()).catch(() => null) : null,
  ]).then(items => items.at(-1)).catch(error => { mapAssets = null; throw error; });
}

// Find a compact majority at progressively wider geographic scales.
// Overlapping cells avoid separating neighbours at a grid boundary.
function mapFocus(points) {
  if (points.length < 3) return points;
  for (const size of [0.25, 1, 4, 12, 30, 60]) {
    const cells = new Map();
    let largest = [];
    for (const point of points) {
      const x = Math.floor(point.lon * 2 / size);
      const y = Math.floor(point.lat * 2 / size);
      for (const i of [x, x + 1]) for (const j of [y, y + 1]) {
        const key = i + "," + j;
        if (!cells.has(key)) cells.set(key, []);
        const cell = cells.get(key);
        cell.push(point);
        if (cell.length > largest.length) largest = cell;
      }
    }
    if (largest.length > points.length / 2) return largest;
  }
  return points;
}

function mapCard(point) {
  const card = document.createElement("div");
  card.className = "map-card";
  for (const text of [point.name, point.address1, point.address2,
    [point.postcode, point.city].filter(Boolean).join(" "), point.country, point.lat + ", " + point.lon]) {
    if (!text) continue;
    const line = document.createElement(card.childElementCount ? "div" : "strong");
    line.textContent = text;
    card.append(line);
  }
  const open = document.createElement("button");
  open.className = "registry-button";
  open.textContent = settingsText("Open address", "Avaa osoite");
  open.onclick = () => switchView("registry", "addresses", {recordId: point.id});
  card.append(open);
  return card;
}

async function renderPortalMap() {
  const t = settingsText;
  const root = document.createElement("section");
  root.className = "portal-map";
  contentGrid.replaceChildren(root);
  root.textContent = t("Loading map…", "Ladataan karttaa…");
  let active = true, map, observer, timer;
  const controller = new AbortController();
  const options = {signal: controller.signal, cache: "no-store"};
  disposeMap = () => {
    active = false;
    controller.abort();
    clearTimeout(timer);
    observer?.disconnect();
    map?.remove();
    root.replaceChildren();
  };
  function close(message) {
    if (!active) return;
    stopPortalMap();
    root.textContent = message;
  }
  const failed = t("Map unavailable. Reopen to try again.", "Kartta ei ole käytettävissä. Avaa näkymä uudelleen.");
  try {
    const {provider, finland_max_zoom: maxZoom, has_coastline} = await api(mapSettingsPath, options);
    if (!active) return;
    if (!["local", "osm"].includes(provider)) {
      close(t("Map is off. Settings → System → Map", "Kartta on pois käytöstä. Asetukset → Järjestelmä → Kartta"));
      return;
    }
    async function check() {
      try {
        const result = await api(mapSettingsPath, {signal: AbortSignal.timeout(5000), cache: "no-store"});
        if (!active) return false;
        if (provider !== result.provider) {
          close(t("Map settings changed. Reopen the view.", "Kartta-asetukset muuttuivat. Avaa näkymä uudelleen."));
          return false;
        }
        return true;
      } catch { close(failed); return false; }
    }
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && active) check();
    }, {signal: controller.signal});
    async function monitor() {
      if (await check()) timer = setTimeout(monitor, 10000);
    }
    timer = setTimeout(monitor, 10000);
    const [{points, missing}, land] = await Promise.all([api("/api/map/locations", options), loadMapAssets(has_coastline)]);
    if (!active) return;
    root.innerHTML = '<div class="map-tools"></div><div class="map-canvas"></div><div class="map-summary"></div>';
    const canvas = root.querySelector(".map-canvas");
    const tools = root.querySelector(".map-tools");
    root.querySelector(".map-summary").textContent = t(
      points.length + " mapped · " + missing + " missing valid coordinates",
      points.length + " kartalla · " + missing + " ilman kelvollisia koordinaatteja");
    map = L.map(canvas, {minZoom: 1, maxZoom: 19, preferCanvas: true, attributionControl: false});
    L.control.attribution({prefix: false}).addTo(map);
    if (land && maxZoom) map.createPane("coast").style.zIndex = "175";
    const coast = land ? L.geoJSON(land, {interactive: false, pane: maxZoom ? "coast" : "overlayPane", attribution: "Natural Earth",
      style: {color: "#85a596", weight: 1, fillColor: "#e9efd9", fillOpacity: 1}}).addTo(map) : null;
    function focus(rows) {
      if (!rows.length && maxZoom) map.fitBounds([[59.7,19], [70.1,31.6]], {animate: false});
      else if (!rows.length) map.setView([20, 0], 1);
      else map.fitBounds(rows.map(p => [p.lat, p.lon]), {padding: [36,36], maxZoom: 15, animate: false});
    }
    focus(mapFocus(points));
    const status = document.createElement("strong");
    const localStatus = maxZoom
      ? t("Local · Finland", "Paikallinen · Suomi")
      : land ? t("Local coastline", "Paikallinen rantaviiva")
      : t("Locations only · Install a map in Settings", "Vain sijainnit · Asenna kartta asetuksista");
    status.textContent = localStatus;
    tools.append(status);
    const streets = maxZoom ? finlandLayer(maxZoom, controller.signal, () => {
      if (active) status.textContent = t("Local tile unavailable", "Paikallista karttapalaa ei voitu ladata");
    }).addTo(map) : null;
    const clusters = L.markerClusterGroup({showCoverageOnHover: false});
    const icon = L.divIcon({className: "map-pin", iconSize: [18,18]});
    clusters.addLayers(points.map(p => L.marker([p.lat, p.lon], {icon, title: p.name})
      .bindPopup(() => mapCard(p))));
    map.addLayer(clusters);
    observer = new ResizeObserver(() => { if (active) map.invalidateSize(); });
    observer.observe(canvas);
    function button(label, action) {
      const item = document.createElement("button");
      item.className = "registry-button";
      item.type = "button";
      item.textContent = label;
      item.onclick = action;
      tools.append(item);
      return item;
    }
    button(t("Main area", "Pääalue"), () => focus(mapFocus(points)));
    button(t("Show all", "Näytä kaikki"), () => focus(points));
    button(t("Addresses", "Osoitteet"), () => switchView("registry", "addresses"));
    if (provider === "osm") {
      let tiles;
      const label = t("External · OpenStreetMap", "Ulkoinen · OpenStreetMap");
      const toggle = button(label, async () => {
        if (tiles) {
          map.removeLayer(tiles);
          tiles = null;
          coast?.addTo(map);
          streets?.addTo(map);
          status.textContent = localStatus;
          toggle.textContent = label;
          return;
        }
        if (!confirm(t("OpenStreetMap will see your IP, site origin and viewed area. Load street tiles?",
          "OpenStreetMap näkee IP-osoitteesi, sivuston alkuperän ja katsotun alueen. Ladataanko katukartta?"))) return;
        toggle.disabled = true;
        if (!await check()) return;
        if (coast) map.removeLayer(coast);
        if (streets) map.removeLayer(streets);
        status.textContent = t("External · OpenStreetMap", "Ulkoinen · OpenStreetMap");
        tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
          noWrap: true, maxZoom: 19, referrerPolicy: "strict-origin", crossOrigin: "anonymous",
        }).addTo(map);
        toggle.textContent = t("Return to local map", "Palaa paikalliseen karttaan");
        toggle.disabled = false;
      });
    }
  } catch { close(failed); }
}

// Only the address components below go to the authenticated same-origin API.
// Results stay in the editor until the user explicitly saves the record.
function bindAddressLookup(form, selectedCountry) {
  const t = settingsText;
  const button = form.querySelector("[data-coordinates]");
  const message = form.querySelector("[data-coordinate-status]");
  const choices = form.querySelector("[data-coordinate-options]");
  const fields = form.elements;
  const keys = ["address1", "postcode", "city", "country", "lat", "lon"];
  const snapshot = () => JSON.stringify(keys.map(key => fields[key].value));
  let request;
  function reset() {
    request?.abort();
    request = null;
    message.textContent = "";
    choices.replaceChildren();
    button.disabled = false;
  }
  form.addEventListener("input", event => {
    if (keys.includes(event.target.name)) reset();
  });
  button.onclick = async () => {
    reset();
    const country = selectedCountry()?.code || fields.country.value.trim();
    const address1 = fields.address1.value.trim();
    if (!address1 || !/[0-9]/.test(address1)) {
      message.textContent = t("Enter a street and house number.", "Anna kadunnimi ja talonumero.");
      return;
    }
    const original = snapshot();
    const controller = new AbortController();
    request = controller;
    const current = () => request === controller && original === snapshot() && form.isConnected && !form.hidden;
    const data = {country, address1, postcode: fields.postcode.value.trim(), city: fields.city.value.trim()};
    button.disabled = true;
    message.textContent = t("Searching locally…", "Haetaan paikallisesti…");
    try {
      const result = await api("/api/map/geocode", {
        method: "POST", mode: "same-origin", redirect: "error", cache: "no-store",
        signal: controller.signal, body: JSON.stringify(data),
      });
      if (!current()) return;
      if (!result.total) {
        message.textContent = t("No local match. Check the street and house number without apartment details.",
          "Ei paikallista osumaa. Tarkista kadunnimi ja talonumero ilman huoneistotietoja.");
        return;
      }
      const source = row => row.source === "building"
        ? t("Building centre (estimate)", "Rakennuksen keskipiste (arvio)") : t("Address point", "Osoitepiste");
      function use(row) {
        if (!current()) return;
        fields.lat.value = String(row.lat);
        fields.lon.value = String(row.lon);
        choices.replaceChildren();
        message.textContent = source(row) + " · " + t("Check coordinates before saving.", "Tarkista koordinaatit ennen tallennusta.");
      }
      if (result.total === 1 && result.matches[0].verified && !fields.lat.value && !fields.lon.value) {
        use(result.matches[0]);
        return;
      }
      message.textContent = result.total > result.matches.length
        ? t("Too many results. Refine the postcode or city.", "Liikaa osumia. Tarkenna postinumeroa tai kaupunkia.")
        : t("Check the location and choose coordinates.", "Tarkista sijainti ja valitse koordinaatit.");
      for (const row of result.matches) {
        const option = document.createElement("button");
        option.className = "registry-button";
        option.type = "button";
        option.textContent = [[row.street, row.house, row.postcode, row.city].filter(Boolean).join(" "),
          row.lat + ", " + row.lon, source(row),
          row.verified ? "" : t("Locality unconfirmed", "Paikkakuntaa ei vahvistettu")].filter(Boolean).join(" · ");
        option.onclick = () => use(row);
        choices.append(option);
      }
    } catch (error) {
      if (!current()) return;
      message.textContent = error.status === 403
        ? t("Check Settings → System → Map and local address lookup.", "Tarkista Asetukset → Järjestelmä → Kartta ja paikallinen osoitehaku.")
        : error.status === 422 ? t("Check the Finnish address and five-digit postcode.", "Tarkista suomalainen osoite ja viisinumeroinen postinumero.")
        : t("Local lookup unavailable.", "Paikallinen osoitehaku ei ole käytettävissä.");
    } finally {
      if (request === controller) button.disabled = false;
    }
  };
  return reset;
}

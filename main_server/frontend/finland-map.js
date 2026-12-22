// Geofabrik Shortbread 1.0, drawn in the browser with local fonts.
// Protomaps accepts a getZxy source. Never pass the bearer token in a URL.
function finlandLayer(maxDataZoom, lifetime, reportError) {
  const p = protomapsL;
  const source = {
    async getZxy(z, x, y, signal) {
      if (lifetime.aborted) return;
      signal.throwIfAborted();
      const request = new AbortController();
      const cancel = () => request.abort();
      lifetime.addEventListener("abort", cancel, {once: true});
      signal.addEventListener("abort", cancel, {once: true});
      try {
        const response = await fetch("/api/map/tile", {
          method: "POST", mode: "same-origin", redirect: "error", cache: "no-store",
          headers: {"Content-Type": "application/json", Authorization: "Bearer " + state.accessToken},
          body: JSON.stringify({z, x, y}), signal: request.signal,
        });
        if (response.status === 204) return;
        if (!response.ok) throw new Error("Tile unavailable");
        return {data: await response.arrayBuffer()};
      } catch (error) {
        // Reject cancelled requests so the renderer does not cache a blank tile.
        if (error.name !== "AbortError") reportError();
        throw error;
      } finally {
        lifetime.removeEventListener("abort", cancel);
        signal.removeEventListener("abort", cancel);
      }
    },
  };
  const area = (dataLayer, fill, minzoom = 0, filter) => ({
    dataLayer, minzoom, filter, symbolizer: new p.PolygonSymbolizer({fill}),
  });
  const line = (dataLayer, color, width, minzoom = 0, filter) => ({
    dataLayer, minzoom, filter, symbolizer: new p.LineSymbolizer({color, width, lineCap: "round", lineJoin: "round"}),
  });
  const kind = (...names) => (z, f) => names.includes(f.props.kind);
  const road = kind("motorway", "trunk", "primary", "secondary", "tertiary", "unclassified", "residential", "living_street", "service");
  const main = kind("motorway", "trunk", "primary");
  const rail = kind("rail", "light_rail", "tram", "narrow_gauge");
  const width = (z, f) => Math.min(42, Math.max(1.3, 3 * 2 ** ((z - 14) / 2))) *
    (main(z, f) ? 1.7 : f.props.kind === "service" ? 0.6 : 1);
  const halo = {fill: "#273b46", stroke: "#fffefa", width: 2};
  const place = (minzoom, size, filter) => ({
    dataLayer: "place_labels", minzoom, filter,
    symbolizer: new p.CenteredTextSymbolizer({...halo, font: "bold " + size + "px sans-serif"}),
  });
  return p.leafletLayer({
    url: source, maxDataZoom, levelDiff: 1, noWrap: true, minZoom: 4, maxZoom: 19,
    bounds: [[59.3, 18.5], [70.3, 32.2]],
    attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors · Geofabrik',
    paintRules: [
      area("land", "#e7eadb"), area("land", "#c5dfbd", 0, kind("forest", "wood")),
      area("land", "#f7eed2", 0, kind("farmland", "farmyard")),
      area("sites", "#e9e5e0", 11), area("sites", "#cde8bc", 11, kind("park", "garden")),
      area("ocean", "#b3d9ee"), area("water_polygons", "#b3d9ee"),
      line("water_lines", "#8ac6e8", 1.6, 9), line("boundaries", "#ae99ad", 0.8, 5),
      area("street_polygons", "#fffef9", 13), area("buildings", "#c9bcb4", 13),
      line("streets", "#b79e84", 1.1, 13, (z,f) => !road(z,f) && !rail(z,f)),
      line("streets", "#8d8c91", 1.4, 8, rail),
      line("streets", "#c1bbb0", (z,f) => width(z,f) + 1.6, 5, road),
      line("streets", (z,f) => main(z,f) ? "#ffbc68" : f.props.kind === "secondary" ? "#ffdf89" : "#ffffff", width, 5, road),
    ],
    labelRules: [
      place(5, 15, kind("city")), place(8, 13, kind("town")),
      place(11, 12, kind("village", "suburb", "hamlet", "neighbourhood")),
      {dataLayer: "street_labels", minzoom: 11,
        symbolizer: new p.LineLabelSymbolizer({...halo, font: "12px sans-serif", offset: 2})},
      {dataLayer: "addresses", minzoom: 17,
        symbolizer: new p.CenteredTextSymbolizer({...halo, font: "11px sans-serif", labelProps: ["housenumber", "number"]})},
    ],
  });
}

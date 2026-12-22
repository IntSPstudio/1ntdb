// One local worker per capture. The dialog terminates it after recognition.
const root = "/static/vendor/ocr/";
importScripts(root + "tesseract-core-lstm.js");

async function loadAsset(name) {
  const response = await fetch(root + name, { mode: "same-origin" });
  if (!response.ok) throw new Error("Missing OCR resource");
  return new Uint8Array(await response.arrayBuffer());
}

// Tesseract reads binary PGM directly. Keep the original preview untouched.
function textImage({ width, height, data }) {
  const header = new TextEncoder().encode(`P5\n${width} ${height}\n255\n`);
  const file = new Uint8Array(header.length + width * height);
  file.set(header);
  const gray = file.subarray(header.length);
  let dark = 0;
  for (let i = 0; i < gray.length; i++) {
    const j = i * 4;
    gray[i] = (data[j] + 2 * data[j + 1] + data[j + 2]) / 4;
    if (gray[i] < 128) dark++;
  }
  if (dark > gray.length * 0.6) enhanceLightText(gray, width, height);
  return file;
}

// Estimate the background around each letter so glare doesn't set the
// threshold for the entire package. Sliding sums keep memory bounded.
function enhanceLightText(gray, width, height) {
  const radius = Math.max(4, Math.round(Math.max(width, height) / 100));
  const input = gray.slice();
  const columns = new Int32Array(width);
  function accumulate(row, sign) {
    if (row < 0 || row >= height) return;
    for (let x = 0; x < width; x++) columns[x] += sign * input[row * width + x];
  }
  for (let y = 0; y < radius; y++) accumulate(y, 1);
  for (let y = 0; y < height; y++) {
    accumulate(y + radius, 1);
    accumulate(y - radius - 1, -1);
    const rows = Math.min(height, y + radius + 1) - Math.max(0, y - radius);
    let sum = 0;
    for (let x = 0; x < Math.min(radius, width); x++) sum += columns[x];
    for (let x = 0; x < width; x++) {
      if (x + radius < width) sum += columns[x + radius];
      if (x > radius) sum -= columns[x - radius - 1];
      const count = Math.min(width, x + radius + 1) - Math.max(0, x - radius);
      const i = y * width + x;
      const contrast = input[i] - sum / (rows * count);
      gray[i] = Math.max(0, Math.min(255, 255 - 4 * (contrast - 12)));
    }
  }
}

function readableLine(line) {
  const tokens = line.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  const letters = tokens.join("");
  if (letters.length < 2 || letters.length < line.replace(/\s/g, "").length * 0.65) return false;
  if (letters.length === 2 && /^\W+\s/u.test(line)) return false;
  if (tokens.length > 1 && tokens.every(token => token.length === 1) && !/\d/.test(line)) return false;
  if (tokens.length >= 4 && !/\d/.test(line)) {
    const short = tokens.filter(token => token.length <= 2);
    if (short.length >= tokens.length * 0.65 && new Set(short).size <= short.length / 2) return false;
    if (new Set(letters).size <= 3) return false;
  }
  return true;
}

function candidates(text, mode) {
  let lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (mode === "text") {
    lines = lines.filter(readableLine).map(line => line.replace(/[®™]$/u, "").trim());
  }
  const hits = [];
  function add(value, format) {
    if (!value || value.length > 160 || hits.some(hit => hit.value === value && hit.format === format)) return;
    hits.push({ value, format });
  }
  for (const line of lines) {
    const upper = line.toUpperCase().replace(/[‐‑–—]/g, "-");
    if (mode === "vin" || mode === "text") {
      const compact = upper.replace(/^(?:VIN|VALMISTENUMERO)\s*[:#-]?\s*/, "").replace(/[\s-]/g, "");
      if (/^[A-HJ-NPR-Z0-9]{17}$/.test(compact)) add(compact, "vin");
      for (const match of upper.matchAll(/\b[A-HJ-NPR-Z0-9]{17}\b/g)) add(match[0], "vin");
    }
    if (mode === "serial") {
      const serial = line.match(/(?:^|\s)(?:S\s*\/\s*N|SN|SERIAL(?:\s*(?:NUMBER|NO\.?|NR\.?))?|SARJANUMERO|SARJANRO)(?:\s*[:#=]\s*|\s+)(.+)$/i);
      if (serial) add(serial[1].trim(), "serial");
    }
    if (mode === "plate" || mode === "text") {
      const plate = upper.match(/^(?:FIN\s+)?([A-ZÅÄÖ]{1,3})\s*-?\s*(\d{1,3})$/);
      if (plate) add(plate[1] + "-" + plate[2], "plate");
    }
  }
  // Keep the original reading available for correction, including foreign plates.
  for (const line of lines) {
    if (hits.some(hit => hit.value === line)) continue;
    if (line.length <= 160) add(line, mode);
    else if (mode === "text") {
      for (const chunk of line.match(/.{1,160}/gu)) add(chunk.trim(), mode);
    }
    if (hits.length >= 40) break;
  }
  return hits.slice(0, 40);
}

self.onmessage = async ({ data: { image, pixels, mode } }) => {
  try {
    const langs = mode === "text" ? ["fin", "eng"] : ["eng"];
    const [wasmBinary, ...models] = await Promise.all([
      loadAsset("tesseract-core-lstm.wasm"), ...langs.map(lang => loadAsset(lang + ".traineddata")),
    ]);
    const core = await TesseractCore({ wasmBinary, TesseractProgress() {}, printErr() {} });
    langs.forEach((lang, i) => core.FS.writeFile(lang + ".traineddata", models[i]));
    const api = new core.TessBaseAPI();
    if (api.Init(null, langs.join("+"), 1, null)) throw new Error("OCR initialization failed");
    const file = pixels ? textImage(pixels) : new Uint8Array(await image.arrayBuffer());
    core.FS.writeFile("/input", file);
    if (api.SetImageFile(1, 0)) throw new Error("Invalid image");
    // Uniform text block for labels, a single line for tightly framed plates and VINs.
    api.SetPageSegMode(mode === "plate" || mode === "vin" ? 7 : 6);
    let text = api.GetUTF8Text();
    if (mode === "text" && text.trim()) {
      const lineLevel = 2; // Tesseract RIL_TEXTLINE
      const iterator = api.GetIterator();
      if (iterator) {
        const lines = [];
        do {
          const line = iterator.GetUTF8Text(lineLevel)?.trim();
          if (line && (line.length > 6 || iterator.Confidence(lineLevel) >= 20)) lines.push(line);
        } while (iterator.Next(lineLevel));
        text = lines.join("\n");
      }
    }
    self.postMessage({ codes: candidates(text, mode) });
  } catch {
    self.postMessage({ error: true });
  }
};

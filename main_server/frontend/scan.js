function bindCameraLight(video, button, status) {
  const track = video.srcObject?.getVideoTracks?.()[0];
  button.hidden = true;
  button.onclick = null;
  if (!track?.applyConstraints) return;
  try {
    const torch = track.getCapabilities?.().torch;
    if (torch !== true && !(Array.isArray(torch) && torch.includes(true))) return;
  } catch { return; }
  const t = settingsText;
  let enabled = !!track.getSettings?.().torch;
  function paint() {
    button.setAttribute("aria-pressed", String(enabled));
    button.textContent = enabled ? t("Light on", "Valo päällä") : t("Light off", "Valo pois");
  }
  paint();
  button.hidden = false;
  button.disabled = false;
  button.onclick = async () => {
    button.disabled = true;
    const current = () => video.srcObject?.getVideoTracks()[0] === track;
    try {
      await track.applyConstraints({ advanced: [{ torch: !enabled }] });
      if (!current()) return;
      const actual = track.getSettings?.().torch;
      if (actual === enabled) throw new Error("Torch unchanged");
      enabled = !enabled;
      paint();
    } catch {
      if (current()) status.textContent = t("Could not switch the camera light.", "Kameran valon vaihtaminen ei onnistunut.");
    } finally {
      if (current()) button.disabled = false;
    }
  };
}

function stopCamera(video, light) {
  light.hidden = true;
  light.onclick = null;
  video.srcObject?.getTracks().forEach(track => track.stop());
  video.srcObject = null;
  video.hidden = true;
}

function scanRegion(canvas, start, end) {
  const rect = canvas.getBoundingClientRect();
  const pixel = (v, offset, size, total) => Math.round(Math.max(0, Math.min(1, (v - offset) / size)) * total);
  const x = point => pixel(point.clientX, rect.left, rect.width, canvas.width);
  const y = point => pixel(point.clientY, rect.top, rect.height, canvas.height);
  return {
    x: Math.min(x(start), x(end)), y: Math.min(y(start), y(end)),
    width: Math.abs(x(end) - x(start)), height: Math.abs(y(end) - y(start)),
  };
}

function openScanner(scope, onResult) {
  if (document.querySelector("dialog.scan-dialog[open]")) return;
  const product = scope === "prvex";
  const t = settingsText;
  const limit = product ? 50 : 160;
  const modes = {
    code: t("QR and barcodes", "QR- ja viivakoodit"),
    text: t("Text (OCR)", "Teksti (OCR)"),
    plate: t("Registration plate", "Rekisterikilpi"),
    vin: "VIN",
  };
  const dialog = document.createElement("dialog");
  dialog.className = "scan-dialog";
  dialog.setAttribute("aria-labelledby", "scan-title");
  dialog.innerHTML = `
    <header><h2 id="scan-title">${product ? t("Scan product", "Skannaa tuote") : t("Portal Scan", "Portalin skannaus")}</h2>
      <button type="button" data-close aria-label="${t("Close", "Sulje")}">×</button></header>
    ${product ? "" : `<label class="scan-mode">${t("Scan type", "Tunnistustapa")}
      <select>${Object.entries(modes).map(([key, title]) => `<option value="${key}">${title}</option>`).join("")}</select>
    </label>`}
    <video autoplay muted playsinline hidden></video>
    <button type="button" data-light hidden></button>
    ${product ? "" : `<div data-preview hidden><div class="scan-frame"><span hidden></span></div>
      <div class="scan-sources">
        <button type="button" data-crop>${t("Crop", "Rajaa")}</button>
        <button type="button" data-read-region hidden>${t("Read selection", "Lue rajaus")}</button>
        <button type="button" data-whole hidden>${t("Full image", "Koko kuva")}</button>
      </div></div>`}
    ${product ? "" : `<button type="button" data-capture hidden>${t("Read text", "Lue teksti")}</button>`}
    <p role="status"></p>
    <div data-choices></div>
    <div class="scan-sources">
      <button type="button" data-camera>${t("Camera", "Kamera")}</button>
      <button type="button" data-gallery>${t("Choose image", "Valitse kuva")}</button>
      <input type="file" accept="image/*" hidden>
    </div>
    <form>
      <label for="scan-value">${t("Code or manual entry", "Koodi tai käsinsyöttö")}</label>
      <input id="scan-value" type="text" autocomplete="off" spellcheck="false" required>
      <button type="submit">${product ? t("Find product", "Hae tuote") : t("Search", "Hae")}</button>
    </form>`;
  document.body.append(dialog);
  const find = selector => dialog.querySelector(selector);
  const selector = product ? null : find("select");
  const capture = product ? null : find("[data-capture]");
  const mode = () => selector?.value || "code";
  const video = find("video");
  const light = find("[data-light]");
  const preview = selector && find("[data-preview]");
  const file = find("[type=file]");
  const input = find("#scan-value");
  const status = find("[role=status]");
  const choices = find("[data-choices]");
  const canvas = document.createElement("canvas");
  if (selector) {
    canvas.setAttribute("aria-label", t("Captured image", "Tunnistettava kuva"));
    find(".scan-frame").prepend(canvas);
  }
  const context = canvas.getContext("2d", { willReadFrequently: true });
  let generation = 0, worker, timer, detected;

  function stop() {
    generation++;
    clearTimeout(timer);
    worker?.terminate();
    worker = null;
    stopCamera(video, light);
    if (capture) capture.hidden = true;
  }

  function reset() {
    stop();
    choices.replaceChildren();
    if (preview) {
      preview.hidden = true;
      cropControls(false, null);
    }
    input.value = "";
    detected = null;
    const id = generation;
    return () => dialog.open && generation === id;
  }

  function fail(message) {
    stop();
    status.textContent = message;
  }

  function valid(value) {
    if (!value || value.length > limit || /[\x00-\x1f\x7f]/.test(value)) {
      status.textContent = t(`Use 1–${limit} characters on one line.`, `Käytä 1–${limit} merkkiä yhdellä rivillä.`);
      return false;
    }
    return true;
  }

  function submit(value, format) {
    if (!valid(value)) return;
    stop();
    dialog.close();
    onResult(value, format);
  }

  function select(code) {
    stop();
    choices.replaceChildren();
    // Never navigate to scanned URLs. Review arbitrary text locally before sending it.
    if (mode() === "code" && /^(?:\d{1,4}-\d{1,12}|\d{8,14})$/.test(code.value)) {
      submit(code.value, code.format);
      return;
    }
    if (!valid(code.value)) return;
    detected = code;
    input.value = code.value;
    status.textContent = (code.label || modes[code.format]) + " · " + t("Check the value before searching.", "Tarkista arvo ennen hakua.");
  }

  function showChoices(codes) {
    if (codes.length === 1) return select(codes[0]);
    stop();
    status.textContent = t("Choose a result", "Valitse tulos");
    for (const code of codes) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = (code.label || modes[code.format]) + " · " + code.value;
      button.onclick = () => select(code);
      choices.append(button);
    }
  }

  function cropControls(editing, region) {
    const mark = find(".scan-frame span");
    mark.hidden = !region;
    if (region) {
      const percent = (n, size) => (100 * n / size) + "%";
      Object.assign(mark.style, {
        left: percent(region.x, canvas.width), top: percent(region.y, canvas.height),
        width: percent(region.width, canvas.width), height: percent(region.height, canvas.height),
      });
    }
    preview.classList.toggle("editing", editing);
    find("[data-crop]").hidden = editing;
    find("[data-whole]").hidden = !editing && !region;
    find("[data-read-region]").hidden = !editing;
    find("[data-read-region]").disabled = !region || region.width < 8 || region.height < 8;
  }

  if (preview) {
    let start, region;
    find("[data-crop]").onclick = () => {
      stop();
      input.value = "";
      detected = null;
      choices.replaceChildren();
      start = region = null;
      cropControls(true, null);
      status.textContent = t("Drag over the text, then read the selection.", "Vedä kehys tekstin ympärille ja paina Lue rajaus.");
    };
    canvas.onpointerdown = event => {
      if (!preview.classList.contains("editing") || !event.isPrimary || event.button !== 0) return;
      start = event;
      canvas.setPointerCapture(event.pointerId);
    };
    canvas.onpointermove = event => {
      if (start?.pointerId !== event.pointerId) return;
      region = scanRegion(canvas, start, event);
      cropControls(true, region);
    };
    canvas.onpointerup = event => {
      canvas.onpointermove(event);
      if (start?.pointerId === event.pointerId) start = null;
    };
    canvas.onpointercancel = () => { start = null; };
    find("[data-read-region]").onclick = () => recognize(region);
    find("[data-whole]").onclick = () => recognize();
  }

  function recognize(region = null) {
    stop();
    choices.replaceChildren();
    input.value = "";
    detected = null;
    preview.hidden = false;
    find(".scan-frame").style.maxWidth = "min(100%, " + canvas.width + "px)";
    find(".scan-frame").style.setProperty("--scan-ratio", canvas.width / canvas.height);
    cropControls(false, region);
    const id = generation;
    const current = () => dialog.open && generation === id;
    const error = () => {
      if (current()) fail(t("Text recognition failed. Try manual entry.", "Tekstintunnistus epäonnistui. Kokeile käsinsyöttöä."));
    };
    status.textContent = t("Reading text on this device…", "Tunnistetaan tekstiä tällä laitteella…");
    function start(image, pixels) {
      if (!current()) return;
      if (!image && !pixels) return error();
      try {
        worker = new Worker("/static/ocr-worker.js");
        worker.onerror = error;
        worker.onmessage = ({ data }) => {
          if (!current()) return;
          if (data.error) return error();
          if (!data.codes.length) return fail(t("No text found. Move closer and try again.", "Tekstiä ei löytynyt. Kokeile lähempää."));
          showChoices(data.codes);
        };
        worker.postMessage({ image, pixels, mode: mode() }, pixels ? [pixels.data.buffer] : []);
      } catch { error(); }
    }
    const { x, y, width, height } = region || { x: 0, y: 0, width: canvas.width, height: canvas.height };
    if (mode() === "text") start(null, context.getImageData(x, y, width, height));
    else if (region) {
      const crop = document.createElement("canvas");
      crop.width = width;
      crop.height = height;
      crop.getContext("2d").drawImage(canvas, x, y, width, height, 0, 0, width, height);
      crop.toBlob(image => start(image), "image/png");
    } else canvas.toBlob(image => start(image), "image/png");
  }

  function decode(source, width, height, photo, current) {
    if (!current()) return;
    const error = () => {
      if (current()) fail(t("Cannot read the image. Try manual entry.", "Kuvan luku epäonnistui. Kokeile käsinsyöttöä."));
    };
    try {
      const scale = Math.min(1, (photo ? 2400 : 1280) / Math.max(width, height));
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      if (mode() !== "code") {
        context.fillStyle = "white";
        context.fillRect(0, 0, canvas.width, canvas.height);
      }
      context.drawImage(source, 0, 0, canvas.width, canvas.height);
      if (mode() !== "code") return recognize();
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
      worker ??= new Worker("/static/scan-worker.js");
      worker.onerror = error;
      worker.onmessage = ({ data }) => {
        if (!current()) return;
        if (data.error) return error();
        if (!data.codes.length) {
          if (photo) fail(t("No code found. Try another image.", "Koodia ei löytynyt. Kokeile toista kuvaa."));
          else timer = setTimeout(() => decode(video, width, height, false, current), 160);
          return;
        }
        showChoices(data.codes);
      };
      worker.postMessage({ pixels, product, photo }, [pixels.data.buffer]);
    } catch { error(); }
  }

  async function camera() {
    const current = reset();
    if (!navigator.mediaDevices?.getUserMedia) {
      fail(t("Camera unavailable. Use HTTPS or localhost, or choose an image.", "Kamera ei ole käytettävissä. Käytä HTTPS- tai localhost-yhteyttä tai valitse kuva."));
      return;
    }
    status.textContent = t("Starting camera…", "Kamera käynnistyy…");
    try {
      const constraints = { facingMode: { ideal: "environment" } };
      if (mode() !== "code") constraints.width = { ideal: 1920 };
      const stream = await navigator.mediaDevices.getUserMedia({ video: constraints });
      if (!current()) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      video.srcObject = stream;
      video.hidden = false;
      await video.play();
      if (!current()) return;
      bindCameraLight(video, light, status);
      if (mode() !== "code") {
        status.textContent = t("Fill the frame with the text, then tap Read text.", "Rajaa teksti kuvaan ja paina Lue teksti.");
        capture.hidden = false;
        capture.onclick = () => decode(video, video.videoWidth, video.videoHeight, true, current);
        return;
      }
      status.textContent = t("Point the camera at a code.", "Kohdista kamera koodiin.");
      decode(video, video.videoWidth, video.videoHeight, false, current);
    } catch {
      if (current()) fail(t("Check camera permission or choose an image.", "Tarkista kameran käyttöoikeus tai valitse kuva."));
    }
  }

  if (selector) selector.onchange = () => {
    if (video.srcObject) return camera();
    reset();
    status.textContent = t("Start the camera or choose an image.", "Käynnistä kamera tai valitse kuva.");
  };
  find("[data-camera]").onclick = camera;
  find("[data-gallery]").onclick = () => {
    stop();
    status.textContent = t("Choose an image or restart the camera.", "Valitse kuva tai käynnistä kamera uudelleen.");
    file.value = "";
    file.click();
  };
  file.onchange = async () => {
    const image = file.files[0];
    if (!image) return;
    const current = reset();
    if (image.size > 20 * 1024 * 1024 || !/^image\/(jpeg|png|webp|bmp|gif|avif|heic|heif)$/.test(image.type)) {
      fail(t("Choose a photo up to 20 MB.", "Valitse enintään 20 Mt:n valokuva."));
      return;
    }
    status.textContent = t("Reading image…", "Luetaan kuvaa…");
    try {
      const bitmap = await createImageBitmap(image);
      try { decode(bitmap, bitmap.width, bitmap.height, true, current); }
      finally { bitmap.close(); }
    } catch {
      if (current()) fail(t("Cannot open image. Try JPEG or PNG.", "Kuva ei aukea. Kokeile JPEG- tai PNG-kuvaa."));
    }
  };
  input.oninput = () => {
    stop();
    choices.replaceChildren();
    if (mode() === "code") detected = null;
    status.textContent = "";
  };
  find("form").onsubmit = event => {
    event.preventDefault();
    const format = detected?.format || (mode() === "code" ? undefined : mode());
    const value = input.value.trim();
    if (format === "vin" && !/^[A-HJ-NPR-Z0-9]{17}$/i.test(value.replace(/[\s-]/g, ""))) {
      status.textContent = t("Check the 17 VIN characters (no I, O or Q).", "Tarkista VINin 17 merkkiä (ei I-, O- tai Q-kirjaimia).");
      return;
    }
    submit(value, format);
  };
  find("[data-close]").onclick = () => dialog.close();
  dialog.onclose = () => { stop(); dialog.remove(); };
  dialog.showModal();
  if (!matchMedia("(pointer: coarse)").matches) input.focus();
  camera();
}

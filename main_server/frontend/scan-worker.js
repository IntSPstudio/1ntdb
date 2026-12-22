// Decode off the UI thread. Only local assets and pixels are used here.
importScripts("/static/vendor/zxing/index.js");
ZXingWASM.prepareZXingModule({
  overrides: { locateFile: () => "/static/vendor/zxing/zxing_reader.wasm" },
});

const productFormats = ["QRCode", "EAN13", "EAN8", "UPCA", "UPCE", "Code128", "DataMatrix", "Code39", "ITF", "DataBar"];
const formatNames = {
  QRCode: "qr_code", EAN13: "ean_13", EAN8: "ean_8", UPCA: "upc_a", UPCE: "upc_e",
  Code128: "code_128", DataMatrix: "data_matrix", Code39: "code_39", ITF: "itf", DataBar: "databar",
};

function decodedCode(result) {
  let { text, format } = result;
  // ZXing expands UPC-E and represents UPC-A as zero-prefixed EAN-13.
  if (format === "UPCE" && result.extra) {
    text = JSON.parse(result.extra).UPCE || text;
  } else if (format === "EAN13" && /^0\d{12}$/.test(text)) {
    text = text.slice(1);
    format = "UPCA";
  }
  return { value: text.trim(), format: formatNames[format] || format, label: format };
}

self.onmessage = async ({ data: { pixels, product, photo } }) => {
  try {
    const results = await ZXingWASM.readBarcodes(pixels, {
      formats: product ? productFormats : [],
      textMode: "Plain", tryHarder: photo, maxNumberOfSymbols: 8,
    });
    self.postMessage({ codes: results.filter(r => r.isValid && r.text.trim()).map(decodedCode) });
  } catch {
    self.postMessage({ error: true });
  }
};

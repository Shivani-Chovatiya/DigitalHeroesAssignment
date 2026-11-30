const path = require("path");
const mongoose = require("mongoose");
const { createCanvas, loadImage } = require("@napi-rs/canvas");
const UploadAsset = require("../models/UploadAsset");
const storage = require("./storage");
const { renderDesign } = require("./renderer"); // also registers the fonts used by SVG text

const MIN_DPI = 72; // below this a raster image is rejected
const MAX_PNG_PIXELS = 30_000_000;
const MAX_PNG_SIDE = 10_000;
const MAX_VECTOR_PIXELS = 16_000_000;
const MAX_VECTOR_SIDE = 6_000;
const SVG_MAX_BYTES = 5 * 1024 * 1024;
const PDFJS_DIR = path.join(__dirname, "..", "node_modules", "pdfjs-dist");
const ORIGINAL_MIME = {
  pdf: "application/pdf",
  ai: "application/illustrator",
  svg: "image/svg+xml",
  png: "image/png",
};

const bad = (msg) => Object.assign(new Error(msg), { status: 400 });

/* ---------- 1. Identify the file by its CONTENT ---------- */
const EXT = { ".pdf": "pdf", ".ai": "ai", ".svg": "svg", ".png": "png" };

function detectFormat(filename, buf) {
  const format = EXT[path.extname(String(filename).toLowerCase())];
  if (!format) throw bad("Upload a PDF, SVG, AI or PNG file");

  if (format === "png") {
    if (
      !(
        buf.length > 24 &&
        buf[0] === 0x89 &&
        buf.toString("latin1", 1, 4) === "PNG"
      )
    )
      throw bad("This file is not a real PNG image");
  } else if (format === "svg") {
    if (!/<svg[\s>]/i.test(buf.toString("utf8", 0, 16384)))
      throw bad("This file is not a valid SVG");
  } else if (!buf.subarray(0, 1024).includes("%PDF-")) {
    throw bad(
      format === "ai"
        ? "This .ai file was saved without PDF compatibility. In Illustrator, tick “Create PDF Compatible File” when saving, or export a PDF."
        : "This file is not a real PDF",
    );
  }
  return format;
}

/* ---------- 2. SVG safety: refuse anything active or external ---------- */
const IMG_DATA = "data:image\\/(?:png|jpe?g|gif|webp);base64,";
const SVG_BLOCKED = [
  [/<!ENTITY/i, "entity declarations"],
  [/<\s*script/i, "scripts"],
  [
    /<\s*(?:foreignObject|iframe|embed|object|audio|video)\b/i,
    "embedded content",
  ],
  [/<[^>]*\son[a-z]+\s*=\s*["']/i, "event handlers"],
  [/javascript:/i, "scripts"],
  [/@import/i, "external stylesheets"],
  [
    new RegExp(`href\\s*=\\s*["'](?!\\s*(?:#|${IMG_DATA}))`, "i"),
    "external links",
  ],
  [
    new RegExp(`url\\(\\s*(?!["']?\\s*(?:#|${IMG_DATA}))`, "i"),
    "external references",
  ],
];

function assertSafeSvg(text) {
  for (const [re, what] of SVG_BLOCKED)
    if (re.test(text))
      throw bad(
        `This SVG contains ${what}, which is not allowed. Export a plain SVG without them.`,
      );
}

/* ---------- 3. Sizes and placement ---------- */
// Smallest raster that still COVERS the print box at the product's DPI (so Fit and Fill are both crisp)
function coverSize(aspect, box, dpi) {
  const bw = Math.round((box.w / 25.4) * dpi);
  const bh = Math.round((box.h / 25.4) * dpi);
  let W, H;
  if (aspect >= bw / bh) {
    H = bh;
    W = bh * aspect;
  } else {
    W = bw;
    H = bw / aspect;
  }
  const k = Math.min(
    1,
    Math.sqrt(MAX_VECTOR_PIXELS / (W * H)),
    MAX_VECTOR_SIDE / Math.max(W, H),
  );
  return {
    W: Math.max(1, Math.round(W * k)),
    H: Math.max(1, Math.round(H * k)),
  };
}

// Where the image sits in the design (units of 0.1 mm, matching pxPerMm = 10)
function placement({ aw, ah, box, fit, K = 10 }) {
  const smm =
    fit === "fill"
      ? Math.max(box.w / aw, box.h / ah)
      : Math.min(box.w / aw, box.h / ah); // mm per art pixel
  const dispW = aw * smm;
  const dispH = ah * smm;
  return {
    scale: smm * K,
    left: ((box.w - dispW) / 2) * K,
    top: ((box.h - dispH) / 2) * K,
    dpi: 25.4 / smm,
  };
}

/* ---------- 4. Normalise each format to a PNG ---------- */
async function normalizePng(buf) {
  const w = buf.readUInt32BE(16); // IHDR, read BEFORE decoding so a huge image can't exhaust memory
  const h = buf.readUInt32BE(20);
  if (!w || !h) throw bad("This PNG is corrupt");
  if (w > MAX_PNG_SIDE || h > MAX_PNG_SIDE || w * h > MAX_PNG_PIXELS)
    throw bad(
      `This image is too large (${w}×${h} px). The maximum is 30 megapixels.`,
    );
  let img;
  try {
    img = await loadImage(buf);
  } catch {
    throw bad("Could not read this PNG. Re-export it and try again.");
  }
  return {
    png: buf,
    widthPx: img.width,
    heightPx: img.height,
    kind: "raster",
    pages: 1,
    warnings: [],
  };
}

const UNITS = {
  px: 1,
  pt: 4 / 3,
  pc: 16,
  mm: 96 / 25.4,
  cm: 96 / 2.54,
  in: 96,
};
const cssPx = (v) => {
  const m = /^\s*(\d*\.?\d+(?:e[+-]?\d+)?)\s*(px|pt|pc|mm|cm|in)?\s*$/i.exec(
    String(v ?? ""),
  );
  return m ? Number(m[1]) * UNITS[(m[2] || "px").toLowerCase()] : null;
};

async function normalizeSvg(buf, { box, dpi }) {
  if (buf.length > SVG_MAX_BYTES) throw bad("SVG files must be under 5 MB");
  const text = buf.toString("utf8").replace(/^\uFEFF/, "");
  assertSafeSvg(text);

  const root = /<svg\b([^>]*)>/i.exec(text);
  if (!root) throw bad("This file is not a valid SVG");
  const attrs = [
    ...root[1].matchAll(/([^\s=\/]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g),
  ].map((m) => [m[1], m[2] ?? m[3]]);
  const get = (n) => attrs.find(([k]) => k.toLowerCase() === n)?.[1];

  let w,
    h,
    viewBox = get("viewbox");
  const vb = (viewBox || "")
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (vb.length === 4 && vb.every(Number.isFinite) && vb[2] > 0 && vb[3] > 0) {
    [w, h] = [vb[2], vb[3]];
  } else {
    w = cssPx(get("width"));
    h = cssPx(get("height"));
    viewBox = `0 0 ${w} ${h}`;
  }
  if (!(w > 0 && h > 0))
    throw bad("This SVG has no size. Add a viewBox, or a width and height.");

  // Rewrite the root tag so the SVG is rasterised AT print resolution (crisp, not an enlarged thumbnail)
  const { W, H } = coverSize(w / h, box, dpi);
  const kept = attrs.filter(
    ([k]) =>
      !["width", "height", "viewbox", "preserveaspectratio"].includes(
        k.toLowerCase(),
      ),
  );
  if (!kept.some(([k]) => k === "xmlns"))
    kept.push(["xmlns", "http://www.w3.org/2000/svg"]);
  const tag =
    "<svg " +
    [...kept, ["viewBox", viewBox], ["width", String(W)], ["height", String(H)]]
      .map(([k, v]) => `${k}="${String(v).replace(/"/g, "&quot;")}"`)
      .join(" ") +
    ">";
  const prepared =
    text.slice(0, root.index) + tag + text.slice(root.index + root[0].length);

  let img;
  try {
    img = await loadImage(Buffer.from(prepared));
  } catch {
    throw bad("Could not render this SVG. Check that it opens in a browser.");
  }
  const canvas = createCanvas(W, H);
  canvas.getContext("2d").drawImage(img, 0, 0, W, H);

  const warnings = [];
  if (/<text[\s>]/i.test(text))
    warnings.push(
      "This SVG contains live text. If its font is missing it will be replaced, so convert text to outlines before uploading.",
    );
  return {
    png: await canvas.encode("png"),
    widthPx: W,
    heightPx: H,
    kind: "vector",
    pages: 1,
    warnings,
  };
}

let pdfjsPromise;
async function normalizePdf(buf, { box, dpi }) {
  let task;
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    task?.destroy();
  }, 40_000);
  try {
    const pdfjs = await (pdfjsPromise ||=
      import("pdfjs-dist/legacy/build/pdf.mjs")); // ESM package, loaded from CommonJS
    task = pdfjs.getDocument({
      data: new Uint8Array(buf), // pdf.js wants a plain Uint8Array, not a Buffer
      standardFontDataUrl: path.join(PDFJS_DIR, "standard_fonts") + path.sep,
      cMapUrl: path.join(PDFJS_DIR, "cmaps") + path.sep,
      cMapPacked: true,
      isEvalSupported: false,
      useSystemFonts: false,
      verbosity: 0,
    });
    const doc = await task.promise;
    const page = await doc.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const { W } = coverSize(base.width / base.height, box, dpi);
    const viewport = page.getViewport({ scale: W / base.width });
    const width = Math.max(1, Math.round(viewport.width));
    const height = Math.max(1, Math.round(viewport.height));

    const made = doc.canvasFactory
      ? doc.canvasFactory.create(width, height)
      : (() => {
          const c = createCanvas(width, height);
          return { canvas: c, context: c.getContext("2d") };
        })();
    await page.render({ canvasContext: made.context, viewport }).promise;
    const png =
      typeof made.canvas.encode === "function"
        ? await made.canvas.encode("png")
        : made.canvas.toBuffer("image/png");

    const warnings = [];
    if (doc.numPages > 1)
      warnings.push(
        `This file has ${doc.numPages} pages. Only page 1 is used.`,
      );
    return {
      png: Buffer.from(png),
      widthPx: width,
      heightPx: height,
      kind: "vector",
      pages: doc.numPages,
      warnings,
    };
  } catch (err) {
    if (err.status) throw err;
    if (timedOut)
      throw bad(
        "This file took too long to process. Simplify it and try again.",
      );
    if (err?.name === "PasswordException")
      throw bad(
        "Password-protected files are not supported. Remove the password and upload again.",
      );
    console.error("PDF render failed:", err.message);
    throw bad("Could not read this file. Re-export it and try again.");
  } finally {
    clearTimeout(timer);
    task?.destroy();
  }
}

async function normalizeUpload(format, buf, opts) {
  const out =
    format === "png"
      ? await normalizePng(buf)
      : format === "svg"
        ? await normalizeSvg(buf, opts)
        : await normalizePdf(buf, opts); // pdf and ai
  if (format === "ai")
    out.warnings.push(
      "Illustrator file read through its built-in PDF content. Check the proof carefully.",
    );
  return out;
}

/* ---------- 5. What the upload page shows ---------- */
function analyse({ asset, product, width, height }) {
  const bleed = product.print.bleedMm;
  const box = { w: width + 2 * bleed, h: height + 2 * bleed };
  const aw = asset.normalized.widthPx;
  const ah = asset.normalized.heightPx;
  const aspect = aw / ah;
  const matches = [box.w / box.h, width / height].some(
    (a) => Math.abs(aspect / a - 1) < 0.03,
  );
  const dpi =
    asset.kind === "raster"
      ? {
          fit: Math.round(placement({ aw, ah, box, fit: "fit" }).dpi),
          fill: Math.round(placement({ aw, ah, box, fit: "fill" }).dpi),
        }
      : null;

  const warnings = [...(asset.warnings || [])];
  if (!matches)
    warnings.push(
      "The artwork has a different shape from the print area. “Fit” shows all of it with white margins, “Fill” crops the edges.",
    );

  return {
    assetId: String(asset._id),
    format: asset.format,
    kind: asset.kind,
    originalName: asset.originalName,
    pages: asset.pages,
    widthPx: aw,
    heightPx: ah,
    box,
    matches,
    suggestedFit: matches ? "fill" : "fit",
    dpi,
    minDpi: MIN_DPI,
    warnDpi: Math.min(product.print.dpi, 150),
    warnings,
  };
}

// Same pipeline as the print files, just small (used for the proof preview)
async function makeThumbnail(doc, images) {
  const maxMm = Math.max(doc.widthMm, doc.heightMm) + 2 * doc.bleedMm;
  const dpi = Math.max(30, Math.min(150, Math.floor(900 / (maxMm / 25.4))));
  const out = await renderDesign(doc, { dpi, images });
  const img = await loadImage(out.png);
  const canvas = createCanvas(out.widthPx, out.heightPx);
  canvas.getContext("2d").drawImage(img, 0, 0);
  return `data:image/jpeg;base64,${(await canvas.encode("jpeg", 85)).toString("base64")}`;
}

/* ---------- 6. Used by the print engine ---------- */
// Resolves "asset:<id>" images. The asset must belong to the design's owner
async function addAssetImages(images, canvasJSON, userId) {
  for (const o of canvasJSON?.objects || []) {
    const m = /^asset:([a-f0-9]{24})$/.exec(String(o.src || ""));
    if (!m || images.has(o.src)) continue;
    const asset = await UploadAsset.findOne({ _id: m[1], user: userId })
      .select("normalized")
      .lean();
    if (!asset)
      throw bad(
        "The design refers to an uploaded file that is no longer available",
      );
    images.set(
      o.src,
      await loadImage(await storage.readBuffer(asset.normalized.fileId)),
    );
  }
}

async function readOriginal(assetId, userId) {
  if (!mongoose.isValidObjectId(assetId)) return null;
  const a = await UploadAsset.findOne({ _id: assetId, user: userId }).lean();
  if (!a) return null;
  return {
    buffer: await storage.readBuffer(a.original.fileId),
    format: a.format,
    name: a.originalName,
  };
}

module.exports = {
  MIN_DPI,
  ORIGINAL_MIME,
  detectFormat,
  assertSafeSvg,
  placement,
  normalizeUpload,
  analyse,
  makeThumbnail,
  addAssetImages,
  readOriginal,
};

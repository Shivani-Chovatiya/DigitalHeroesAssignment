const path = require("path");
const { createCanvas, loadImage, GlobalFonts } = require("@napi-rs/canvas");
const { PDFDocument } = require("pdf-lib");

// Keep in sync with client/src/lib/designer.js
const SAFE_MM = 3;
const MIN_FONT_MM = 2;
const MAX_PIXELS = 36_000_000; // memory guard for very large products

const bad = (msg) => Object.assign(new Error(msg), { status: 400 });

// Same fonts as the designer
const FONT_FILES = {
  Inter: ["inter", "inter-latin-400-normal.woff"],
  "Space Grotesk": ["space-grotesk", "space-grotesk-latin-400-normal.woff"],
  "JetBrains Mono": ["jetbrains-mono", "jetbrains-mono-latin-400-normal.woff"],
  "Instrument Serif": [
    "instrument-serif",
    "instrument-serif-latin-400-normal.woff",
  ],
};
const FAMILIES = new Set(Object.keys(FONT_FILES));
for (const [family, [pkg, file]] of Object.entries(FONT_FILES)) {
  try {
    GlobalFonts.registerFromPath(
      path.join(
        __dirname,
        "..",
        "node_modules",
        "@fontsource",
        pkg,
        "files",
        file,
      ),
      family,
    );
  } catch (err) {
    console.warn(`Font not registered: ${family} (${err.message})`);
  }
}

const PLACEHOLDER = /\{\{\s*([^{}]+?)\s*\}\}/g;
const HAS_PLACEHOLDER = /\{\{\s*[^{}]+?\s*\}\}/;
const isText = (o) => String(o.type).toLowerCase().includes("text");
const isImage = (o) => String(o.type).toLowerCase() === "image";

const findPlaceholders = (canvasJSON) => {
  const names = new Set();
  for (const o of canvasJSON?.objects || []) {
    if (!isText(o)) continue;
    for (const m of String(o.text).matchAll(PLACEHOLDER))
      names.add(m[1].trim().toLowerCase());
  }
  return [...names];
};

// Only embedded images are allowed: the server never fetches remote URLs
async function loadImages(canvasJSON) {
  const map = new Map();
  for (const o of canvasJSON?.objects || []) {
    if (!isImage(o)) continue;
    if (String(o.src || "").startsWith("asset:")) continue; // uploaded artwork is resolved from storage by uploadService
    const m = /^data:image\/(png|jpe?g|webp|svg\+xml);base64,(.+)$/s.exec(
      String(o.src || ""),
    );
    if (!m) throw bad("The design contains an image that is not embedded");
    if (!map.has(o.src))
      map.set(o.src, await loadImage(Buffer.from(m[2], "base64")));
  }
  return map;
}

function lineWidth(ctx, line, size, family, tracking) {
  ctx.font = `${size}px "${family}"`;
  if (!tracking) return ctx.measureText(line).width;
  const gap = (tracking / 1000) * size;
  let w = 0;
  for (const ch of line) w += ctx.measureText(ch).width + gap;
  return w - gap;
}

// Per-placeholder fitting: tighten tracking a little, then shrink the font to its minimum, then tighten more
function fitText(ctx, lines, { family, size, tracking, minSize, maxW }) {
  const widest = (s, t) =>
    Math.max(...lines.map((l) => lineWidth(ctx, l, s, family, t)));
  while (widest(size, tracking) > maxW && tracking > -40) tracking -= 5;
  while (widest(size, tracking) > maxW && size > minSize)
    size = Math.max(minSize, size * 0.96);
  while (widest(size, tracking) > maxW && tracking > -100) tracking -= 5;
  return { size, tracking, overflow: widest(size, tracking) > maxW };
}

function drawLine(ctx, line, x, y, size, family, tracking) {
  ctx.font = `${size}px "${family}"`;
  if (!tracking) return ctx.fillText(line, x, y);
  const gap = (tracking / 1000) * size;
  let cx = x;
  for (const ch of line) {
    ctx.fillText(ch, cx, y);
    cx += ctx.measureText(ch).width + gap;
  }
}

function drawObject(ctx, o, { row, images, fit, warnings }) {
  const sx = o.scaleX ?? 1,
    sy = o.scaleY ?? 1;
  const w = (o.width || 0) * sx,
    h = (o.height || 0) * sy;
  const ox = o.originX || "left",
    oy = o.originY || "top";
  const dx = ox === "left" ? w / 2 : ox === "right" ? -w / 2 : 0;
  const dy = oy === "top" ? h / 2 : oy === "bottom" ? -h / 2 : 0;
  const a = ((o.angle || 0) * Math.PI) / 180;
  const cx = o.left + dx * Math.cos(a) - dy * Math.sin(a);
  const cy = o.top + dx * Math.sin(a) + dy * Math.cos(a);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(a);
  ctx.globalAlpha = o.opacity ?? 1;

  if (isText(o)) {
    const family = FAMILIES.has(o.fontFamily) ? o.fontFamily : "Inter";
    const merged = row && HAS_PLACEHOLDER.test(o.text);
    const text = row
      ? String(o.text).replace(
          PLACEHOLDER,
          (_, k) => row[k.trim().toLowerCase()] ?? "",
        )
      : String(o.text);
    const lines = text.split("\n");
    const ratio = sx / sy;
    if (ratio !== 1) ctx.scale(ratio, 1);

    let size = o.fontSize * sy;
    let tracking = o.charSpacing || 0;
    if (merged) {
      const r = fitText(ctx, lines, {
        family,
        size,
        tracking,
        minSize: fit.minFont,
        maxW: fit.safeW / ratio,
      });
      ({ size, tracking } = r);
      if (r.overflow)
        warnings.push(
          `"${text.slice(0, 30)}" is still wider than the safe zone at the minimum size`,
        );
    }

    const lineH = size * (o.lineHeight || 1.16);
    const widths = lines.map((l) => lineWidth(ctx, l, size, family, tracking));
    const boxW = Math.max(...widths);
    ctx.fillStyle = typeof o.fill === "string" ? o.fill : "#000000";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    lines.forEach((l, i) => {
      const x =
        o.textAlign === "center"
          ? -widths[i] / 2
          : o.textAlign === "right"
            ? boxW / 2 - widths[i]
            : -boxW / 2;
      drawLine(
        ctx,
        l,
        x,
        -(lines.length * lineH) / 2 + (i + 0.5) * lineH,
        size,
        family,
        tracking,
      );
    });
  } else if (isImage(o)) {
    const img = images.get(o.src);
    if (img) {
      ctx.scale(sx * (o.flipX ? -1 : 1), sy * (o.flipY ? -1 : 1));
      ctx.drawImage(img, -o.width / 2, -o.height / 2, o.width, o.height);
    }
  }
  ctx.restore();
}

/**
 * Renders a saved design to a high-resolution PNG.
 * doc = SavedDesign.design: { widthMm, heightMm, bleedMm, pxPerMm, canvas }
 */
async function renderDesign(doc, { dpi, images, row }) {
  const { widthMm, heightMm, bleedMm, pxPerMm, canvas: json } = doc;
  const totalW = widthMm + 2 * bleedMm;
  const totalH = heightMm + 2 * bleedMm;
  const px = (mm, d) => Math.round((mm / 25.4) * d);

  let effectiveDpi = dpi;
  const pixels = px(totalW, dpi) * px(totalH, dpi);
  if (pixels > MAX_PIXELS)
    effectiveDpi = Math.floor(dpi * Math.sqrt(MAX_PIXELS / pixels));

  const W = px(totalW, effectiveDpi);
  const H = px(totalH, effectiveDpi);
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high"; // large uploads are scaled down, so this keeps them smooth
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);
  ctx.scale(W / (totalW * pxPerMm), W / (totalW * pxPerMm)); // work in the designer's pixel units

  const fit = {
    minFont: MIN_FONT_MM * pxPerMm,
    safeW: (totalW - 2 * (bleedMm + SAFE_MM)) * pxPerMm,
  };
  const warnings = [];
  for (const o of json.objects || [])
    drawObject(ctx, o, { row, images, fit, warnings });

  const png = await canvas.encode("png");
  return {
    png,
    warnings,
    widthPx: W,
    heightPx: H,
    meta: {
      requestedDpi: dpi,
      effectiveDpi,
      widthPx: W,
      heightPx: H,
      widthMm,
      heightMm,
      bleedMm,
    },
  };
}

// PDF page = trim size + bleed. TrimBox and BleedBox are set so printers see the real cut line
async function buildPdf(png, { widthMm, heightMm, bleedMm }, title) {
  const pt = (mm) => (mm / 25.4) * 72;
  const pw = pt(widthMm + 2 * bleedMm);
  const ph = pt(heightMm + 2 * bleedMm);
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([pw, ph]);
  page.drawImage(await pdf.embedPng(png), {
    x: 0,
    y: 0,
    width: pw,
    height: ph,
  });
  const b = pt(bleedMm);
  page.setBleedBox(0, 0, pw, ph);
  page.setTrimBox(b, b, pw - 2 * b, ph - 2 * b);
  pdf.setTitle(title);
  pdf.setProducer("Digital Heroes print engine");
  return Buffer.from(await pdf.save());
}

module.exports = { renderDesign, buildPdf, loadImages, findPlaceholders };

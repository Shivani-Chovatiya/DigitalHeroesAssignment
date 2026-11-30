const Papa = require("papaparse");
const PrintFile = require("../models/PrintFile");
const Proof = require("../models/Proof");
const SavedDesign = require("../models/SavedDesign");
const Product = require("../models/Product");
const storage = require("./storage");
const {
  renderDesign,
  buildPdf,
  loadImages,
  findPlaceholders,
} = require("./renderer");
const { addAssetImages, readOriginal } = require("./uploadService");

const MAX_ROWS = 300; // keeps one request within typical hosting timeouts (a job queue is the scale-up path)
// const MIME = { pdf: "application/pdf", png: "image/png", csv: "text/csv" };
const MIME = {
  pdf: "application/pdf",
  png: "image/png",
  csv: "text/csv",
  svg: "image/svg+xml",
  ai: "application/illustrator",
};

const httpError = (status, message) =>
  Object.assign(new Error(message), { status });
const stamp = () => new Date().toISOString().slice(0, 10).replace(/-/g, "");
const slugify = (s) =>
  String(s ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 24);

// The approval gate, enforced on the server for every print operation
async function loadContext(order) {
  if (!order.printUnlocked || !order.approvedProof)
    throw httpError(409, "Locked: the customer has not approved a proof yet");
  const proof = await Proof.findById(order.approvedProof).lean();
  const design = proof && (await SavedDesign.findById(proof.design).lean());
  const product = await Product.findById(order.items[0].product).lean();
  if (!design || !product)
    throw httpError(404, "Approved artwork or product is missing");
  return { proof, design, product, doc: design.design };
}

async function saveFile(
  order,
  proof,
  kind,
  format,
  filename,
  buffer,
  meta = {},
  row,
) {
  const folder = kind === "print" ? "print" : "merge";
  const path = `${order.orderNumber}/${folder}/${filename}`; // order-based directories
  const fileId = await storage.save(buffer, filename, {
    orderId: String(order._id),
    path,
  });
  return PrintFile.create({
    order: order._id,
    proof: proof._id,
    proofVersion: proof.version,
    kind,
    format,
    row,
    filename,
    path,
    fileId,
    size: buffer.length,
    mime: MIME[format],
    meta,
  });
}

async function removeBatch(orderId, kind) {
  const old = await PrintFile.find({ order: orderId, kind })
    .select("fileId")
    .lean();
  await Promise.all(old.map((f) => storage.remove(f.fileId)));
  await PrintFile.deleteMany({ order: orderId, kind });
}

// Single production file set: PDF + PNG of the approved design
async function generatePrintFiles2(order) {
  const { proof, product, doc } = await loadContext(order);
  const images = await loadImages(doc.canvas);
  const out = await renderDesign(doc, { dpi: product.print.dpi, images });
  const pdf = await buildPdf(
    out.png,
    doc,
    `${order.orderNumber} v${proof.version}`,
  );

  await removeBatch(order._id, "print");
  // OrderID_ProductType_Date_Output
  const base = `${order.orderNumber}_${order.items[0].productSlug}_${stamp()}_print-v${proof.version}`;
  const files = [
    await saveFile(order, proof, "print", "pdf", `${base}.pdf`, pdf, out.meta),
    await saveFile(
      order,
      proof,
      "print",
      "png",
      `${base}.png`,
      out.png,
      out.meta,
    ),
  ];
  return { files, warnings: out.warnings };
}
async function generatePrintFiles(order) {
  const { proof, design, product, doc } = await loadContext(order);
  const images = await loadImages(doc.canvas);
  await addAssetImages(images, doc.canvas, design.user); // uploaded artwork
  const out = await renderDesign(doc, { dpi: product.print.dpi, images });
  const pdf = await buildPdf(
    out.png,
    doc,
    `${order.orderNumber} v${proof.version}`,
  );

  await removeBatch(order._id, "print");
  const base = `${order.orderNumber}_${order.items[0].productSlug}_${stamp()}_print-v${proof.version}`;
  const files = [
    await saveFile(order, proof, "print", "pdf", `${base}.pdf`, pdf, out.meta),
    await saveFile(
      order,
      proof,
      "print",
      "png",
      `${base}.png`,
      out.png,
      out.meta,
    ),
  ];

  // Uploaded artwork: also keep the customer's original file for the press operator
  const original = doc.upload?.assetId
    ? await readOriginal(doc.upload.assetId, design.user)
    : null;
  if (original) {
    files.push(
      await saveFile(
        order,
        proof,
        "print",
        original.format,
        `${base}_original.${original.format}`,
        original.buffer,
        { originalName: original.name },
      ),
    );
  }
  return { files, warnings: out.warnings };
}
// CSV variable-data merge: one PDF per row
async function generateMerge(order, csvText) {
  const { proof, product, doc } = await loadContext(order);

  const needed = findPlaceholders(doc.canvas);
  if (!needed.length)
    throw httpError(
      400,
      "The approved design has no {{placeholders}}. Type text like {{number}} in the designer first.",
    );
  if (typeof csvText !== "string" || !csvText.trim())
    throw httpError(400, "CSV is empty");

  const parsed = Papa.parse(csvText.replace(/^\uFEFF/, "").trim(), {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim().toLowerCase(),
  });
  const cols = parsed.meta.fields || [];
  const rows = parsed.data;

  const missing = needed.filter((n) => !cols.includes(n));
  if (missing.length)
    throw httpError(
      400,
      `CSV is missing column(s): ${missing.join(", ")}. Found: ${cols.join(", ") || "none"}`,
    );
  if (rows.length === 0) throw httpError(400, "CSV has no data rows");
  if (rows.length > MAX_ROWS)
    throw httpError(
      400,
      `Too many rows (${rows.length}). Maximum is ${MAX_ROWS} per run.`,
    );

  const images = await loadImages(doc.canvas);
  await removeBatch(order._id, "merge");

  const base = `${order.orderNumber}_${order.items[0].productSlug}_${stamp()}`;
  const warnings = [];
  try {
    await saveFile(
      order,
      proof,
      "merge",
      "csv",
      `${base}_data.csv`,
      Buffer.from(csvText),
      { rows: rows.length },
    );
    for (let i = 0; i < rows.length; i++) {
      const out = await renderDesign(doc, {
        dpi: product.print.dpi,
        images,
        row: rows[i],
      });
      out.warnings.forEach((w) => warnings.push(`Row ${i + 1}: ${w}`));
      const pdf = await buildPdf(
        out.png,
        doc,
        `${order.orderNumber} row ${i + 1}`,
      );
      const label = slugify(rows[i][cols[0]]);
      const name = `${base}_row-${String(i + 1).padStart(4, "0")}${label ? `-${label}` : ""}.pdf`;
      await saveFile(
        order,
        proof,
        "merge",
        "pdf",
        name,
        pdf,
        { ...out.meta, row: i + 1 },
        i + 1,
      );
    }
  } catch (err) {
    await removeBatch(order._id, "merge"); // never leave a half-finished batch
    throw err;
  }
  return { count: rows.length, columns: cols, warnings };
}

module.exports = { generatePrintFiles, generateMerge, loadContext, httpError };

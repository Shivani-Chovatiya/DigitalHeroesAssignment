const mongoose = require("mongoose");
const archiver = require("archiver");
const Order = require("../models/Order");
const Proof = require("../models/Proof");
const PrintFile = require("../models/PrintFile");
const asyncHandler = require("../utils/asyncHandler");
const storage = require("../services/storage");
const { findPlaceholders } = require("../services/renderer");
const {
  generatePrintFiles,
  generateMerge,
} = require("../services/printService");
const SavedDesign = require("../models/SavedDesign");

async function loadOrder(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(404).json({ message: "Order not found" });
    return null;
  }
  const order = await Order.findById(req.params.id);
  if (!order || order.paymentStatus !== "paid") {
    res.status(404).json({ message: "Order not found" });
    return null;
  }
  return order;
}
const locked = (res) =>
  res
    .status(409)
    .json({ message: "Locked: the customer has not approved a proof yet" });

// Everything the admin job page needs, in one call
exports.job = asyncHandler(async (req, res) => {
  const order = await loadOrder(req, res);
  if (!order) return;

  const proofs = await Proof.find({ order: order._id })
    .select("-thumbnail")
    .sort("version")
    .lean();
  let placeholders = [];
  if (order.approvedProof) {
    const proof = proofs.find(
      (p) => String(p._id) === String(order.approvedProof),
    );
    const design =
      proof &&
      (await SavedDesign.findById(proof.design)
        .select("design.canvas.objects")
        .lean());
    placeholders = findPlaceholders(design?.design?.canvas);
  }
  const files = order.printUnlocked
    ? await PrintFile.find({ order: order._id })
        .select("-fileId")
        .sort("path")
        .lean()
    : [];

  const safe = order.toObject();
  delete safe.stripeSessionId;
  delete safe.stripePaymentIntentId;
  res.json({ order: safe, proofs, placeholders, files });
});

exports.generate = asyncHandler(async (req, res) => {
  const order = await loadOrder(req, res);
  if (!order) return;
  const result = await generatePrintFiles(order);
  await Order.updateOne(
    { _id: order._id },
    {
      $push: {
        statusHistory: { status: order.status, note: "Print files generated" },
      },
    },
  );
  res
    .status(201)
    .json({ count: result.files.length, warnings: result.warnings });
});

exports.merge = asyncHandler(async (req, res) => {
  const order = await loadOrder(req, res);
  if (!order) return;
  const result = await generateMerge(order, req.body.csv);
  await Order.updateOne(
    { _id: order._id },
    {
      $push: {
        statusHistory: {
          status: order.status,
          note: `CSV merge: ${result.count} files`,
        },
      },
    },
  );
  res.status(201).json(result);
});

exports.download = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.fileId))
    return res.status(404).json({ message: "File not found" });
  const file = await PrintFile.findById(req.params.fileId).lean();
  const order =
    file && (await Order.findById(file.order).select("printUnlocked"));
  if (!file || !order)
    return res.status(404).json({ message: "File not found" });
  if (!order.printUnlocked) return locked(res);

  res.set({
    "Content-Type": file.mime,
    "Content-Length": file.size,
    "Content-Disposition": `attachment; filename="${file.filename}"`,
  });
  storage
    .open(file.fileId)
    .on("error", () => res.destroy())
    .pipe(res);
});

exports.zip = asyncHandler(async (req, res) => {
  const order = await loadOrder(req, res);
  if (!order) return;
  if (!order.printUnlocked) return locked(res);

  const files = await PrintFile.find({ order: order._id }).sort("path").lean();
  if (!files.length)
    return res.status(404).json({ message: "No files generated yet" });

  res.set({
    "Content-Type": "application/zip",
    "Content-Disposition": `attachment; filename="${order.orderNumber}.zip"`,
  });
  const archive = archiver("zip", { store: true }); // PDFs and PNGs are already compressed
  archive.on("error", () => res.destroy());
  archive.pipe(res);
  for (const f of files)
    archive.append(storage.open(f.fileId), { name: f.path }); // keeps the order folder structure
  await archive.finalize();
});

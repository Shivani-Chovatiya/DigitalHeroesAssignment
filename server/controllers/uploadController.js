const mongoose = require("mongoose");
const multer = require("multer");
const { loadImage } = require("@napi-rs/canvas");
const UploadAsset = require("../models/UploadAsset");
const SavedDesign = require("../models/SavedDesign");
const Product = require("../models/Product");
const asyncHandler = require("../utils/asyncHandler");
const storage = require("../services/storage");
const { calculatePrice } = require("../utils/pricing");
const svc = require("../services/uploadService");

const MAX_MB = 25;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_MB * 1024 * 1024, files: 1, fields: 10 },
});

exports.uploadOne = (req, res, next) =>
  upload.single("file")(req, res, (err) => {
    if (err)
      return res
        .status(400)
        .json({
          message:
            err.code === "LIMIT_FILE_SIZE"
              ? `File must be under ${MAX_MB} MB`
              : "Upload failed",
        });
    next();
  });

// Converting files is CPU and memory heavy: never run more than two at once
let busy = 0;
const MAX_BUSY = 2;
const cleanName = (n) =>
  String(n || "artwork")
    .split(/[\\/]/)
    .pop()
    .replace(/[^\w.\- ()]/g, "_")
    .slice(0, 100);

exports.create = asyncHandler(async (req, res) => {
  if (!req.file)
    return res.status(400).json({ message: "Choose a file to upload" });

  const product = await Product.findOne({
    slug: String(req.body.productSlug || ""),
    active: true,
  }).lean();
  if (!product) return res.status(404).json({ message: "Product not found" });

  const width = Number(req.body.width);
  const height = Number(req.body.height);
  const s = product.size;
  if (
    !(
      width >= s.minWidth &&
      width <= s.maxWidth &&
      height >= s.minHeight &&
      height <= s.maxHeight
    )
  )
    return res
      .status(400)
      .json({ message: "Size is outside the allowed range for this product" });

  if (
    (await UploadAsset.countDocuments({ user: req.user._id, used: false })) >=
    20
  )
    return res
      .status(429)
      .json({
        message:
          "You have too many unfinished uploads. Finish one, or try again tomorrow.",
      });
  if (busy >= MAX_BUSY)
    return res
      .status(429)
      .json({
        message:
          "The server is busy processing other files. Try again in a moment.",
      });

  const format = svc.detectFormat(req.file.originalname, req.file.buffer);
  const bleed = product.print.bleedMm;

  busy++;
  let out;
  try {
    out = await svc.normalizeUpload(format, req.file.buffer, {
      box: { w: width + 2 * bleed, h: height + 2 * bleed },
      dpi: product.print.dpi,
    });
  } finally {
    busy--;
  }

  const originalId = await storage.save(
    req.file.buffer,
    `upload-original-${Date.now()}.${format}`,
    { kind: "upload-original" },
  );
  let normalizedId;
  try {
    normalizedId = await storage.save(
      out.png,
      `upload-normalized-${Date.now()}.png`,
      { kind: "upload-normalized" },
    );
  } catch (err) {
    await storage.remove(originalId);
    throw err;
  }

  const asset = await UploadAsset.create({
    user: req.user._id,
    format,
    kind: out.kind,
    originalName: cleanName(req.file.originalname),
    original: {
      fileId: originalId,
      size: req.file.size,
      mime: svc.ORIGINAL_MIME[format],
    },
    normalized: {
      fileId: normalizedId,
      size: out.png.length,
      mime: "image/png",
      widthPx: out.widthPx,
      heightPx: out.heightPx,
    },
    pages: out.pages,
    warnings: out.warnings,
  });

  res
    .status(201)
    .json(svc.analyse({ asset: asset.toObject(), product, width, height }));
});

// Owner-only preview of the normalised PNG
exports.preview = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).end();
  const a = await UploadAsset.findOne({
    _id: req.params.id,
    user: req.user._id,
  })
    .select("normalized")
    .lean();
  if (!a) return res.status(404).end();
  res.set({
    "Content-Type": "image/png",
    "Content-Length": a.normalized.size,
    "Cache-Control": "private, max-age=3600",
    "X-Content-Type-Options": "nosniff",
  });
  storage
    .open(a.normalized.fileId)
    .on("error", () => res.destroy())
    .pipe(res);
});

// Turns an uploaded asset into a saved design (same shape the designer produces)
exports.createDesign = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(404).json({ message: "Upload not found" });
  const asset = await UploadAsset.findOne({
    _id: req.params.id,
    user: req.user._id,
  });
  if (!asset) return res.status(404).json({ message: "Upload not found" });

  const { productSlug, config, fit } = req.body;
  if (!["fit", "fill"].includes(fit))
    return res.status(400).json({ message: "Choose Fit or Fill" });
  if (!config || typeof config !== "object")
    return res.status(400).json({ message: "Missing configuration" });

  const product = await Product.findOne({
    slug: String(productSlug || ""),
    active: true,
  }).lean();
  if (!product) return res.status(404).json({ message: "Product not found" });
  calculatePrice(product, config); // validates size, material and quantity (throws 400)

  const width = Number(config.width);
  const height = Number(config.height);
  const bleed = product.print.bleedMm;
  const box = { w: width + 2 * bleed, h: height + 2 * bleed };
  const aw = asset.normalized.widthPx;
  const ah = asset.normalized.heightPx;
  const p = svc.placement({ aw, ah, box, fit });

  if (asset.kind === "raster" && p.dpi < svc.MIN_DPI)
    return res
      .status(400)
      .json({
        message: `Resolution is too low (${Math.round(p.dpi)} DPI at this size). Upload a larger image: at least ${svc.MIN_DPI} DPI.`,
      });

  const src = `asset:${asset._id}`;
  const doc = {
    version: 1,
    widthMm: width,
    heightMm: height,
    bleedMm: bleed,
    pxPerMm: 10,
    canvas: {
      version: "6.0.0",
      objects: [
        {
          type: "Image",
          originX: "left",
          originY: "top",
          left: p.left,
          top: p.top,
          width: aw,
          height: ah,
          scaleX: p.scale,
          scaleY: p.scale,
          angle: 0,
          opacity: 1,
          src,
        },
      ],
    },
    upload: {
      assetId: String(asset._id),
      format: asset.format,
      originalName: asset.originalName,
      fit,
      kind: asset.kind,
      widthPx: aw,
      heightPx: ah,
    },
  };

  const images = new Map([
    [src, await loadImage(await storage.readBuffer(asset.normalized.fileId))],
  ]);
  const thumbnail = await svc.makeThumbnail(doc, images);

  const saved = await SavedDesign.create({
    user: req.user._id,
    product: product._id,
    productSlug: product.slug,
    name:
      (asset.originalName || "").replace(/\.[^.]+$/, "").slice(0, 80) ||
      "Uploaded artwork",
    config: {
      width,
      height,
      material: config.material,
      quantity: Number(config.quantity),
    },
    design: doc,
    thumbnail,
    source: "upload",
  });

  asset.used = true;
  await asset.save();
  res.status(201).json({ _id: saved._id, name: saved.name });
});

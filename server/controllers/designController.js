const mongoose = require("mongoose");
const SavedDesign = require("../models/SavedDesign");
const Product = require("../models/Product");
const asyncHandler = require("../utils/asyncHandler");
const { calculatePrice } = require("../utils/pricing");
const UploadAsset = require("../models/UploadAsset");
const storage = require("../services/storage");
const { lockedDesignIds } = require("../services/designService");

exports.createDesign = asyncHandler(async (req, res) => {
  const { productSlug, name, config, design, thumbnail } = req.body;

  const product = await Product.findOne({ slug: productSlug, active: true });
  if (!product) return res.status(404).json({ message: "Product not found" });

  // Reuse the pricing validation: size, material and quantity limits
  calculatePrice(product, config);

  const objects = design?.canvas?.objects;
  if (!Array.isArray(objects) || objects.length === 0)
    return res.status(400).json({ message: "Design is empty" });
  if (objects.length > 200)
    return res.status(400).json({ message: "Too many objects in one design" });
  // The designer may only embed images. Server-side asset references come from the upload flow only
  const badImage = objects.some(
    (o) =>
      String(o.type).toLowerCase() === "image" &&
      !/^data:image\/(png|jpe?g|webp|svg\+xml);base64,/.test(
        String(o.src || ""),
      ),
  );
  if (badImage)
    return res
      .status(400)
      .json({ message: "Images must be embedded in the design" });
  const saved = await SavedDesign.create({
    user: req.user._id,
    product: product._id,
    productSlug,
    name: String(name || "").slice(0, 80) || undefined,
    config: {
      width: Number(config.width),
      height: Number(config.height),
      material: config.material,
      quantity: Number(config.quantity),
    },
    design,
    thumbnail:
      typeof thumbnail === "string" &&
      thumbnail.startsWith("data:image/") &&
      thumbnail.length < 600000
        ? thumbnail
        : "",
  });

  res.status(201).json({ _id: saved._id, name: saved.name });
});

// Customer sees only their own designs
exports.myDesigns = asyncHandler(async (req, res) => {
  res.json(
    await SavedDesign.find({ user: req.user._id })
      .select("-design")
      .sort("-createdAt")
      .lean(),
  );
});

exports.getDesign2 = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(404).json({ message: "Design not found" });
  const d = await SavedDesign.findOne({
    _id: req.params.id,
    user: req.user._id,
  }).lean();
  if (!d) return res.status(404).json({ message: "Design not found" });
  res.json(d);
});
exports.getDesign = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(404).json({ message: "Design not found" });
  const q = SavedDesign.findOne({ _id: req.params.id, user: req.user._id });
  if (req.query.slim) q.select("-design -thumbnail"); // config only
  const d = await q.lean();
  if (!d) return res.status(404).json({ message: "Design not found" });
  res.json(d);
});

exports.thumbnail = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).end();
  const d = await SavedDesign.findOne({
    _id: req.params.id,
    user: req.user._id,
  })
    .select("thumbnail")
    .lean();
  const m =
    d && /^data:(image\/(?:jpeg|png));base64,(.+)$/s.exec(d.thumbnail || "");
  if (!m) return res.status(404).end();
  res.set({ "Content-Type": m[1], "Cache-Control": "private, max-age=86400" }); // designs never change
  res.send(Buffer.from(m[2], "base64"));
});
exports.removeDesign = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(404).json({ message: "Design not found" });
  const design = await SavedDesign.findOne({
    _id: req.params.id,
    user: req.user._id,
  })
    .select("design.upload")
    .lean();
  if (!design) return res.status(404).json({ message: "Design not found" });

  if ((await lockedDesignIds([design._id])).size)
    return res
      .status(409)
      .json({
        message: "This design belongs to an order, so it can't be deleted.",
      });

  await SavedDesign.deleteOne({ _id: design._id, user: req.user._id });

  // Uploaded artwork: delete the stored files too, unless another design still uses them
  const assetId = design.design?.upload?.assetId;
  if (
    assetId &&
    mongoose.isValidObjectId(assetId) &&
    !(await SavedDesign.exists({ "design.upload.assetId": assetId }))
  ) {
    const asset = await UploadAsset.findOne({
      _id: assetId,
      user: req.user._id,
    });
    if (asset) {
      await storage.remove(asset.original.fileId);
      await storage.remove(asset.normalized.fileId);
      await asset.deleteOne();
    }
  }
  res.json({ ok: true });
});

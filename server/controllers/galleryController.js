const mongoose = require("mongoose");
const multer = require("multer");
const GalleryItem = require("../models/GalleryItem");
const { DIVISIONS } = require("../models/Product");
const asyncHandler = require("../utils/asyncHandler");
const storage = require("../services/storage");
const { sniffImage } = require("../utils/fileType");

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});

exports.uploadOne = (req, res, next) =>
  upload.single("image")(req, res, (err) => {
    if (err)
      return res
        .status(400)
        .json({
          message:
            err.code === "LIMIT_FILE_SIZE"
              ? "Image must be under 5 MB"
              : "Upload failed",
        });
    next();
  });

// Public: the file id is never exposed
exports.list = asyncHandler(async (req, res) => {
  const filter = DIVISIONS.includes(req.query.division)
    ? { division: req.query.division }
    : {};
  res.json(
    await GalleryItem.find(filter)
      .select("title division caption createdAt")
      .sort("-createdAt")
      .lean(),
  );
});

exports.image = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).end();
  const item = await GalleryItem.findById(req.params.id).select("image").lean();
  if (!item) return res.status(404).end();
  res.set({
    "Content-Type": item.image.mime,
    "Cache-Control": "public, max-age=86400",
    "X-Content-Type-Options": "nosniff",
  });
  storage
    .open(item.image.fileId)
    .on("error", () => res.destroy())
    .pipe(res);
});

exports.create = asyncHandler(async (req, res) => {
  const title = String(req.body.title || "").trim();
  const caption = String(req.body.caption || "").trim();
  const { division } = req.body;
  if (!title || title.length > 80)
    return res
      .status(400)
      .json({ message: "Enter a title (max 80 characters)" });
  if (!DIVISIONS.includes(division))
    return res.status(400).json({ message: "Choose a product division" });
  if (caption.length > 200)
    return res.status(400).json({ message: "Caption is too long (max 200)" });
  if (!req.file) return res.status(400).json({ message: "Choose an image" });

  const mime = sniffImage(req.file.buffer);
  if (!mime)
    return res
      .status(400)
      .json({ message: "Use a real PNG, JPG or WebP image" });

  const fileId = await storage.save(req.file.buffer, `gallery-${Date.now()}`, {
    kind: "gallery",
  });
  const item = await GalleryItem.create({
    title,
    division,
    caption,
    image: { fileId, mime },
  });
  res.status(201).json({ _id: item._id });
});

exports.remove = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(404).json({ message: "Not found" });
  const item = await GalleryItem.findByIdAndDelete(req.params.id);
  if (!item) return res.status(404).json({ message: "Not found" });
  await storage.remove(item.image.fileId);
  res.json({ ok: true });
});

const Product = require("../models/Product");
const asyncHandler = require("../utils/asyncHandler");
const { calculatePrice } = require("../utils/pricing");

exports.getProducts = asyncHandler(async (req, res) => {
  res.json(await Product.find({ active: true }).lean());
});

exports.getProduct = asyncHandler(async (req, res) => {
  const product = await Product.findOne({
    slug: req.params.slug,
    active: true,
  }).lean();
  if (!product) return res.status(404).json({ message: "Product not found" });
  res.json(product);
});

// Public: visitors can use the instant calculator
exports.quotePrice = asyncHandler(async (req, res) => {
  const product = await Product.findOne({
    slug: req.params.slug,
    active: true,
  }).lean();
  if (!product) return res.status(404).json({ message: "Product not found" });
  res.json(calculatePrice(product, req.body));
});

// Admin only
exports.createProduct = asyncHandler(async (req, res) => {
  res.status(201).json(await Product.create(req.body));
});

exports.updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!product) return res.status(404).json({ message: "Product not found" });
  res.json(product);
});

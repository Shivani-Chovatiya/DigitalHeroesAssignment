const mongoose = require("mongoose");
const Order = require("../models/Order");
const Proof = require("../models/Proof");
const asyncHandler = require("../utils/asyncHandler");
const User = require("../models/User");
const Product = require("../models/Product");
const GATED = ["production", "completed"];
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const notify = require("../services/notifications");
exports.listOrders = asyncHandler(async (req, res) => {
  const filter = { paymentStatus: "paid" };
  if (req.query.status) filter.status = String(req.query.status);
  if (req.query.q) {
    const re = new RegExp(escapeRe(String(req.query.q).slice(0, 60)), "i");
    filter.$or = [
      { orderNumber: re },
      { "customer.name": re },
      { "customer.email": re },
    ];
  }

  const orders = await Order.find(filter)
    .select("-stripeSessionId -stripePaymentIntentId")
    .sort("-createdAt")
    .limit(200)
    .lean();

  const stats = await Proof.aggregate([
    { $match: { order: { $in: orders.map((o) => o._id) } } },
    { $sort: { version: 1 } },
    {
      $group: {
        _id: "$order",
        count: { $sum: 1 },
        latestStatus: { $last: "$status" },
      },
    },
  ]);
  const byOrder = new Map(stats.map((s) => [String(s._id), s]));

  res.json(
    orders.map((o) => ({
      ...o,
      proofCount: byOrder.get(String(o._id))?.count || 0,
      latestProofStatus: byOrder.get(String(o._id))?.latestStatus || null,
    })),
  );
});

exports.updateStatus = asyncHandler(async (req, res) => {
  const { status, note } = req.body;
  const allowed = Order.ORDER_STATUSES.filter((s) => s !== "quote");
  if (!allowed.includes(status))
    return res.status(400).json({ message: "Invalid status" });
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(404).json({ message: "Order not found" });

  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ message: "Order not found" });
  if (order.paymentStatus !== "paid")
    return res.status(409).json({ message: "Order is not paid" });

  // THE APPROVAL GATE
  if (GATED.includes(status) && !order.approvedProof)
    return res
      .status(409)
      .json({ message: "Blocked: the customer has not approved a proof yet" });

  const changed = order.status !== status;
  order.status = status;
  order.statusHistory.push({
    status,
    note: String(note || `Moved to ${status} by admin`).slice(0, 200),
  });
  await order.save();
  if (changed) notify.statusChanged(order, status); // customers hear about production and completion only
  res.json({ _id: order._id, status: order.status });
  //   order.status = status;
  //   order.statusHistory.push({
  //     status,
  //     note: String(note || `Moved to ${status} by admin`).slice(0, 200),
  //   });
  //   await order.save();
  //   res.json({ _id: order._id, status: order.status });
});
exports.listUsers = asyncHandler(async (req, res) => {
  const filter = {};
  if (["customer", "admin"].includes(req.query.role))
    filter.role = req.query.role;
  if (req.query.q) {
    const re = new RegExp(escapeRe(String(req.query.q).slice(0, 60)), "i");
    filter.$or = [{ name: re }, { email: re }, { company: re }];
  }
  const users = await User.find(filter)
    .select("name email role company phone disabled createdAt")
    .sort("-createdAt")
    .limit(200)
    .lean();

  const stats = await Order.aggregate([
    {
      $match: { paymentStatus: "paid", user: { $in: users.map((u) => u._id) } },
    },
    {
      $group: {
        _id: "$user",
        orders: { $sum: 1 },
        spent: { $sum: "$totals.total" },
      },
    },
  ]);
  const by = new Map(stats.map((s) => [String(s._id), s]));
  res.json(
    users.map((u) => ({
      ...u,
      orders: by.get(String(u._id))?.orders || 0,
      spent: by.get(String(u._id))?.spent || 0,
    })),
  );
});

exports.updateUser = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(404).json({ message: "User not found" });
  const { role, disabled } = req.body;
  const self = String(req.params.id) === String(req.user._id);
  const set = {};

  if (role !== undefined) {
    if (!["customer", "admin"].includes(role))
      return res.status(400).json({ message: "Invalid role" });
    if (self)
      return res
        .status(400)
        .json({ message: "You can't change your own role" });
    set.role = role;
  }
  if (disabled !== undefined) {
    if (typeof disabled !== "boolean")
      return res.status(400).json({ message: "Invalid value" });
    if (self)
      return res
        .status(400)
        .json({ message: "You can't disable your own account" });
    set.disabled = disabled;
  }
  if (!Object.keys(set).length)
    return res.status(400).json({ message: "Nothing to update" });

  const user = await User.findByIdAndUpdate(
    req.params.id,
    { $set: set },
    { new: true },
  )
    .select("name email role disabled")
    .lean();
  if (!user) return res.status(404).json({ message: "User not found" });
  res.json(user);
});
exports.listProducts = asyncHandler(async (req, res) =>
  res.json(await Product.find().sort("division name").lean()),
);

const num = (v) =>
  typeof v === "number" || (typeof v === "string" && v.trim() !== "")
    ? Number(v)
    : NaN;

// Whitelisted fields only: prices, quantities, discounts, material multipliers, visibility
exports.updateProduct = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(404).json({ message: "Product not found" });
  const product = await Product.findById(req.params.id).lean();
  if (!product) return res.status(404).json({ message: "Product not found" });

  const b = req.body;
  const set = {};
  const bad = (message) => res.status(400).json({ message });

  if (b.basePrice !== undefined) {
    const n = num(b.basePrice);
    if (!(n >= 0 && n <= 1_000_000))
      return bad("Base price must be between 0 and 1,000,000");
    set.basePrice = n;
  }
  if (b.ratePerCm2 !== undefined) {
    const n = num(b.ratePerCm2);
    if (!(n >= 0 && n <= 10_000))
      return bad("Rate per cm² must be between 0 and 10,000");
    set.ratePerCm2 = n;
  }
  const minQty = b.minQty !== undefined ? num(b.minQty) : product.minQty;
  const maxQty = b.maxQty !== undefined ? num(b.maxQty) : product.maxQty;
  if (
    !(
      Number.isInteger(minQty) &&
      Number.isInteger(maxQty) &&
      minQty >= 1 &&
      maxQty >= minQty &&
      maxQty <= 1_000_000
    )
  )
    return bad(
      "Quantities must be whole numbers, minimum 1, and the maximum can't be below the minimum",
    );
  set.minQty = minQty;
  set.maxQty = maxQty;

  if (b.active !== undefined) {
    if (typeof b.active !== "boolean") return bad("Invalid value for active");
    set.active = b.active;
  }
  if (b.discountTiers !== undefined) {
    const tiers = b.discountTiers;
    if (!Array.isArray(tiers) || tiers.length > 8)
      return bad("Use up to 8 discount tiers");
    if (
      !tiers.every(
        (t) =>
          Number.isInteger(t?.minQty) &&
          t.minQty >= 2 &&
          typeof t.percent === "number" &&
          t.percent > 0 &&
          t.percent <= 90,
      )
    )
      return bad(
        "Each tier needs a whole-number quantity (2 or more) and a percent between 0 and 90",
      );
    if (new Set(tiers.map((t) => t.minQty)).size !== tiers.length)
      return bad("Two tiers can't share a quantity");
    set.discountTiers = [...tiers]
      .sort((a, c) => a.minQty - c.minQty)
      .map((t) => ({ minQty: t.minQty, percent: t.percent }));
  }
  if (b.materialMultipliers !== undefined) {
    const map = b.materialMultipliers || {};
    const next = product.materials.map((m) => ({
      ...m,
      multiplier: map[m.key] === undefined ? m.multiplier : num(map[m.key]),
    }));
    if (!next.every((m) => m.multiplier > 0 && m.multiplier <= 20))
      return bad("Material multipliers must be between 0 and 20");
    set.materials = next; // keys never change, so saved designs keep working
  }

  res.json(
    await Product.findByIdAndUpdate(
      req.params.id,
      { $set: set },
      { new: true, runValidators: true },
    ).lean(),
  );
});

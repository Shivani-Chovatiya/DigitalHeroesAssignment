const Order = require("../models/Order");
const Proof = require("../models/Proof");
const SavedDesign = require("../models/SavedDesign");
const asyncHandler = require("../utils/asyncHandler");
const { lockedDesignIds } = require("../services/designService");

exports.summary = asyncHandler(async (req, res) => {
  const [orders, designs] = await Promise.all([
    Order.find({ user: req.user._id, paymentStatus: "paid" })
      .select(
        "orderNumber items totals status paidAt createdAt approvedProof printUnlocked invoice reorderOf",
      )
      .sort("-createdAt")
      .lean(),
    SavedDesign.find({ user: req.user._id })
      .select("-design -thumbnail")
      .sort("-createdAt")
      .limit(40)
      .lean(),
  ]);
  const locked = await lockedDesignIds(designs.map((d) => d._id));
  const stats = await Proof.aggregate([
    { $match: { order: { $in: orders.map((o) => o._id) } } },
    { $sort: { version: 1 } },
    {
      $group: {
        _id: "$order",
        latestVersion: { $last: "$version" },
        latestStatus: { $last: "$status" },
      },
    },
  ]);
  const byOrder = new Map(
    stats.map((s) => [
      String(s._id),
      { version: s.latestVersion, status: s.latestStatus },
    ]),
  );
  const list = orders.map((o) => ({
    ...o,
    proof: byOrder.get(String(o._id)) || null,
  }));

  res.json({
    totals: {
      orders: list.length,
      spent: list.reduce((s, o) => s + o.totals.total, 0),
      designs: designs.length,
    },
    // Active proofs: waiting for the customer, or waiting for a revision
    activeProofs: list.filter(
      (o) =>
        !o.approvedProof &&
        ["pending", "changes_requested"].includes(o.proof?.status),
    ),
    orders: list,
    // designs,
    designs: designs.map((d) => ({ ...d, locked: locked.has(String(d._id)) })),
  });
});

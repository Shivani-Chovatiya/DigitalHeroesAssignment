const Proof = require("../models/Proof");
const Order = require("../models/Order");
const SavedDesign = require("../models/SavedDesign");

const httpError = (status, message) =>
  Object.assign(new Error(message), { status });

/**
 * Issues the next proof version for an order.
 * Used for the automatic v1, customer revisions and admin re-issues.
 */
async function issueProof(order, designId, { by, userId, note = "" }) {
  if (order.paymentStatus !== "paid")
    throw httpError(409, "Order is not paid yet");
  if (order.approvedProof)
    throw httpError(409, "A proof has already been approved");

  const design = await SavedDesign.findOne({
    _id: designId,
    user: order.user,
  }).lean();
  if (!design) throw httpError(404, "Design not found");

  // Revisions may change artwork only, never what was paid for
  const a = design.config;
  const b = order.items[0].config;
  if (
    design.productSlug !== order.items[0].productSlug ||
    a.width !== b.width ||
    a.height !== b.height ||
    a.material !== b.material ||
    a.quantity !== b.quantity
  ) {
    throw httpError(
      400,
      "Revised artwork must keep the size, material and quantity you ordered",
    );
  }

  await Proof.updateMany(
    { order: order._id, status: "pending" },
    { $set: { status: "superseded" } },
  );

  const last = await Proof.findOne({ order: order._id })
    .sort("-version")
    .select("version")
    .lean();
  const version = (last?.version || 0) + 1;

  let proof;
  try {
    proof = await Proof.create({
      order: order._id,
      version,
      design: design._id,
      thumbnail: design.thumbnail,
      issuedBy: { role: by, user: userId },
      note,
      source: design.source === "upload" ? "upload" : "designer",
    });
  } catch (err) {
    if (err.code === 11000)
      throw httpError(
        409,
        "Another proof was issued at the same time. Please refresh.",
      );
    throw err;
  }

  await Order.updateOne(
    { _id: order._id },
    {
      $set: { status: "proof" },
      $push: {
        statusHistory: { status: "proof", note: `Proof v${version} issued` },
      },
    },
  );
  return proof;
}
// Reorders of identical, already-approved artwork reuse the earlier approval (logged, not silent)
async function carryOverApproval(order) {
  const original = await Proof.findById(order.carriedProof).lean();
  if (!original || original.status !== "approved")
    throw httpError(409, "Original approved proof not found");

  const proof = await Proof.create({
    order: order._id,
    version: 1,
    design: order.items[0].design,
    thumbnail: original.thumbnail,
    status: "approved",
    issuedBy: { role: "system" },
    note: `Reorder: approval carried over from proof v${original.version} (identical artwork)`,
    approval: { ...original.approval, carriedFrom: original._id },
    source: original.source || "designer",
  });
  await Order.updateOne(
    { _id: order._id },
    {
      $set: { status: "proof", approvedProof: proof._id, printUnlocked: true },
      $push: {
        statusHistory: {
          status: "proof",
          note: `Reorder: approved proof v${original.version} reused`,
        },
      },
    },
  );
  return proof;
}

module.exports = { issueProof, carryOverApproval };

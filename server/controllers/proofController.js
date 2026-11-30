const mongoose = require("mongoose");
const Order = require("../models/Order");
const Proof = require("../models/Proof");
const asyncHandler = require("../utils/asyncHandler");
const { issueProof } = require("../services/proofService");
const notify = require("../services/notifications");
const notFound = (res, what = "Order") =>
  res.status(404).json({ message: `${what} not found` });

// Customers only reach their own orders; admins reach all
async function findOrder(req) {
  if (!mongoose.isValidObjectId(req.params.id)) return null;
  const filter = { _id: req.params.id };
  if (req.user.role !== "admin") filter.user = req.user._id;
  return Order.findOne(filter);
}

// Approve and request-changes only apply to the customer's own, latest, pending proof
async function loadDecidable(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    notFound(res, "Proof");
    return null;
  }
  const proof = await Proof.findById(req.params.id);
  const order =
    proof && (await Order.findOne({ _id: proof.order, user: req.user._id }));
  if (!order) {
    notFound(res, "Proof");
    return null;
  }

  const latest = await Proof.findOne({ order: order._id })
    .sort("-version")
    .select("_id")
    .lean();
  if (String(latest._id) !== String(proof._id) || proof.status !== "pending") {
    res
      .status(409)
      .json({ message: "This proof version is no longer open for a decision" });
    return null;
  }
  return { proof, order };
}

exports.listForOrder = asyncHandler(async (req, res) => {
  const order = await findOrder(req);
  if (!order) return notFound(res);
  res.json(await Proof.find({ order: order._id }).sort("version").lean());
});

exports.approve = asyncHandler(async (req, res) => {
  if (req.body.confirm !== true)
    return res
      .status(400)
      .json({ message: "Please confirm you have checked the proof" });
  const found = await loadDecidable(req, res);
  if (!found) return;

  // Atomic: if two clicks arrive together, only one wins
  const approved = await Proof.findOneAndUpdate(
    { _id: found.proof._id, status: "pending" },
    {
      $set: {
        status: "approved",
        approval: {
          by: req.user._id,
          name: req.user.name,
          email: req.user.email,
          at: new Date(),
        },
      },
    },
    { new: true },
  );
  if (!approved)
    return res
      .status(409)
      .json({ message: "This proof can no longer be approved" });

  await Order.updateOne(
    { _id: found.order._id },
    {
      $set: { approvedProof: approved._id, printUnlocked: true }, // unlocks the print files
      $push: {
        statusHistory: {
          status: found.order.status,
          note: `Proof v${approved.version} approved by ${req.user.name}`,
        },
      },
    },
  );
  notify.proofApproved(found.order, approved);
  res.json(approved);
});

exports.requestChanges = asyncHandler(async (req, res) => {
  const note = String(req.body.note || "").trim();
  if (note.length < 5 || note.length > 1000)
    return res
      .status(400)
      .json({ message: "Describe the changes in 5 to 1000 characters" });
  const found = await loadDecidable(req, res);
  if (!found) return;

  const changed = await Proof.findOneAndUpdate(
    { _id: found.proof._id, status: "pending" },
    {
      $set: {
        status: "changes_requested",
        changeRequest: { note, by: req.user._id, at: new Date() },
      },
    },
    { new: true },
  );
  if (!changed)
    return res
      .status(409)
      .json({ message: "This proof can no longer be changed" });

  await Order.updateOne(
    { _id: found.order._id },
    {
      $set: { status: "artwork" },
      $push: {
        statusHistory: {
          status: "artwork",
          note: `Changes requested on v${changed.version}`,
        },
      },
    },
  );
  notify.changesRequested(found.order, changed, note);
  res.json(changed);
});

// Customer submits revised artwork after requesting changes
exports.revise = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) return notFound(res);

  const latest = await Proof.findOne({ order: order._id })
    .sort("-version")
    .lean();
  if (!latest || latest.status !== "changes_requested")
    return res
      .status(409)
      .json({ message: "Request changes on the current proof first" });
  if (!mongoose.isValidObjectId(req.body.designId))
    return res.status(400).json({ message: "Invalid design" });

  const proof = await issueProof(order, req.body.designId, {
    by: "customer",
    userId: req.user._id,
    note: "Revised by customer",
  });
  res.status(201).json(proof);
});

// Admin: issue a proof (for example, an order paid before proofs existed)
exports.adminIssue = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
  const order = await Order.findById(req.params.id);
  if (!order) return notFound(res);
  const latest = await Proof.findOne({ order: order._id })
    .sort("-version")
    .select("status")
    .lean();
  if (latest?.status === "pending")
    return res
      .status(409)
      .json({ message: "A proof is already awaiting the customer's decision" });
  const proof = await issueProof(
    order,
    req.body.designId || order.items[0].design,
    {
      by: "admin",
      userId: req.user._id,
      note: String(req.body.note || "").slice(0, 500),
    },
  );
  notify.proofReady(order, proof);
  res.status(201).json(proof);
});

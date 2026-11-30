const mongoose = require("mongoose");
const Order = require("../models/Order");
const SavedDesign = require("../models/SavedDesign");
const Product = require("../models/Product");
const asyncHandler = require("../utils/asyncHandler");
const { calculatePrice } = require("../utils/pricing");
const payment = require("../services/payment");
const { markOrderPaid } = require("../services/orderService");
const Proof = require("../models/Proof");
const { buildInvoice } = require("../services/invoice");

const MIN_CHARGE = 5000; // Stripe's minimum for INR is ₹50, in paise

// Never expose Stripe ids to the customer
const publicOrder = (o) => {
  const obj = o.toObject ? o.toObject() : { ...o };
  delete obj.stripeSessionId;
  delete obj.stripePaymentIntentId;
  return obj;
};

exports.createCheckout = asyncHandler(async (req, res) => {
  const { designId, reorderOf } = req.body;
  if (!mongoose.isValidObjectId(designId))
    return res.status(400).json({ message: "Invalid design" });

  const design = await SavedDesign.findOne({
    _id: designId,
    user: req.user._id,
  }).lean();
  if (!design) return res.status(404).json({ message: "Design not found" });

  const product = await Product.findOne({
    _id: design.product,
    active: true,
  }).lean();
  if (!product)
    return res
      .status(404)
      .json({ message: "This product is no longer available" });

  const pricing = calculatePrice(product, design.config);
  if (pricing.total < MIN_CHARGE)
    return res
      .status(401)
      .json({ message: "Minimum order value is ₹50 (incl. GST)" });

  // Reorder: approval is only reused when the artwork is exactly the approved one
  let carried = {};
  if (reorderOf) {
    if (!mongoose.isValidObjectId(reorderOf))
      return res.status(400).json({ message: "Invalid reorder" });
    const original = await Order.findOne({
      _id: reorderOf,
      user: req.user._id,
      paymentStatus: "paid",
    }).lean();
    const proof = original?.approvedProof
      ? await Proof.findById(original.approvedProof).lean()
      : null;
    if (!proof)
      return res
        .status(409)
        .json({ message: "That order has no approved proof to reuse" });
    const same =
      String(design._id) === String(proof.design) ||
      String(design.clonedFrom) === String(proof.design);
    if (!same)
      return res
        .status(400)
        .json({ message: "A reorder must use the approved artwork" });
    carried = { reorderOf: original._id, carriedProof: proof._id };
  }

  const material = product.materials.find(
    (m) => m.key === design.config.material,
  );
  const item = {
    product: product._id,
    productSlug: product.slug,
    productName: product.name,
    division: product.division,
    design: design._id,
    config: { ...design.config, materialLabel: material.label },
    pricing,
  };

  const order = await Order.create({
    user: req.user._id,
    customer: { name: req.user.name, email: req.user.email },
    items: [item],
    totals: {
      currency: pricing.currency,
      subtotal: pricing.subtotal,
      discount: pricing.discount,
      net: pricing.net,
      gstRate: pricing.gstRate,
      gst: pricing.gst,
      total: pricing.total,
    },
    statusHistory: [
      {
        status: "quote",
        note: reorderOf ? "Reorder checkout started" : "Checkout started",
      },
    ],
    ...carried,
  });

  const session = await payment.createCheckoutSession({
    order,
    item,
    pricing,
    email: req.user.email,
  });
  order.stripeSessionId = session.id;
  await order.save();
  res.json({ url: session.url, orderId: order._id });
});

// Paid orders only; abandoned checkouts stay hidden
exports.myOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({ user: req.user._id, paymentStatus: "paid" })
    .select("-stripeSessionId -stripePaymentIntentId")
    .sort("-createdAt")
    .lean();
  res.json(orders);
});

exports.getOrder = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(404).json({ message: "Order not found" });
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) return res.status(404).json({ message: "Order not found" });
  res.json(publicOrder(order));
});

// Called by the success page. Asks Stripe directly, so it still works if the webhook is late
exports.confirmPayment = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(404).json({ message: "Order not found" });
  let order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) return res.status(404).json({ message: "Order not found" });

  if (order.paymentStatus !== "paid" && order.stripeSessionId) {
    const session = await payment.retrieveSession(order.stripeSessionId);
    order = (await markOrderPaid(order._id, session)) || order;
  }
  res.json(publicOrder(order));
});
// Prepares a reorder: same artwork, optionally a new quantity
exports.reorder = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(404).json({ message: "Order not found" });
  const order = await Order.findOne({
    _id: req.params.id,
    user: req.user._id,
    paymentStatus: "paid",
  }).lean();
  if (!order) return res.status(404).json({ message: "Order not found" });
  if (!order.approvedProof)
    return res
      .status(409)
      .json({ message: "Approve a proof on this order before reordering" });

  const proof = await Proof.findById(order.approvedProof).lean();
  const design = proof && (await SavedDesign.findById(proof.design).lean());
  const product =
    design &&
    (await Product.findOne({
      _id: order.items[0].product,
      active: true,
    }).lean());
  if (!product)
    return res
      .status(404)
      .json({ message: "This product is no longer available" });

  const qty =
    req.body.quantity === undefined
      ? design.config.quantity
      : Number(req.body.quantity);
  calculatePrice(product, { ...design.config, quantity: qty }); // validates the quantity limits
  if (qty === design.config.quantity) return res.json({ designId: design._id });

  // Saved designs are immutable, so a new quantity means a copy with identical artwork
  let copy = await SavedDesign.findOne({
    user: req.user._id,
    clonedFrom: design._id,
    "config.quantity": qty,
  });
  if (!copy) {
    copy = await SavedDesign.create({
      user: req.user._id,
      product: design.product,
      productSlug: design.productSlug,
      name: design.name,
      config: { ...design.config, quantity: qty },
      design: design.design,
      thumbnail: design.thumbnail,
      source: design.source,
      clonedFrom: design._id,
    });
  }
  res.json({ designId: copy._id });
});

exports.invoice = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(404).json({ message: "Order not found" });
  const order = await Order.findOne({
    _id: req.params.id,
    user: req.user._id,
    paymentStatus: "paid",
  }).lean();
  if (!order) return res.status(404).json({ message: "Order not found" });

  const pdf = await buildInvoice(order);
  res.set({
    "Content-Type": "application/pdf",
    "Content-Length": pdf.length,
    "Content-Disposition": `attachment; filename="${order.invoice?.number || order.orderNumber}.pdf"`,
  });
  res.send(pdf);
});

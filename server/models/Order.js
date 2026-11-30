const mongoose = require("mongoose");
const crypto = require("crypto");

// The production pipeline from the PRD ( 11)
const ORDER_STATUSES = [
  "quote",
  "order",
  "artwork",
  "proof",
  "production",
  "completed",
];

const itemSchema = new mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Product",
    required: true,
  },
  productSlug: String,
  productName: String,
  division: String,
  design: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "SavedDesign",
    required: true,
  },
  config: {
    width: Number,
    height: Number,
    material: String,
    materialLabel: String,
    quantity: Number,
  },
  pricing: { type: mongoose.Schema.Types.Mixed, required: true }, // snapshot, so later price changes never alter old orders
});

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, unique: true },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    customer: { name: String, email: String }, // snapshot for invoices and accounting export
    items: [itemSchema], // one item for now, ready for multi-item carts later

    totals: {
      currency: { type: String, default: "INR" },
      subtotal: Number,
      discount: Number,
      net: Number,
      gstRate: Number,
      gst: Number,
      total: Number, // all in paise
    },

    status: {
      type: String,
      enum: ORDER_STATUSES,
      default: "quote",
      index: true,
    },
    statusHistory: [
      { status: String, note: String, at: { type: Date, default: Date.now } },
    ],

    paymentStatus: {
      type: String,
      enum: ["unpaid", "paid", "failed", "expired"],
      default: "unpaid",
      index: true,
    },
    paidAt: Date,
    stripeSessionId: { type: String, index: true },
    stripePaymentIntentId: String,

    invoice: { number: String, issuedAt: Date },
    approvedProof: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Proof",
      default: null,
    },
    printUnlocked: { type: Boolean, default: false, index: true }, // the approval gate
    reorderOf: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      default: null,
    },
    carriedProof: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Proof",
      default: null,
    }, // approval being reused
  },
  { timestamps: true },
);

orderSchema.pre("validate", function () {
  if (!this.orderNumber) {
    const d = new Date().toISOString().slice(2, 10).replace(/-/g, "");
    this.orderNumber = `DH-${d}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  }
});

module.exports = mongoose.model("Order", orderSchema);
module.exports.ORDER_STATUSES = ORDER_STATUSES;

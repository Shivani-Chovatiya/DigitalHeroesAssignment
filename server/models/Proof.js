const mongoose = require("mongoose");
const { Schema } = mongoose;

const proofSchema = new Schema(
  {
    order: {
      type: Schema.Types.ObjectId,
      ref: "Order",
      required: true,
      index: true,
    },
    version: { type: Number, required: true }, // v1, v2, v3 ...
    design: { type: Schema.Types.ObjectId, ref: "SavedDesign", required: true }, // immutable artwork
    thumbnail: { type: String, default: "" },
    source: { type: String, enum: ["designer", "upload"], default: "designer" },
    status: {
      type: String,
      enum: ["pending", "approved", "changes_requested", "superseded"],
      default: "pending",
    },
    issuedBy: {
      role: { type: String, enum: ["system", "customer", "admin"] },
      user: { type: Schema.Types.ObjectId, ref: "User" },
    },
    note: { type: String, default: "" },
    changeRequest: {
      note: String,
      by: { type: Schema.Types.ObjectId, ref: "User" },
      at: Date,
    },
    approval: {
      by: { type: Schema.Types.ObjectId, ref: "User" },
      name: String,
      email: String,
      at: Date,
      carriedFrom: { type: Schema.Types.ObjectId, ref: "Proof" },
    },
  },
  { timestamps: true },
);

// Two proofs can never share a version number for the same order
proofSchema.index({ order: 1, version: 1 }, { unique: true });

module.exports = mongoose.model("Proof", proofSchema);

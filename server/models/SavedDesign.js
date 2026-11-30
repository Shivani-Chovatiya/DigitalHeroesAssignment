const mongoose = require("mongoose");

const savedDesignSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    productSlug: String,
    name: { type: String, default: "Untitled design" },
    config: {
      width: Number,
      height: Number,
      material: String,
      quantity: Number,
    },
    design: { type: mongoose.Schema.Types.Mixed, required: true }, // Fabric JSON + sizing info
    thumbnail: { type: String, default: "" },
    source: { type: String, enum: ["designer", "upload"], default: "designer" }, // "upload" comes with file storage
    clonedFrom: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "SavedDesign",
      default: null,
    }, // set only by the server on reorders
  },
  { timestamps: true },
);

module.exports = mongoose.model("SavedDesign", savedDesignSchema);

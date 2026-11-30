const mongoose = require("mongoose");
const { Schema } = mongoose;

const printFileSchema = new Schema(
  {
    order: {
      type: Schema.Types.ObjectId,
      ref: "Order",
      required: true,
      index: true,
    },
    proof: { type: Schema.Types.ObjectId, ref: "Proof", required: true },
    proofVersion: Number,
    kind: { type: String, enum: ["print", "merge"], required: true },
    // format: { type: String, enum: ["pdf", "png", "csv"], required: true },
    format: {
      type: String,
      enum: ["pdf", "png", "csv", "svg", "ai"],
      required: true,
    },
    row: Number, // CSV row number for merge files
    filename: { type: String, required: true },
    path: { type: String, required: true }, // OrderID/print/OrderID_ProductType_Date_Output.pdf
    fileId: { type: Schema.Types.ObjectId, required: true }, // GridFS id
    size: Number,
    mime: String,
    meta: Schema.Types.Mixed, // dpi, pixels, bleed
  },
  { timestamps: true },
);

module.exports = mongoose.model("PrintFile", printFileSchema);

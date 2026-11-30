const mongoose = require("mongoose");

const DIVISIONS = [
  "labels-stickers",
  "race-numbers",
  "mtb-boards",
  "stamps",
  "trophies",
  "laser-cut",
];

const materialSchema = new mongoose.Schema(
  { key: String, label: String, multiplier: { type: Number, default: 1 } },
  { _id: false },
);
const tierSchema = new mongoose.Schema(
  { minQty: Number, percent: Number },
  { _id: false },
);

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    division: { type: String, enum: DIVISIONS, required: true }, // new products can join a division later
    description: String,
    active: { type: Boolean, default: true },

    // price (rupees, ex-GST) = (basePrice + areaCm2 * ratePerCm2) * material multiplier
    basePrice: { type: Number, required: true },
    ratePerCm2: { type: Number, default: 0 },

    // Dynamic sizing (mm): configured, not pre-listed
    size: {
      minWidth: Number,
      maxWidth: Number,
      defaultWidth: Number,
      minHeight: Number,
      maxHeight: Number,
      defaultHeight: Number,
    },
    materials: [materialSchema],

    minQty: { type: Number, default: 1 },
    maxQty: { type: Number, default: 10000 },
    discountTiers: [tierSchema], // e.g. { minQty: 100, percent: 10 }

    // Used later by the print-file engine
    print: {
      bleedMm: { type: Number, default: 3 },
      dpi: { type: Number, default: 300 },
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Product", productSchema);
module.exports.DIVISIONS = DIVISIONS;

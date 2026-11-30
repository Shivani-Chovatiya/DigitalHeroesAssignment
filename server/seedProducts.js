require("dotenv").config();
const connectDB = require("./config/db");
const Product = require("./models/Product");

const tiers100 = [
  { minQty: 100, percent: 10 },
  { minQty: 500, percent: 20 },
  { minQty: 1000, percent: 30 },
];

const products = [
  {
    name: "Labels & Stickers",
    slug: "labels-stickers",
    division: "labels-stickers",
    description: "Custom-cut labels and stickers in any size.",
    basePrice: 2,
    ratePerCm2: 0.05,
    size: {
      minWidth: 20,
      maxWidth: 300,
      defaultWidth: 50,
      minHeight: 20,
      maxHeight: 300,
      defaultHeight: 50,
    },
    materials: [
      { key: "paper", label: "Gloss paper", multiplier: 1 },
      { key: "vinyl", label: "Waterproof vinyl", multiplier: 1.4 },
      { key: "holo", label: "Holographic", multiplier: 2 },
    ],
    minQty: 25,
    maxQty: 10000,
    discountTiers: tiers100,
    print: { bleedMm: 3, dpi: 300 },
  },
  {
    name: "Race & Event Numbers",
    slug: "race-numbers",
    division: "race-numbers",
    description: "Bib numbers, with bulk numbering from a CSV.",
    basePrice: 3,
    ratePerCm2: 0.03,
    size: {
      minWidth: 100,
      maxWidth: 250,
      defaultWidth: 180,
      minHeight: 80,
      maxHeight: 200,
      defaultHeight: 140,
    },
    materials: [
      { key: "paper", label: "Tear-proof paper", multiplier: 0.8 },
      { key: "tyvek", label: "Tyvek", multiplier: 1 },
      { key: "synthetic", label: "Waterproof synthetic", multiplier: 1.3 },
    ],
    minQty: 10,
    maxQty: 5000,
    discountTiers: [
      { minQty: 100, percent: 8 },
      { minQty: 500, percent: 15 },
    ],
    print: { bleedMm: 3, dpi: 300 },
  },
  {
    name: "MTB Boards",
    slug: "mtb-boards",
    division: "mtb-boards",
    description: "Rigid number boards for mountain bikes.",
    basePrice: 40,
    ratePerCm2: 0.12,
    size: {
      minWidth: 150,
      maxWidth: 300,
      defaultWidth: 200,
      minHeight: 120,
      maxHeight: 250,
      defaultHeight: 160,
    },
    materials: [
      { key: "corrugated", label: "Corrugated plastic", multiplier: 1 },
      { key: "pvc", label: "Foam PVC", multiplier: 1.5 },
    ],
    minQty: 1,
    maxQty: 500,
    discountTiers: [
      { minQty: 100, percent: 10 },
      { minQty: 250, percent: 18 },
    ],
    print: { bleedMm: 5, dpi: 150 },
  },
  {
    name: "Stamps",
    slug: "stamps",
    division: "stamps",
    description: "Crisp custom stamps for business and craft.",
    basePrice: 150,
    ratePerCm2: 0.8,
    size: {
      minWidth: 10,
      maxWidth: 100,
      defaultWidth: 40,
      minHeight: 10,
      maxHeight: 80,
      defaultHeight: 20,
    },
    materials: [
      { key: "self-inking", label: "Self-inking", multiplier: 1 },
      { key: "pre-inked", label: "Pre-inked", multiplier: 1.3 },
      { key: "wooden", label: "Wooden handle", multiplier: 0.9 },
    ],
    minQty: 1,
    maxQty: 200,
    discountTiers: [
      { minQty: 25, percent: 5 },
      { minQty: 100, percent: 12 },
    ],
    print: { bleedMm: 0, dpi: 600 },
  },
  {
    name: "Trophies",
    slug: "trophies",
    division: "trophies",
    description: "Engraved awards for every podium.",
    basePrice: 300,
    ratePerCm2: 0.4,
    size: {
      minWidth: 50,
      maxWidth: 200,
      defaultWidth: 100,
      minHeight: 100,
      maxHeight: 400,
      defaultHeight: 200,
    },
    materials: [
      { key: "acrylic", label: "Acrylic", multiplier: 1 },
      { key: "wood", label: "Wood", multiplier: 1.2 },
      { key: "metal", label: "Metal", multiplier: 1.8 },
      { key: "crystal", label: "Crystal", multiplier: 2.5 },
    ],
    minQty: 1,
    maxQty: 200,
    discountTiers: [
      { minQty: 20, percent: 8 },
      { minQty: 50, percent: 15 },
    ],
    print: { bleedMm: 2, dpi: 300 },
  },
  {
    name: "Laser-cut Work",
    slug: "laser-cut",
    division: "laser-cut",
    description: "Precision laser-cut shapes in wood and acrylic.",
    basePrice: 25,
    ratePerCm2: 0.15,
    size: {
      minWidth: 20,
      maxWidth: 600,
      defaultWidth: 100,
      minHeight: 20,
      maxHeight: 600,
      defaultHeight: 100,
    },
    materials: [
      { key: "mdf", label: "MDF 3mm", multiplier: 0.9 },
      { key: "plywood", label: "Plywood 3mm", multiplier: 1 },
      { key: "acrylic", label: "Acrylic 3mm", multiplier: 1.5 },
      { key: "bamboo", label: "Bamboo", multiplier: 1.7 },
    ],
    minQty: 1,
    maxQty: 1000,
    discountTiers: tiers100,
    print: { bleedMm: 0, dpi: 300 },
  },
];

(async () => {
  await connectDB();
  await Product.deleteMany({});
  await Product.insertMany(products);
  console.log(`Seeded ${products.length} products`);
  process.exit(0);
})();

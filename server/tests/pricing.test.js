const assert = require("node:assert");
const { calculatePrice } = require("../utils/pricing");

const product = {
  basePrice: 2,
  ratePerCm2: 0.05,
  size: { minWidth: 20, maxWidth: 300, minHeight: 20, maxHeight: 300 },
  materials: [{ key: "paper", label: "Paper", multiplier: 1 }],
  minQty: 25,
  maxQty: 10000,
  discountTiers: [{ minQty: 100, percent: 10 }],
};

// 50x50mm = 25 cm2 -> 2 + 1.25 = Rs 3.25 -> 325 paise
const q100 = calculatePrice(product, {
  width: 50,
  height: 50,
  material: "paper",
  quantity: 100,
});
assert.strictEqual(q100.unitPrice, 325);
assert.strictEqual(q100.discountPercent, 10);
assert.strictEqual(q100.net, 29250);
assert.strictEqual(q100.total, 34515); // 29250 + 18% GST

const q99 = calculatePrice(product, {
  width: 50,
  height: 50,
  material: "paper",
  quantity: 99,
});
assert.strictEqual(q99.discountPercent, 0);
assert.strictEqual(q99.nextTier.moreNeeded, 1);

assert.throws(() =>
  calculatePrice(product, {
    width: 5,
    height: 50,
    material: "paper",
    quantity: 100,
  }),
);
assert.throws(() =>
  calculatePrice(product, {
    width: 50,
    height: 50,
    material: "gold",
    quantity: 100,
  }),
);

console.log("Pricing tests passed");

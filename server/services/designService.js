const Order = require("../models/Order");
const Proof = require("../models/Proof");

const OPEN_CHECKOUT_MS = 25 * 3600 * 1000; // a Stripe session stays payable for up to 24 hours

/**
 * Designs that must NOT be deleted: anything a paid order or a proof depends on,
 * or a checkout that could still be paid. This keeps "approved = printed" true.
 */
exports.lockedDesignIds = async (ids) => {
  const [orders, proofs] = await Promise.all([
    Order.find({
      "items.design": { $in: ids },
      $or: [
        { paymentStatus: "paid" },
        { createdAt: { $gt: new Date(Date.now() - OPEN_CHECKOUT_MS) } },
      ],
    })
      .select("items.design")
      .lean(),
    Proof.find({ design: { $in: ids } })
      .select("design")
      .lean(),
  ]);
  const locked = new Set();
  orders.forEach((o) => o.items.forEach((i) => locked.add(String(i.design))));
  proofs.forEach((p) => locked.add(String(p.design)));
  return locked;
};

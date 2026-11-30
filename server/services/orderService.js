const Order = require("../models/Order");
const { issueProof, carryOverApproval } = require("./proofService");
const notify = require("./notifications");

// Idempotent: the webhook and the success page can both call it and the order is only marked once
async function markOrderPaid(orderId, session) {
  if (!orderId || session.payment_status !== "paid") return null;

  const order = await Order.findById(orderId);
  if (!order) return null;

  // Safety check: what Stripe charged must match what we calculated
  if (session.amount_total !== order.totals.total) {
    console.error(
      `Amount mismatch on ${order.orderNumber}: Stripe ${session.amount_total} vs ${order.totals.total}`,
    );
    return null;
  }

  const updated = await Order.findOneAndUpdate(
    { _id: orderId, paymentStatus: { $ne: "paid" } },
    {
      $set: {
        paymentStatus: "paid",
        status: "order",
        paidAt: new Date(),
        stripePaymentIntentId: session.payment_intent,
        invoice: { number: `INV-${order.orderNumber}`, issuedAt: new Date() },
      },
      $push: { statusHistory: { status: "order", note: "Payment received" } },
    },
    { new: true },
  );

  // updated === null means it was already paid; return the existing record
  // (a confirmation email hook can go here later: only runs once, when `updated` is set)
  //   if (updated) {
  //     try {
  //       await issueProof(updated, updated.items[0].design, {
  //         by: "system",
  //         note: "Your design, as you saved it",
  //       });
  //     } catch (err) {
  //       console.error("Could not issue first proof:", err.message); // payment confirmation must never fail because of this
  //     }
  //   }
  if (updated) {
    try {
      if (updated.carriedProof) await carryOverApproval(updated);
      else
        await issueProof(updated, updated.items[0].design, {
          by: "system",
          note: "Your design, as you saved it",
        });
    } catch (err) {
      console.error("Could not issue first proof:", err.message); // payment confirmation must never fail because of this
    }
    notify.orderPaid(updated);
  }
  return updated || order;
}

async function markOrderUnpaid(orderId, paymentStatus) {
  if (!orderId) return;
  await Order.updateOne(
    { _id: orderId, paymentStatus: "unpaid" },
    { $set: { paymentStatus } },
  );
}

module.exports = { markOrderPaid, markOrderUnpaid };

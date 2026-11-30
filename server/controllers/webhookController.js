const payment = require("../services/payment");
const { markOrderPaid, markOrderUnpaid } = require("../services/orderService");

exports.stripeWebhook = async (req, res) => {
  let event;
  try {
    // req.body is the RAW buffer here; Stripe signs the exact bytes
    event = payment.constructEvent(req.body, req.headers["stripe-signature"]);
  } catch (err) {
    return res.status(400).send(`Webhook error: ${err.message}`);
  }

  try {
    const session = event.data.object;
    const orderId = session.metadata?.orderId;

    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
        await markOrderPaid(orderId, session);
        break;
      case "checkout.session.async_payment_failed":
        await markOrderUnpaid(orderId, "failed");
        break;
      case "checkout.session.expired":
        await markOrderUnpaid(orderId, "expired");
        break;
    }
    res.json({ received: true });
  } catch (err) {
    console.error("Webhook handler failed:", err);
    res.status(500).end(); // Stripe will retry
  }
};

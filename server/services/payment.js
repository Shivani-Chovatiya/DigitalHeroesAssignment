const Stripe = require("stripe");

let stripe;
const client = () => (stripe ||= new Stripe(process.env.STRIPE_SECRET_KEY));

exports.createCheckoutSession = ({ order, item, pricing, email }) => {
  const lineItems = [
    {
      quantity: 1,
      price_data: {
        currency: "inr",
        unit_amount: pricing.net, // paise, after volume discount, before GST
        product_data: {
          name: `${item.productName} × ${pricing.quantity}`,
          description:
            `${item.config.width}×${item.config.height} mm · ${item.config.materialLabel}` +
            (pricing.discountPercent
              ? ` · ${pricing.discountPercent}% volume discount`
              : ""),
        },
      },
    },
  ];
  if (pricing.gst > 0) {
    lineItems.push({
      quantity: 1,
      price_data: {
        currency: "inr",
        unit_amount: pricing.gst,
        product_data: { name: `GST (${pricing.gstRate}%)` },
      },
    });
  }

  return client().checkout.sessions.create({
    mode: "payment",
    customer_email: email,
    client_reference_id: String(order._id),
    metadata: { orderId: String(order._id) },
    line_items: lineItems,
    success_url: `${process.env.CLIENT_URL}/order/success?order=${order._id}`,
    // cancel_url: `${process.env.CLIENT_URL}/order/cancelled?design=${item.design}`,
    cancel_url: `${process.env.CLIENT_URL}/order/cancelled?design=${item.design}${order.reorderOf ? `&reorder=${order.reorderOf}` : ""}`,
  });
};

exports.retrieveSession = (id) => client().checkout.sessions.retrieve(id);

exports.constructEvent = (rawBody, signature) =>
  client().webhooks.constructEvent(
    rawBody,
    signature,
    process.env.STRIPE_WEBHOOK_SECRET,
  );

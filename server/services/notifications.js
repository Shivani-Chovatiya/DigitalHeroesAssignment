const { sendMail } = require("./email");

const clientUrl = () =>
  (process.env.CLIENT_URL || "http://localhost:5173").replace(/\/$/, "");
const money = (p) =>
  "₹" +
  (p / 100).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

// Every dynamic value is escaped, so a customer name or change note cannot inject HTML into an email
function layout({ heading, lines = [], details = [], button }) {
  const html = `<!doctype html><html><body style="margin:0;background:#f4f0e8;font-family:Arial,Helvetica,sans-serif;color:#0b0b14">
  <div style="max-width:560px;margin:0 auto;padding:24px">
    <p style="font-weight:700;font-size:20px;margin:0 0 20px">digital<span style="color:#6ba37e">.</span>heroes</p>
    <div style="background:#ffffff;border:1px solid #d9d2c3;border-radius:16px;padding:24px">
      <h1 style="font-size:22px;margin:0 0 12px">${esc(heading)}</h1>
      ${lines.map((l) => `<p style="line-height:1.5;margin:0 0 12px">${esc(l)}</p>`).join("")}
      ${
        details.length
          ? `<table style="width:100%;border-collapse:collapse;margin:12px 0">${details
              .map(
                ([k, v]) =>
                  `<tr><td style="padding:6px 0;color:#666;font-size:13px">${esc(k)}</td><td style="padding:6px 0;text-align:right;font-weight:700;font-size:13px">${esc(v)}</td></tr>`,
              )
              .join("")}</table>`
          : ""
      }
      ${button ? `<p style="margin:20px 0 0"><a href="${esc(button.url)}" style="background:#6ba37e;color:#0b0b14;text-decoration:none;font-weight:700;padding:12px 24px;border-radius:999px;display:inline-block">${esc(button.label)}</a></p>` : ""}
    </div>
    <p style="font-size:12px;color:#888;margin:16px 0 0">Digital Heroes · print platform</p>
  </div></body></html>`;
  const text = [
    heading,
    ...lines,
    ...details.map(([k, v]) => `${k}: ${v}`),
    button ? `${button.label}: ${button.url}` : "",
  ]
    .filter(Boolean)
    .join("\n");
  return { html, text };
}

const safe =
  (fn) =>
  (...args) =>
    Promise.resolve()
      .then(() => fn(...args))
      .catch((e) => console.error("Notification error:", e.message));

const jobDetails = (o) => [
  ["Order", o.orderNumber],
  ["Product", `${o.items[0].productName} × ${o.items[0].config.quantity}`],
];

exports.orderPaid = safe((order) =>
  sendMail({
    to: order.customer.email,
    subject: `Order ${order.orderNumber} confirmed`,
    ...layout({
      heading: "Payment received. Thank you!",
      lines: order.carriedProof
        ? [
            "Your reorder uses artwork you already approved, so it is cleared for production.",
          ]
        : [
            "Your first proof is ready. Please check it and approve it, or ask for changes, so we can start printing.",
          ],
      details: [
        ...jobDetails(order),
        ["Total paid", money(order.totals.total) + " incl. GST"],
      ],
      button: {
        label: order.carriedProof ? "View your order" : "Review your proof",
        url: `${clientUrl()}/orders/${order._id}/proof`,
      },
    }),
  }),
);

exports.proofReady = safe((order, proof) =>
  sendMail({
    to: order.customer.email,
    subject: `Proof v${proof.version} ready for ${order.orderNumber}`,
    ...layout({
      heading: `Proof v${proof.version} is ready`,
      lines: [
        "We have issued a new proof for your order. Please review it before we print.",
      ],
      details: jobDetails(order),
      button: {
        label: "Review your proof",
        url: `${clientUrl()}/orders/${order._id}/proof`,
      },
    }),
  }),
);

exports.proofApproved = safe(async (order, proof) => {
  await sendMail({
    to: order.customer.email,
    subject: `Proof approved for ${order.orderNumber}`,
    ...layout({
      heading: "Proof approved",
      lines: [
        `You approved version ${proof.version}. Your order is cleared for production.`,
      ],
      details: jobDetails(order),
    }),
  });
  await sendMail({
    to: process.env.ADMIN_EMAIL,
    subject: `[Approved] ${order.orderNumber} is ready for production`,
    ...layout({
      heading: "Print files unlocked",
      lines: [`${order.customer.name} approved proof v${proof.version}.`],
      details: jobDetails(order),
      button: {
        label: "Open job",
        url: `${clientUrl()}/admin/orders/${order._id}`,
      },
    }),
  });
});

exports.changesRequested = safe((order, proof, note) =>
  sendMail({
    to: process.env.ADMIN_EMAIL,
    subject: `[Changes] ${order.orderNumber} v${proof.version}`,
    ...layout({
      heading: "A customer requested changes",
      lines: [
        `${order.customer.name} asked for changes on v${proof.version}:`,
        note,
      ],
      details: jobDetails(order),
      button: {
        label: "Open job",
        url: `${clientUrl()}/admin/orders/${order._id}`,
      },
    }),
  }),
);

const STATUS_COPY = {
  production: [
    "Your order is in production",
    "Your order is now being produced.",
  ],
  completed: [
    "Your order is complete",
    "Your order is complete. Thank you for printing with us!",
  ],
};
exports.statusChanged = safe((order, status) => {
  if (!STATUS_COPY[status]) return;
  return sendMail({
    to: order.customer.email,
    subject: `${STATUS_COPY[status][0]}: ${order.orderNumber}`,
    ...layout({
      heading: STATUS_COPY[status][0],
      lines: [STATUS_COPY[status][1]],
      details: jobDetails(order),
      button: { label: "View your orders", url: `${clientUrl()}/dashboard` },
    }),
  });
});

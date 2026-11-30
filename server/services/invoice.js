const { PDFDocument, StandardFonts, rgb } = require("pdf-lib");

// Standard PDF fonts only cover Latin-1, so other characters become "?" instead of crashing
const clean = (s) => String(s ?? "").replace(/[^\x20-\x7E\u00A0-\u00FF]/g, "?");
const money = (paise) =>
  "Rs. " +
  (paise / 100).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const day = (d) =>
  new Date(d).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

async function buildInvoice(order) {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595, 842]); // A4
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.043, 0.043, 0.078),
    grey = rgb(0.4, 0.4, 0.4);
  const green = rgb(0.25, 0.48, 0.33),
    line = rgb(0.85, 0.82, 0.76);
  const L = 50,
    R = 545;

  const text = (s, x, y, o = {}) =>
    page.drawText(clean(s), {
      x,
      y,
      size: o.size || 10,
      font: o.bold ? bold : font,
      color: o.color || ink,
    });
  const right = (s, y, o = {}) => {
    const w = (o.bold ? bold : font).widthOfTextAtSize(clean(s), o.size || 10);
    text(s, (o.x || R) - w, y, o);
  };
  const rule = (y, x1 = L) =>
    page.drawLine({
      start: { x: x1, y },
      end: { x: R, y },
      thickness: 0.7,
      color: line,
    });

  const it = order.items[0];
  const t = order.totals;
  const issued = order.invoice?.issuedAt || order.paidAt || order.createdAt;

  text("digital.heroes", L, 785, { size: 22, bold: true });
  text("Custom web-to-print platform", L, 768, { size: 9, color: grey });
  right("INVOICE / RECEIPT", 785, { size: 12, bold: true, color: green });
  right(order.invoice?.number || order.orderNumber, 768);
  rule(745);

  text("BILLED TO", L, 718, { size: 8, bold: true, color: grey });
  text(order.customer.name, L, 702, { bold: true });
  text(order.customer.email, L, 688, { color: grey });
  right("ORDER", 718, { size: 8, bold: true, color: grey });
  right(order.orderNumber, 702, { bold: true });
  right(`Date: ${day(issued)}`, 688, { color: grey });

  rule(650);
  text("DESCRIPTION", L, 636, { size: 8, bold: true, color: grey });
  right("QTY", 636, { size: 8, bold: true, color: grey, x: 340 });
  right("UNIT (EX GST)", 636, { size: 8, bold: true, color: grey, x: 450 });
  right("AMOUNT", 636, { size: 8, bold: true, color: grey });
  rule(626);

  text(it.productName.slice(0, 50), L, 606, { bold: true });
  text(
    `${it.config.width} x ${it.config.height} mm, ${it.config.materialLabel}`.slice(
      0,
      70,
    ),
    L,
    592,
    { size: 9, color: grey },
  );
  right(String(it.pricing.quantity), 606, { x: 340 });
  right(money(it.pricing.unitPrice), 606, { x: 450 });
  right(money(t.subtotal), 606);
  rule(574);

  let y = 550;
  const row = (label, value, o = {}) => {
    text(label, 360, y, { color: o.color || grey });
    right(value, y, { color: o.color });
    y -= 18;
  };
  row("Subtotal", money(t.subtotal));
  if (t.discount > 0)
    row(
      `Volume discount (${it.pricing.discountPercent}%)`,
      "- " + money(t.discount),
      { color: green },
    );
  row("Net amount", money(t.net));
  row(`GST (${t.gstRate}%)`, money(t.gst));
  rule(y + 8, 360);
  y -= 8;
  text("TOTAL PAID", 360, y, { size: 12, bold: true });
  right(money(t.total), y, { size: 12, bold: true });
  y -= 44;

  text(
    `Paid on ${day(order.paidAt || issued)} online via Stripe. Reference: ${order.orderNumber}`,
    L,
    y,
    { size: 9, color: grey },
  );
  text(
    "Prices include GST at the rate shown. This is a computer-generated document.",
    L,
    60,
    { size: 8, color: grey },
  );

  return Buffer.from(await pdf.save());
}

module.exports = { buildInvoice };

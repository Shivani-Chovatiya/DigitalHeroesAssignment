const Order = require("../models/Order");
const asyncHandler = require("../utils/asyncHandler");
const { toCsv } = require("../utils/csv");

const TZ = "Asia/Kolkata";
const ymd = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d); // 2026-11-29
const dmy = (d) => new Intl.DateTimeFormat("en-GB", { timeZone: TZ }).format(d); // 29/11/2026
const STAGES = ["order", "artwork", "proof", "production", "completed"];

exports.summary = asyncHandler(async (req, res) => {
  const days = [7, 30, 90].includes(Number(req.query.days))
    ? Number(req.query.days)
    : 30;
  const since = new Date(Date.now() - days * 86400000);
  const match = { paymentStatus: "paid", paidAt: { $gte: since } };

  const [totals, byDivision, daily, pipeline, ready] = await Promise.all([
    Order.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          orders: { $sum: 1 },
          revenue: { $sum: "$totals.total" },
          net: { $sum: "$totals.net" },
          gst: { $sum: "$totals.gst" },
          discount: { $sum: "$totals.discount" },
        },
      },
    ]),
    Order.aggregate([
      { $match: match },
      { $unwind: "$items" },
      {
        $group: {
          _id: "$items.division",
          orders: { $sum: 1 },
          units: { $sum: "$items.config.quantity" },
          revenue: { $sum: "$items.pricing.total" },
        },
      },
      { $sort: { revenue: -1 } },
    ]),
    Order.aggregate([
      { $match: match },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m-%d",
              date: "$paidAt",
              timezone: TZ,
            },
          },
          orders: { $sum: 1 },
          revenue: { $sum: "$totals.total" },
        },
      },
    ]),
    Order.aggregate([
      { $match: { paymentStatus: "paid" } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    Order.countDocuments({
      paymentStatus: "paid",
      printUnlocked: true,
      status: { $ne: "completed" },
    }),
  ]);

  // One row per day, including days with no sales, so the chart has no gaps
  const byDay = new Map(daily.map((d) => [d._id, d]));
  const series = [];
  for (let i = days - 1; i >= 0; i--) {
    const key = ymd(new Date(Date.now() - i * 86400000));
    series.push({
      date: key,
      orders: byDay.get(key)?.orders || 0,
      revenue: byDay.get(key)?.revenue || 0,
    });
  }

  const t = totals[0] || { orders: 0, revenue: 0, net: 0, gst: 0, discount: 0 };
  const counts = new Map(pipeline.map((p) => [p._id, p.count]));

  res.json({
    days,
    totals: {
      orders: t.orders,
      revenue: t.revenue,
      net: t.net,
      gst: t.gst,
      discount: t.discount,
      avgOrder: t.orders ? Math.round(t.revenue / t.orders) : 0,
      readyForProduction: ready,
    },
    byDivision: byDivision.map((d) => ({
      division: d._id,
      orders: d.orders,
      units: d.units,
      revenue: d.revenue,
    })),
    pipeline: STAGES.map((s) => ({ status: s, count: counts.get(s) || 0 })),
    series,
  });
});

// Xero-ready sales invoice CSV (one line per order item)
const ACCOUNT = process.env.XERO_ACCOUNT_CODE || "200";
const TAX = process.env.XERO_TAX_TYPE || "GST on Income";
const HEADERS = [
  "*ContactName",
  "EmailAddress",
  "*InvoiceNumber",
  "Reference",
  "*InvoiceDate",
  "*DueDate",
  "InventoryItemCode",
  "Description",
  "*Quantity",
  "*UnitAmount",
  "Discount",
  "*AccountCode",
  "*TaxType",
  "TrackingName1",
  "TrackingOption1",
  "Currency",
];

exports.exportCsv = asyncHandler(async (req, res) => {
  const re = /^\d{4}-\d{2}-\d{2}$/;
  const { from, to } = req.query;
  if (!re.test(from || "") || !re.test(to || ""))
    return res
      .status(400)
      .json({ message: "from and to must be dates like 2026-11-29" });

  const start = new Date(`${from}T00:00:00+05:30`);
  const end = new Date(`${to}T23:59:59.999+05:30`);
  if (isNaN(start) || isNaN(end) || start > end)
    return res.status(400).json({ message: "Invalid date range" });
  if (end - start > 366 * 86400000)
    return res.status(400).json({ message: "Range cannot exceed one year" });

  const orders = await Order.find({
    paymentStatus: "paid",
    paidAt: { $gte: start, $lte: end },
  })
    .sort("paidAt")
    .lean();

  const rows = orders.flatMap((o) =>
    o.items.map((it) => [
      o.customer.name,
      o.customer.email,
      o.invoice?.number || o.orderNumber,
      o.orderNumber,
      dmy(o.paidAt),
      dmy(o.paidAt), // paid upfront, so due date = invoice date
      it.productSlug,
      `${it.productName} ${it.config.width}x${it.config.height}mm ${it.config.materialLabel}`,
      String(it.pricing.quantity),
      (it.pricing.unitPrice / 100).toFixed(2), // ex-GST unit price, in rupees
      it.pricing.discountPercent ? String(it.pricing.discountPercent) : "",
      ACCOUNT,
      TAX,
      "Division",
      it.division,
      o.totals.currency,
    ]),
  );

  res.set({
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="xero-sales-${from}_${to}.csv"`,
  });
  res.send(toCsv(HEADERS, rows));
});

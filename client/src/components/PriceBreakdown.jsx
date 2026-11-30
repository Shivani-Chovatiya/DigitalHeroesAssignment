import { formatPaise } from "../lib/format";

export default function PriceBreakdown({ quote }) {
  const Row = ({ label, value, strong, accent }) => (
    <div
      className={`flex justify-between py-2 ${strong ? "border-t border-line font-display text-xl font-bold" : "text-sm"} ${accent ? "text-accent-dark" : ""}`}
    >
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
  return (
    <div>
      <Row
        label={`Subtotal (${quote.quantity} × ${formatPaise(quote.unitPrice)})`}
        value={formatPaise(quote.subtotal)}
      />
      {quote.discount > 0 && (
        <Row
          label={`Volume discount (${quote.discountPercent}%)`}
          value={`− ${formatPaise(quote.discount)}`}
          accent
        />
      )}
      <Row label={`GST (${quote.gstRate}%)`} value={formatPaise(quote.gst)} />
      <Row label="Total" value={formatPaise(quote.total)} strong />
    </div>
  );
}

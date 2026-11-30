import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, Clock } from "lucide-react";
import api from "../lib/api";
import Button from "../components/ui/Button";
import { formatPaise } from "../lib/format";

export default function OrderSuccess() {
  const [params] = useSearchParams();
  const id = params.get("order");
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!id) return setError("Missing order reference");
    api
      .post(`/orders/${id}/confirm`)
      .then(({ data }) => setOrder(data))
      .catch((err) =>
        setError(err.response?.data?.message || "Could not load your order"),
      );
  }, [id, attempt]);

  if (error) return <p className="p-10 text-center text-red-600">{error}</p>;
  if (!order)
    return (
      <p className="p-10 text-center font-mono">Confirming your payment…</p>
    );

  const paid = order.paymentStatus === "paid";
  const Icon = paid ? CheckCircle2 : Clock;

  return (
    <section className="mx-auto max-w-xl px-4 py-20 text-center">
      <Icon className="mx-auto text-accent-dark" size={56} />
      <h1 className="mt-6 font-display text-4xl font-bold">
        {paid ? "Payment" : "Almost"}{" "}
        <span className="font-serif italic font-normal text-accent">
          {paid ? "received." : "there."}
        </span>
      </h1>
      <p className="mt-4 text-ink/70">
        {paid
          ? "Your order is in. Next you'll receive a proof to approve before we print."
          : "Stripe hasn't confirmed this payment yet. Give it a few seconds."}
      </p>

      <div className="mt-8 rounded-2xl border border-line bg-white/60 p-5 text-left font-mono text-sm space-y-1">
        <p>
          Order: <b>{order.orderNumber}</b>
        </p>
        <p>
          Total: <b>{formatPaise(order.totals.total)}</b> incl. GST
        </p>
        <p>
          Status: <b>{paid ? "Paid · " + order.status : "Awaiting payment"}</b>
        </p>
      </div>

      <div className="mt-8 flex justify-center gap-3">
        {!paid && (
          <Button
            type="button"
            className="cursor-pointer"
            onClick={() => setAttempt(attempt + 1)}
          >
            Check again
          </Button>
        )}
        <Button to="/dashboard" variant={paid ? "primary" : "outline"}>
          Go to dashboard
        </Button>
        {paid && (
          <Button to={`/orders/${order._id}/proof`}>Review your proof</Button>
        )}
      </div>
    </section>
  );
}

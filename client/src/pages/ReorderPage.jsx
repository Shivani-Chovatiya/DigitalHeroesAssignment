import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Loader2 } from "lucide-react";
import api from "../lib/api";
import useDebounce from "../hooks/useDebounce";
import Button from "../components/ui/Button";
import Input from "../components/ui/Input";
import DesignThumb from "../components/DesignThumb";
import PriceBreakdown from "../components/PriceBreakdown";

export default function ReorderPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState(null);
  const [product, setProduct] = useState(null);
  const [qty, setQty] = useState("");
  const [quote, setQuote] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const debounced = useDebounce(qty, 300);

  useEffect(() => {
    (async () => {
      try {
        const { data: o } = await api.get(`/orders/${id}`);
        if (!o.approvedProof)
          return setError("This order has no approved artwork to reuse yet");
        const { data: p } = await api.get(
          `/products/${o.items[0].productSlug}`,
        );
        setOrder(o);
        setProduct(p);
        setQty(o.items[0].config.quantity);
      } catch (err) {
        setError(err.response?.data?.message || "Could not load this order");
      }
    })();
  }, [id]);

  useEffect(() => {
    if (!order || debounced === "") return;
    const it = order.items[0];
    api
      .post(`/products/${it.productSlug}/price`, {
        width: it.config.width,
        height: it.config.height,
        material: it.config.material,
        quantity: Number(debounced),
      })
      .then((r) => {
        setQuote(r.data);
        setError("");
      })
      .catch((err) => {
        setQuote(null);
        setError(err.response?.data?.message || "Invalid quantity");
      });
  }, [debounced, order]);

  const go = async () => {
    setBusy(true);
    try {
      const { data } = await api.post(`/orders/${id}/reorder`, {
        quantity: Number(qty),
      });
      navigate(`/checkout/${data.designId}?reorder=${id}`);
    } catch (err) {
      setError(err.response?.data?.message || "Could not start the reorder");
      setBusy(false);
    }
  };

  if (!order || !product)
    return error ? (
      <p className="p-10 text-center font-mono">{error || "Loading…"}</p>
    ) : (
      <Loader2 size={24} className="mx-auto animate-spin text-accent-dark" />
    );
  const it = order.items[0];

  return (
    <section className="mx-auto max-w-4xl px-4 py-12">
      <Link
        to="/dashboard"
        className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider hover:text-accent-dark"
      >
        <ArrowLeft size={14} /> Dashboard
      </Link>
      <p className="mt-6 font-mono text-xs tracking-[0.2em] uppercase text-accent-dark">
        § Reorder · {order.orderNumber}
      </p>
      <h1 className="font-display text-4xl font-bold">
        Order it{" "}
        <span className="font-serif italic font-normal text-accent">
          again.
        </span>
      </h1>

      <div className="mt-8 grid gap-8 md:grid-cols-2">
        <div className="rounded-2xl border border-line bg-white/60 p-5">
          <DesignThumb id={it.design} alt="Approved artwork" />
          <p className="mt-4 font-display text-xl font-bold">
            {it.productName}
          </p>
          <p className="text-sm text-ink/70">
            {it.config.width} × {it.config.height} mm ·{" "}
            {it.config.materialLabel}
          </p>
          <p className="mt-2 font-mono text-xs text-accent-dark">
            Approved artwork is reused, so no new proof is needed.
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-white/60 p-5 self-start space-y-4">
          <Input
            label={`Quantity (${product.minQty}–${product.maxQty})`}
            type="number"
            min={product.minQty}
            max={product.maxQty}
            value={qty}
            onChange={(e) => setQty(e.target.value)}
          />
          {quote && <PriceBreakdown quote={quote} />}
          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}
          <Button
            type="button"
            className="cursor-pointer w-full"
            disabled={!quote || busy}
            onClick={go}
          >
            {busy ? "Please wait…" : "Continue to checkout"}
          </Button>
        </div>
      </div>
    </section>
  );
}

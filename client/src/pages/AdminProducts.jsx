import { useEffect, useState } from "react";
import api from "../lib/api";
import { divisions } from "../data/divisions";
import { toast } from "../lib/alert";
import AdminNav from "../components/AdminNav";
import Button from "../components/ui/Button";
import Input from "../components/ui/Input";
import { Loader2 } from "lucide-react";

const tiersToText = (t) => t.map((x) => `${x.minQty}:${x.percent}`).join(", ");
const textToTiers = (s) =>
  s
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => {
      const [minQty, percent] = x.split(":").map(Number);
      return { minQty, percent };
    });
const init = (p) => ({
  basePrice: p.basePrice,
  ratePerCm2: p.ratePerCm2,
  minQty: p.minQty,
  maxQty: p.maxQty,
  active: p.active,
  tiers: tiersToText(p.discountTiers),
  mult: Object.fromEntries(p.materials.map((m) => [m.key, m.multiplier])),
});

function ProductCard({ product, onSaved }) {
  const [f, setF] = useState(() => init(product));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const save = async () => {
    setBusy(true);
    setErr("");
    try {
      const { data } = await api.patch(`/admin/products/${product._id}`, {
        basePrice: f.basePrice,
        ratePerCm2: f.ratePerCm2,
        minQty: f.minQty,
        maxQty: f.maxQty,
        active: f.active,
        discountTiers: textToTiers(f.tiers),
        materialMultipliers: f.mult,
      });
      onSaved(data);
      setF(init(data));
      toast("success", `${data.name} updated`);
    } catch (e) {
      setErr(e.response?.data?.message || "Could not save");
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="rounded-2xl border border-line bg-white/60 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-display text-xl font-bold">{product.name}</p>
          <p className="font-mono text-xs text-ink/60">
            {divisions.find((d) => d.slug === product.division)?.name}
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={f.active}
            onChange={(e) => setF({ ...f, active: e.target.checked })}
            className="h-4 w-4 accent-[#6ba37e]"
          />
          Visible in shop
        </label>
      </div>

      <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Input
          label="Base price (₹)"
          type="number"
          step="0.01"
          min="0"
          value={f.basePrice}
          onChange={on("basePrice")}
        />
        <Input
          label="Rate per cm² (₹)"
          type="number"
          step="0.01"
          min="0"
          value={f.ratePerCm2}
          onChange={on("ratePerCm2")}
        />
        <Input
          label="Min quantity"
          type="number"
          min="1"
          value={f.minQty}
          onChange={on("minQty")}
        />
        <Input
          label="Max quantity"
          type="number"
          min="1"
          value={f.maxQty}
          onChange={on("maxQty")}
        />
      </div>

      <div className="mt-4">
        <Input
          label="Volume discounts (quantity:percent, comma separated)"
          value={f.tiers}
          onChange={on("tiers")}
          placeholder="100:10, 500:20"
        />
      </div>

      <p className="mt-4 font-mono text-xs uppercase tracking-wider text-ink/70">
        Material price multipliers
      </p>
      <div className="mt-2 grid grid-cols-2 lg:grid-cols-4 gap-4">
        {product.materials.map((m) => (
          <Input
            key={m.key}
            label={m.label}
            type="number"
            step="0.05"
            min="0.05"
            value={f.mult[m.key]}
            onChange={(e) =>
              setF({ ...f, mult: { ...f.mult, [m.key]: e.target.value } })
            }
          />
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-4">
        <Button
          type="button"
          className="cursor-pointer"
          disabled={busy}
          onClick={save}
        >
          {busy ? "Saving…" : "Save changes"}
        </Button>
        {err && (
          <p role="alert" className="text-sm text-red-600">
            {err}
          </p>
        )}
        <p className="font-mono text-xs text-ink/50">
          New prices apply to new quotes. Existing orders keep their own price.
        </p>
      </div>
    </li>
  );
}

export default function AdminProducts() {
  const [products, setProducts] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/admin/products")
      .then((r) => setProducts(r.data))
      .catch(() => setError("Could not load products"));
  }, []);

  return (
    <section className="mx-auto max-w-6xl px-4 py-12">
      <AdminNav />
      <p className="font-mono text-xs tracking-[0.2em] uppercase text-accent-dark">
        § Admin · Products
      </p>
      <h1 className="font-display text-3xl sm:text-4xl font-bold">
        Prices & discounts
      </h1>
      {error && (
        <p role="alert" className="mt-4 text-red-600">
          {error}
        </p>
      )}
      {!products ? (
        <Loader2 size={24} className="mx-auto animate-spin text-accent-dark" />
      ) : (
        <ul className="mt-6 space-y-4">
          {products.map((p) => (
            <ProductCard
              key={p._id}
              product={p}
              onSaved={(n) =>
                setProducts((list) =>
                  list.map((x) => (x._id === n._id ? n : x)),
                )
              }
            />
          ))}
        </ul>
      )}
    </section>
  );
}

import { useCallback, useEffect, useState } from "react";
import { Loader2, Lock, LockOpen } from "lucide-react";
import api from "../lib/api";
import { formatPaise } from "../lib/format";
import Input from "../components/ui/Input";
import { Link } from "react-router-dom";
import AdminNav from "../components/AdminNav";

const STATUSES = ["order", "artwork", "proof", "production", "completed"];

export default function Admin() {
  const [orders, setOrders] = useState(null);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => {
    api
      .get("/admin/orders", { params: { q, status } })
      .then((r) => setOrders(r.data));
  }, [q, status]);
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  // const run = async (fn) => {
  //   setMsg("");
  //   try {
  //     await fn();
  //   } catch (err) {
  //     setMsg(err.response?.data?.message || "Failed");
  //   }
  //   load();
  // };
  const run = async (fn) => {
    if (busy) return;
    setBusy(true);
    setMsg("");
    try {
      await fn();
    } catch (err) {
      setMsg(err.response?.data?.message || "Failed");
    }
    setBusy(false);
    load();
  };
  return (
    <section className="mx-auto max-w-6xl px-4 py-12">
      <AdminNav />
      <p className="font-mono text-xs tracking-[0.2em] uppercase text-accent-dark">
        § Admin · Production
      </p>
      <h1 className="font-display text-4xl font-bold">Job pipeline</h1>

      <div className="mt-6 grid gap-4 sm:grid-cols-[1fr_200px]">
        <Input
          label="Search order, name or email"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <label className="block">
          <span className="font-mono text-xs uppercase tracking-wider text-ink/70">
            Status
          </span>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="mt-1 w-full min-h-11 rounded-xl border border-line bg-white px-4"
          >
            <option value="">All</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      </div>

      {msg && (
        <p
          className="mt-4 rounded-xl bg-red-50 border border-red-200 p-3 text-sm text-red-700"
          role="alert"
        >
          {msg}
        </p>
      )}

      <div className="mt-6 overflow-x-auto rounded-2xl border border-line bg-white/60">
        <table className="w-full text-sm">
          <thead className="font-mono text-xs uppercase text-ink/60 text-left">
            <tr>
              <th className="p-3">Order</th>
              <th className="p-3">Customer</th>
              <th className="p-3">Job</th>
              <th className="p-3">Total</th>
              <th className="p-3">Proof</th>
              <th className="p-3">Files</th>
              <th className="p-3">Stage</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {!orders ? (
              <tr>
                <td className="p-4" colSpan={7}>
                  {/* Loading… */}
                  <Loader2
                    size={24}
                    className="mx-auto animate-spin text-accent-dark"
                  />
                </td>
              </tr>
            ) : (
              orders.map((o) => (
                <tr key={o._id}>
                  <td className="p-3 font-mono font-bold">
                    <Link
                      to={`/admin/orders/${o._id}`}
                      className="underline decoration-accent"
                    >
                      {o.orderNumber}
                    </Link>
                  </td>
                  {/* <td className="p-3 font-mono font-bold">{o.orderNumber}</td> */}
                  <td className="p-3">
                    {o.customer.name}
                    <br />
                    <span className="text-ink/50">{o.customer.email}</span>
                  </td>
                  <td className="p-3">
                    {o.items[0].productName} × {o.items[0].config.quantity}
                  </td>
                  <td className="p-3">{formatPaise(o.totals.total)}</td>
                  <td className="p-3">
                    {o.proofCount === 0 ? (
                      <button
                        className="underline text-accent-dark cursor-pointer"
                        onClick={() =>
                          run(() =>
                            api.post(`/admin/orders/${o._id}/proofs`, {}),
                          )
                        }
                      >
                        Issue proof
                      </button>
                    ) : (
                      <span className="font-mono text-xs">
                        v{o.proofCount} · {o.latestProofStatus}
                      </span>
                    )}
                  </td>
                  <td className="p-3">
                    {/* {o.printUnlocked ? (
                      <span className="inline-flex items-center gap-1 text-accent-dark">
                        <LockOpen size={14} /> Unlocked
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-ink/50">
                        <Lock size={14} /> Locked
                      </span>
                    )} */}
                    {o.printUnlocked ? (
                      <Link
                        to={`/admin/orders/${o._id}`}
                        className="inline-flex items-center gap-1 text-accent-dark underline"
                      >
                        <LockOpen size={14} /> Open files
                      </Link>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-ink/50">
                        <Lock size={14} /> Locked
                      </span>
                    )}
                  </td>
                  <td className="p-3">
                    <select
                      value={o.status}
                      onChange={(e) =>
                        run(() =>
                          api.patch(`/admin/orders/${o._id}/status`, {
                            status: e.target.value,
                          }),
                        )
                      }
                      className="min-h-10 rounded-lg border border-line bg-white px-2"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

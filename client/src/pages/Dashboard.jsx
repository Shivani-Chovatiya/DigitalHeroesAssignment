// import { useEffect, useState } from "react";
// import { Link } from "react-router-dom";
// import api from "../lib/api";
// import { useAuth } from "../context/AuthContext";
// import { formatPaise, formatDate } from "../lib/format";
// import StatusStepper from "../components/StatusStepper";
// import Button from "../components/ui/Button";

// export default function Dashboard() {
//   const { user } = useAuth();
//   const [orders, setOrders] = useState(null);

//   useEffect(() => {
//     api
//       .get("/orders")
//       .then((r) => setOrders(r.data))
//       .catch(() => setOrders([]));
//   }, []);

//   return (
//     <section className="mx-auto max-w-6xl px-4 py-12">
//       <p className="font-mono text-xs tracking-[0.2em] uppercase text-accent-dark">
//         § Dashboard
//       </p>
//       <h1 className="font-display text-4xl font-bold">Hi {user.name}</h1>

//       <h2 className="mt-10 font-display text-2xl font-bold">Your orders</h2>
//       {!orders ? (
//         <p className="mt-4 font-mono">Loading…</p>
//       ) : orders.length === 0 ? (
//         <p className="mt-4 text-ink/70">
//           No orders yet.{" "}
//           <Link to="/products" className="underline text-accent-dark">
//             Start one
//           </Link>
//           .
//         </p>
//       ) : (
//         <ul className="mt-4 space-y-3">
//           {orders.map((o) => (
//             <li
//               key={o._id}
//               className="rounded-2xl border border-line bg-white/60 p-5 flex flex-wrap items-center justify-between gap-4"
//             >
//               <div>
//                 <p className="font-mono text-sm font-bold">{o.orderNumber}</p>
//                 <p className="text-sm text-ink/70">
//                   {o.items[0].productName} × {o.items[0].config.quantity} ·{" "}
//                   {formatPaise(o.totals.total)}
//                 </p>
//                 <p className="font-mono text-xs text-ink/50">
//                   {formatDate(o.createdAt)}
//                 </p>
//                 <div className="mt-3">
//                   <StatusStepper status={o.status} />
//                 </div>
//               </div>
//               <Button to={`/orders/${o._id}/proof`} variant="dark">
//                 {o.printUnlocked ? "View proof" : "Review proof"}
//               </Button>
//             </li>
//           ))}
//         </ul>
//       )}
//     </section>
//   );
// }
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FileText,
  Pencil,
  RefreshCw,
  ShoppingCart,
  Trash2,
  Lock,
  Loader2,
} from "lucide-react";
import api from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { formatPaise, formatDate } from "../lib/format";
import { downloadFile } from "../lib/download";
import StatusStepper from "../components/StatusStepper";
import DesignThumb from "../components/DesignThumb";
import Button from "../components/ui/Button";
import Input from "../components/ui/Input";
import { confirmAction, toast } from "../lib/alert";
const TABS = [
  ["orders", "Orders"],
  ["designs", "Saved designs"],
  ["profile", "Profile"],
];

const PROOF_TEXT = {
  pending: (v) => `Proof v${v} is waiting for your approval`,
  changes_requested: (v) =>
    `You requested changes on v${v}. Update your artwork`,
};

function Stat({ label, value }) {
  return (
    <div className="rounded-2xl border border-line bg-white/60 p-4">
      <p className="font-display text-2xl sm:text-3xl font-bold">{value}</p>
      <p className="font-mono text-[11px] uppercase tracking-wider text-ink/60">
        {label}
      </p>
    </div>
  );
}

function ProfileForm({ user }) {
  const { updateProfile } = useAuth();
  const [form, setForm] = useState({
    name: user.name || "",
    phone: user.phone || "",
    company: user.company || "",
  });
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [busy, setBusy] = useState(false);
  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg({ type: "", text: "" });
    try {
      await updateProfile(form);
      setMsg({ type: "ok", text: "Profile updated" });
    } catch (err) {
      setMsg({
        type: "error",
        text: err.response?.data?.message || "Could not update your profile",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="max-w-md space-y-4">
      <Input
        label="Name"
        name="name"
        value={form.name}
        onChange={onChange}
        required
        maxLength={80}
      />
      <Input label="Email (cannot be changed)" value={user.email} disabled />
      <Input
        label="Phone"
        name="phone"
        value={form.phone}
        onChange={onChange}
        maxLength={20}
      />
      <Input
        label="Company (optional)"
        name="company"
        value={form.company}
        onChange={onChange}
        maxLength={80}
      />
      {msg.text && (
        <p
          role="alert"
          className={`text-sm ${msg.type === "error" ? "text-red-600" : "text-accent-dark"}`}
        >
          {msg.text}
        </p>
      )}
      <Button type="submit" className="cursor-pointer" disabled={busy}>
        {busy ? "Saving…" : "Save profile"}
      </Button>
    </form>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState("orders");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  useEffect(() => {
    api
      .get("/dashboard")
      .then((r) => {
        setData(r.data);
      })
      .catch(() => setError("Could not load your dashboard"));
  }, []);

  const oneClickReorder = async (o) => {
    setBusyId(o._id);
    setError("");
    try {
      const { data: r } = await api.post(`/orders/${o._id}/reorder`, {});
      navigate(`/checkout/${r.designId}?reorder=${o._id}`);
    } catch (err) {
      setError(err.response?.data?.message || "Could not start the reorder");
      setBusyId("");
    }
  };
  const removeDesign = async (d) => {
    const done = await confirmAction({
      title: "Delete this design?",
      text: `"${d.name}" will be removed from your account. This can't be undone.`,
      confirmText: "Yes, delete it",
      danger: true,
      onConfirm: () => api.delete(`/designs/${d._id}`),
    });
    if (!done) return;
    setData((prev) => ({
      ...prev,
      designs: prev.designs.filter((x) => x._id !== d._id),
      totals: { ...prev.totals, designs: prev.totals.designs - 1 },
    }));
    toast("success", "Design deleted");
  };
  const invoice = (o) =>
    downloadFile(
      `/orders/${o._id}/invoice`,
      `${o.invoice?.number || o.orderNumber}.pdf`,
    ).catch(() => setError("Could not download the invoice"));

  if (!data)
    return error ? (
      <p className="p-10 text-center font-mono">{error || "Loading…"}</p>
    ) : (
      <Loader2 size={24} className="mx-auto animate-spin text-accent-dark" />
    );
  const { totals, activeProofs, orders, designs } = data;

  return (
    <section className="mx-auto max-w-6xl px-4 py-10">
      <p className="font-mono text-xs tracking-[0.2em] uppercase text-accent-dark">
        § Dashboard
      </p>
      <h1 className="font-display text-3xl sm:text-4xl font-bold">
        Hi {user.name.split(" ")[0]}
        <span className="font-serif italic font-normal text-accent">.</span>
      </h1>
      <p className="font-mono text-xs text-ink/60 mt-1">
        {user.email} · {user.company ? `${user.company} · ` : ""}member since{" "}
        {formatDate(user.createdAt).split(",")[0]}
      </p>

      <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Stat label="Orders" value={totals.orders} />
        <Stat label="Total spent" value={formatPaise(totals.spent)} />
        <Stat label="Saved designs" value={totals.designs} />
        <Stat label="Proofs open" value={activeProofs.length} />
      </div>

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      {/* Active proofs */}
      {activeProofs.length > 0 && (
        <div className="mt-8 rounded-2xl border border-accent/50 bg-accent/10 p-5">
          <p className="font-display text-lg font-bold">Active proofs</p>
          <ul className="mt-3 space-y-3">
            {activeProofs.map((o) => (
              <li
                key={o._id}
                className="flex flex-wrap items-center justify-between gap-3"
              >
                <span className="text-sm">
                  <b className="font-mono">{o.orderNumber}</b> ·{" "}
                  {PROOF_TEXT[o.proof.status](o.proof.version)}
                </span>
                <Button
                  to={`/orders/${o._id}/proof`}
                  variant="dark"
                  className="min-h-10 px-5 cursor-pointer"
                >
                  Open proof
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Tabs */}
      <div
        role="tablist"
        className="mt-10 flex gap-2 border-b border-line overflow-x-auto"
      >
        {TABS.map(([key, label]) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`cursor-pointer px-4 min-h-11 font-mono text-xs uppercase tracking-wider shrink-0 border-b-2 -mb-px ${tab === key ? "border-accent text-ink font-bold" : "border-transparent text-ink/60 hover:text-ink"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Orders */}
      {tab === "orders" && (
        <div className="mt-6">
          {orders.length === 0 ? (
            <p className="text-ink/70">
              No orders yet.{" "}
              <Link to="/products" className="underline text-accent-dark">
                Start one
              </Link>
              .
            </p>
          ) : (
            <ul className="space-y-4">
              {orders.map((o) => {
                const it = o.items[0];
                return (
                  <li
                    key={o._id}
                    className="rounded-2xl border border-line bg-white/60 p-4 sm:p-5 flex flex-col sm:flex-row gap-4"
                  >
                    <div className="w-24 sm:w-28 shrink-0">
                      <DesignThumb
                        id={it.design}
                        alt={`${it.productName} artwork`}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-mono text-sm font-bold">
                        {o.orderNumber}
                        {o.reorderOf && (
                          <span className="ml-2 font-normal text-accent-dark">
                            reorder
                          </span>
                        )}
                      </p>
                      <p className="text-sm text-ink/70">
                        {it.productName} × {it.config.quantity} ·{" "}
                        {it.config.width}×{it.config.height} mm ·{" "}
                        {it.config.materialLabel}
                      </p>
                      <p className="font-mono text-xs text-ink/50">
                        {formatDate(o.createdAt)} ·{" "}
                        {formatPaise(o.totals.total)}
                      </p>
                      <div className="mt-3">
                        <StatusStepper status={o.status} />
                      </div>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <Button
                          to={`/orders/${o._id}/proof`}
                          variant="outline"
                          className="min-h-10 px-4 text-sm cursor-pointer"
                        >
                          {o.approvedProof ? "View proof" : "Review proof"}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          className="min-h-10 px-4 text-sm cursor-pointer"
                          onClick={() => invoice(o)}
                        >
                          <FileText size={15} /> Invoice
                        </Button>
                        {o.approvedProof && (
                          <>
                            <Button
                              type="button"
                              className="min-h-10 px-4 text-sm cursor-pointer"
                              disabled={busyId === o._id}
                              onClick={() => oneClickReorder(o)}
                            >
                              <RefreshCw size={15} />{" "}
                              {busyId === o._id ? "Please wait…" : "Reorder"}
                            </Button>
                            <Link
                              to={`/orders/${o._id}/reorder`}
                              className="self-center font-mono text-xs uppercase underline text-accent-dark"
                            >
                              Change quantity
                            </Link>
                          </>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {/* Saved designs */}
      {tab === "designs" && (
        <div className="mt-6">
          {designs.length === 0 ? (
            <p className="text-ink/70">
              No saved designs yet.{" "}
              <Link to="/products" className="underline text-accent-dark">
                Create one
              </Link>
              .
            </p>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {designs.map((d) => (
                // <li
                //   key={d._id}
                //   className="rounded-2xl border border-line bg-white/60 p-4"
                // >
                //   <DesignThumb id={d._id} alt={d.name} />
                //   <p className="mt-3 font-display font-bold truncate">
                //     {d.name}
                //   </p>
                //   <p className="font-mono text-xs text-ink/60">
                //     {d.config.width}×{d.config.height} mm · {d.config.material}{" "}
                //     · {d.config.quantity} units
                //   </p>
                //   <p className="font-mono text-xs text-ink/40">
                //     {formatDate(d.createdAt)}
                //   </p>
                //   <div className="mt-3 flex gap-2">
                //     <Button
                //       to={`/checkout/${d._id}`}
                //       className="min-h-10 px-4 text-sm"
                //     >
                //       <ShoppingCart size={15} /> Order
                //     </Button>
                //     {/* <Button
                //       to={`/design/${d.productSlug}?from=${d._id}`}
                //       variant="outline"
                //       className="min-h-10 px-4 text-sm"
                //     >
                //       <Pencil size={15} /> Edit
                //     </Button> */}
                //     <Button
                //       to={
                //         d.source === "upload"
                //           ? `/upload/${d.productSlug}?from=${d._id}`
                //           : `/design/${d.productSlug}?from=${d._id}`
                //       }
                //       variant="outline"
                //       className="min-h-10 px-4 text-sm"
                //     >
                //       <Pencil size={15} />{" "}
                //       {d.source === "upload" ? "Replace" : "Edit"}
                //     </Button>
                //   </div>
                // </li>
                <li
                  key={d._id}
                  className="rounded-2xl border border-line bg-white/60 p-4"
                >
                  <DesignThumb id={d._id} alt={d.name} />
                  <p className="mt-3 font-display font-bold truncate">
                    {d.name}
                  </p>
                  <p className="font-mono text-xs text-ink/60">
                    {d.config.width}×{d.config.height} mm · {d.config.material}{" "}
                    · {d.config.quantity} units
                  </p>
                  <p className="font-mono text-xs text-ink/40">
                    {formatDate(d.createdAt)}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Button
                      to={`/checkout/${d._id}`}
                      className="min-h-10 px-4 text-sm cursor-pointer"
                    >
                      <ShoppingCart size={15} /> Order
                    </Button>
                    <Button
                      to={
                        d.source === "upload"
                          ? `/upload/${d.productSlug}?from=${d._id}`
                          : `/design/${d.productSlug}?from=${d._id}`
                      }
                      variant="outline"
                      className="min-h-10 px-4 text-sm cursor-pointer"
                    >
                      <Pencil size={15} />{" "}
                      {d.source === "upload" ? "Replace" : "Edit"}
                    </Button>
                    {d.locked ? (
                      <span
                        className="inline-flex items-center gap-1 font-mono text-[11px] uppercase text-ink/50"
                        title="Part of an order"
                      >
                        <Lock size={13} /> In an order
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => removeDesign(d)}
                        aria-label={`Delete ${d.name}`}
                        className="cursor-pointer grid place-items-center min-h-10 min-w-10 rounded-full border border-line text-ink/60 hover:border-red-300 hover:text-red-600"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === "profile" && (
        <div className="mt-6">
          <ProfileForm user={user} />
        </div>
      )}
    </section>
  );
}

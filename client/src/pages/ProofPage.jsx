import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  PencilLine,
  Upload,
} from "lucide-react";
import api from "../lib/api";
import { formatDate } from "../lib/format";
import Button from "../components/ui/Button";
import StatusStepper from "../components/StatusStepper";

const BADGE = {
  pending: ["Awaiting your approval", "bg-amber-100 text-amber-800"],
  approved: ["Approved", "bg-accent/20 text-accent-dark"],
  changes_requested: ["Changes requested", "bg-red-100 text-red-700"],
  superseded: ["Replaced", "bg-line text-ink/60"],
};

export default function ProofPage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [proofs, setProofs] = useState([]);
  const [selected, setSelected] = useState(null);
  const [compare, setCompare] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [changing, setChanging] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const [{ data: o }, { data: p }] = await Promise.all([
        api.get(`/orders/${id}`),
        api.get(`/orders/${id}/proofs`),
      ]);
      setOrder(o);
      setProofs(p);
      setSelected(p.length ? p[p.length - 1].version : null);
    } catch (err) {
      setError(err.response?.data?.message || "Could not load this order");
    }
  };
  useEffect(() => {
    load();
  }, [id]);

  const act = async (fn) => {
    setBusy(true);
    setError("");
    try {
      await fn();
      setChanging(false);
      setNote("");
      setConfirmed(false);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  if (error && !order)
    return <p className="p-10 text-center text-red-600">{error}</p>;
  if (!order)
    return (
      <Loader2 size={24} className="mx-auto animate-spin text-accent-dark" />
    );

  const latest = proofs[proofs.length - 1];
  const current = proofs.find((p) => p.version === selected);
  const previous = proofs.find((p) => p.version === selected - 1);
  const canDecide = latest?.status === "pending" && current?._id === latest._id;
  const item = order.items[0];
  //   const editLink = latest
  //     ? `/design/${item.productSlug}?from=${latest.design}&order=${order._id}`
  //     : "#";
  const isUpload = latest?.source === "upload";
  const query = latest ? `?from=${latest.design}&order=${order._id}` : "";
  return (
    <section className="mx-auto max-w-6xl px-4 py-10">
      <Link
        to="/dashboard"
        className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider hover:text-accent-dark"
      >
        <ArrowLeft size={14} /> Dashboard
      </Link>

      <p className="mt-6 font-mono text-xs tracking-[0.2em] uppercase text-accent-dark">
        § Proof · {order.orderNumber}
      </p>
      <h1 className="font-display text-3xl sm:text-4xl font-bold">
        Check your{" "}
        <span className="font-serif italic font-normal text-accent">
          proof.
        </span>
      </h1>
      <div className="mt-4">
        <StatusStepper status={order.status} />
      </div>

      {!latest ? (
        <p className="mt-10 rounded-2xl border border-line bg-white/60 p-6">
          Your first proof is being prepared. Check back shortly.
        </p>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_340px]">
          {/* Preview */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <p className="font-display text-xl font-bold">
                Version {current?.version}
                <span
                  className={`ml-3 align-middle rounded-full px-3 py-1 font-mono text-[11px] uppercase ${BADGE[current?.status][1]}`}
                >
                  {BADGE[current?.status][0]}
                </span>
              </p>
              {previous && (
                <button
                  onClick={() => setCompare(!compare)}
                  className="cursor-pointer font-mono text-xs uppercase underline text-accent-dark"
                >
                  {compare
                    ? "Hide compare"
                    : `Compare with v${previous.version}`}
                </button>
              )}
            </div>

            <div
              className={`grid gap-4 ${compare && previous ? "sm:grid-cols-2" : ""}`}
            >
              {compare && previous && (
                <figure>
                  <img
                    src={previous.thumbnail}
                    alt={`Version ${previous.version}`}
                    className="w-full rounded-xl border border-line bg-white"
                  />
                  <figcaption className="mt-1 font-mono text-xs text-ink/60">
                    v{previous.version}
                  </figcaption>
                </figure>
              )}
              <figure>
                <img
                  src={current.thumbnail}
                  alt={`Version ${current.version}`}
                  className="w-full rounded-xl border border-line bg-white"
                />
                <figcaption className="mt-1 font-mono text-xs text-ink/60">
                  v{current.version} · {item.config.width}×{item.config.height}{" "}
                  mm · {item.config.materialLabel}
                </figcaption>
              </figure>
            </div>

            {/* Version log */}
            <h2 className="mt-10 font-mono text-xs uppercase tracking-wider text-accent-dark">
              Version history
            </h2>
            <ul className="mt-3 divide-y divide-line rounded-2xl border border-line bg-white/60">
              {[...proofs].reverse().map((p) => (
                <li key={p._id}>
                  <button
                    onClick={() => setSelected(p.version)}
                    className={`cursor-pointer w-full text-left p-4 ${p.version === selected ? "bg-accent/10" : ""}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display font-bold">
                        v{p.version}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[11px] uppercase ${BADGE[p.status][1]}`}
                      >
                        {BADGE[p.status][0]}
                      </span>
                    </div>
                    <p className="font-mono text-xs text-ink/60 mt-1">
                      Issued {formatDate(p.createdAt)}
                      {p.note ? ` · ${p.note}` : ""}
                    </p>
                    {p.changeRequest?.at && (
                      <p className="text-sm mt-1">
                        Changes requested {formatDate(p.changeRequest.at)}: “
                        {p.changeRequest.note}”
                      </p>
                    )}
                    {p.approval?.at && (
                      <p className="text-sm mt-1 text-accent-dark">
                        Approved by {p.approval.name} on{" "}
                        {formatDate(p.approval.at)}
                      </p>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Decision panel */}
          <aside className="self-start rounded-2xl border border-line bg-white/60 p-5 space-y-4">
            {order.approvedProof ? (
              <div className="text-center">
                <CheckCircle2 className="mx-auto text-accent-dark" size={44} />
                <p className="mt-3 font-display text-xl font-bold">
                  Proof approved
                </p>
                <p className="text-sm text-ink/70 mt-1">
                  Your order is cleared for production.
                </p>
              </div>
            ) : latest.status === "changes_requested" ? (
              //   <>
              //     <p className="font-display text-lg font-bold">
              //       Update your artwork
              //     </p>
              //     <p className="text-sm text-ink/70">
              //       You asked for changes. Edit your design and submit it as the
              //       next version.
              //     </p>
              //     <Button
              //       to={editLink}
              //       state={{ config: item.config }}
              //       className="w-full"
              //     >
              //       <PencilLine size={16} /> Edit design
              //     </Button>
              //   </>
              <>
                <p className="font-display text-lg font-bold">
                  Update your artwork
                </p>
                <p className="text-sm text-ink/70">
                  You asked for changes. Fix your artwork and submit it as the
                  next version.
                </p>
                {!isUpload && (
                  <Button
                    to={`/design/${item.productSlug}${query}`}
                    state={{ config: item.config }}
                    className="cursor-pointer w-full"
                  >
                    <PencilLine size={16} /> Edit design
                  </Button>
                )}
                <Button
                  to={`/upload/${item.productSlug}${query}`}
                  state={{ config: item.config }}
                  variant={isUpload ? "primary" : "outline"}
                  className="cursor-pointer w-full"
                >
                  <Upload size={16} />{" "}
                  {isUpload
                    ? "Upload corrected artwork"
                    : "Upload artwork instead"}
                </Button>
              </>
            ) : canDecide ? (
              <>
                <p className="font-display text-lg font-bold">Your decision</p>
                <label className="flex gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                    className="mt-1 h-4 w-4 accent-[#6ba37e]"
                  />
                  <span>
                    I have checked the spelling, colours, size and layout. What
                    I approve is what gets printed.
                  </span>
                </label>
                <Button
                  type="button"
                  disabled={!confirmed || busy}
                  className="cursor-pointer w-full"
                  onClick={() =>
                    act(() =>
                      api.post(`/proofs/${latest._id}/approve`, {
                        confirm: true,
                      }),
                    )
                  }
                >
                  {busy ? "Please wait…" : `Approve v${latest.version}`}
                </Button>

                {!changing ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="cursor-pointer w-full"
                    onClick={() => setChanging(true)}
                  >
                    Request changes
                  </Button>
                ) : (
                  <div className="space-y-3">
                    <textarea
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      rows={4}
                      maxLength={1000}
                      placeholder="What should change?"
                      className="w-full rounded-xl border border-line bg-white p-3 outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
                    />
                    <Button
                      type="button"
                      variant="dark"
                      disabled={busy || note.trim().length < 5}
                      className="cursor-pointer w-full"
                      onClick={() =>
                        act(() =>
                          api.post(`/proofs/${latest._id}/request-changes`, {
                            note,
                          }),
                        )
                      }
                    >
                      Send change request
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <p className="text-sm text-ink/70">
                Select the latest version to make a decision.
              </p>
            )}
            {error && (
              <p className="text-sm text-red-600" role="alert">
                {error}
              </p>
            )}
          </aside>
        </div>
      )}
    </section>
  );
}

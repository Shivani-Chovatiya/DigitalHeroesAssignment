import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Download,
  FileArchive,
  Loader2,
  Lock,
  Play,
  Upload,
} from "lucide-react";
import api from "../lib/api";
import { downloadFile, formatBytes } from "../lib/download";
import { formatPaise } from "../lib/format";
import Button from "../components/ui/Button";
import StatusStepper from "../components/StatusStepper";

export default function AdminOrder() {
  const { id } = useParams();
  const [job, setJob] = useState(null);
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [busy, setBusy] = useState("");
  const [warnings, setWarnings] = useState([]);

  const load = useCallback(
    () =>
      api
        .get(`/admin/orders/${id}`)
        .then((r) => setJob(r.data))
        .catch(() =>
          setMsg({ type: "error", text: "Could not load this order" }),
        ),
    [id],
  );
  useEffect(() => {
    load();
  }, [load]);

  const run = async (name, fn, okText) => {
    setBusy(name);
    setMsg({ type: "", text: "" });
    setWarnings([]);
    try {
      const data = await fn();
      setWarnings(data?.warnings || []);
      setMsg({ type: "ok", text: okText(data) });
      await load();
    } catch (err) {
      setMsg({
        type: "error",
        text: err.response?.data?.message || "Download or generation failed",
      });
    } finally {
      setBusy("");
    }
  };

  const onCsv = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 2 * 1024 * 1024)
      return setMsg({ type: "error", text: "CSV must be under 2 MB" });
    const csv = await file.text();
    run(
      "merge",
      async () => (await api.post(`/admin/orders/${id}/merge`, { csv })).data,
      (d) => `Merged ${d.count} rows into ${d.count} PDF files`,
    );
  };

  if (!job)
    return msg.text ? (
      <p className="p-10 text-center font-mono">{msg.text || "Loading…"}</p>
    ) : (
      <Loader2 size={24} className="mx-auto animate-spin text-accent-dark" />
    );
  const { order, proofs, placeholders, files } = job;
  const item = order.items[0];
  const approved = proofs.find((p) => p.status === "approved");

  // Group files by their order-based folder
  const folders = files.reduce((acc, f) => {
    const dir = f.path.split("/").slice(0, -1).join("/");
    (acc[dir] ||= []).push(f);
    return acc;
  }, {});

  return (
    <section className="mx-auto max-w-5xl px-4 py-10">
      <Link
        to="/admin"
        className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider hover:text-accent-dark"
      >
        <ArrowLeft size={14} /> Pipeline
      </Link>

      <p className="mt-6 font-mono text-xs tracking-[0.2em] uppercase text-accent-dark">
        § Production job
      </p>
      <h1 className="font-display text-3xl sm:text-4xl font-bold">
        {order.orderNumber}
      </h1>
      <p className="mt-1 text-ink/70">
        {item.productName} × {item.config.quantity} · {item.config.width}×
        {item.config.height} mm · {item.config.materialLabel} ·{" "}
        {formatPaise(order.totals.total)}
      </p>
      <p className="font-mono text-xs text-ink/60">
        {order.customer.name} · {order.customer.email}
      </p>
      <div className="mt-4">
        <StatusStepper status={order.status} />
      </div>

      {msg.text && (
        <p
          role="alert"
          className={`mt-6 rounded-xl border p-3 text-sm ${msg.type === "error" ? "border-red-200 bg-red-50 text-red-700" : "border-accent/40 bg-accent/10 text-accent-dark"}`}
        >
          {msg.text}
        </p>
      )}
      {warnings.length > 0 && (
        <ul className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 list-disc pl-6">
          {warnings.slice(0, 8).map((w, i) => (
            <li key={i}>{w}</li>
          ))}
          {warnings.length > 8 && <li>…and {warnings.length - 8} more</li>}
        </ul>
      )}

      {!order.printUnlocked ? (
        <div className="mt-8 rounded-2xl border border-line bg-white/60 p-8 text-center">
          <Lock className="mx-auto text-ink/50" size={40} />
          <p className="mt-3 font-display text-xl font-bold">
            Production files are locked
          </p>
          <p className="text-sm text-ink/70">
            They unlock when the customer approves a proof. Latest proof:{" "}
            {proofs.length
              ? `v${proofs.length} · ${proofs[proofs.length - 1].status}`
              : "none yet"}
            .
          </p>
        </div>
      ) : (
        <>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-line bg-white/60 p-5">
              <p className="font-display text-lg font-bold">
                Print-ready files
              </p>
              <p className="text-sm text-ink/70 mt-1">
                Approved v{approved?.version}: high-resolution PDF and PNG with
                bleed.
              </p>
              <Button
                type="button"
                className="mt-4 cursor-pointer"
                disabled={!!busy}
                onClick={() =>
                  run(
                    "print",
                    async () =>
                      (await api.post(`/admin/orders/${id}/print-files`)).data,
                    () => "Print files generated",
                  )
                }
              >
                <Play size={16} />{" "}
                {busy === "print"
                  ? "Rendering…"
                  : files.some((f) => f.kind === "print")
                    ? "Regenerate"
                    : "Generate files"}
              </Button>
            </div>

            <div className="rounded-2xl border border-line bg-white/60 p-5">
              <p className="font-display text-lg font-bold">
                CSV variable-data merge
              </p>
              {placeholders.length === 0 ? (
                <p className="text-sm text-ink/70 mt-1">
                  The approved design has no placeholders. Type text such as{" "}
                  {"{{number}}"} in the designer to use this.
                </p>
              ) : (
                <>
                  <p className="text-sm text-ink/70 mt-1">
                    Required columns:{" "}
                    <b className="font-mono">{placeholders.join(", ")}</b>. One
                    PDF per row, up to 300 rows.
                  </p>
                  <label
                    className={`mt-4 inline-flex items-center gap-2 min-h-11 px-6 rounded-full border border-current font-display font-medium cursor-pointer hover:bg-accent hover:border-accent ${busy ? "opacity-50 pointer-events-none" : ""}`}
                  >
                    <Upload size={16} />{" "}
                    {busy === "merge" ? "Merging…" : "Upload CSV"}
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      className="hidden"
                      onChange={onCsv}
                    />
                  </label>
                </>
              )}
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-bold">Files</h2>
            {files.length > 0 && (
              <Button
                type="button"
                variant="dark"
                disabled={!!busy}
                className="cursor-pointer"
                onClick={() =>
                  downloadFile(
                    `/admin/orders/${id}/files.zip`,
                    `${order.orderNumber}.zip`,
                  ).catch(() =>
                    setMsg({
                      type: "error",
                      text: "Could not download the ZIP",
                    }),
                  )
                }
              >
                <FileArchive size={16} /> Download all (ZIP)
              </Button>
            )}
          </div>

          {files.length === 0 ? (
            <p className="mt-3 text-ink/70">Nothing generated yet.</p>
          ) : (
            Object.entries(folders).map(([dir, list]) => (
              <div
                key={dir}
                className="mt-4 rounded-2xl border border-line bg-white/60"
              >
                <p className="px-4 pt-3 font-mono text-xs uppercase tracking-wider text-accent-dark">
                  {dir}/ · {list.length} file{list.length > 1 ? "s" : ""}
                </p>
                <ul className="max-h-80 overflow-y-auto divide-y divide-line">
                  {list.map((f) => (
                    <li
                      key={f._id}
                      className="flex items-center justify-between gap-3 px-4 py-2"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-mono text-xs">
                          {f.filename}
                        </span>
                        <span className="font-mono text-[11px] text-ink/50">
                          {formatBytes(f.size)}
                          {f.meta?.effectiveDpi
                            ? ` · ${f.meta.widthPx}×${f.meta.heightPx}px @ ${f.meta.effectiveDpi} DPI`
                            : ""}
                        </span>
                      </span>
                      <button
                        aria-label={`Download ${f.filename}`}
                        className="p-2 hover:text-accent-dark shrink-0 cursor-pointer"
                        onClick={() =>
                          downloadFile(
                            `/admin/files/${f._id}`,
                            f.filename,
                          ).catch(() =>
                            setMsg({
                              type: "error",
                              text: "Could not download the file",
                            }),
                          )
                        }
                      >
                        <Download size={18} />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </>
      )}
    </section>
  );
}

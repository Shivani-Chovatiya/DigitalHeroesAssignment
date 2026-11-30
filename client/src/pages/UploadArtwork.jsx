import { useEffect, useRef, useState } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { ArrowLeft, FileUp, Loader2, RefreshCw } from "lucide-react";
import api from "../lib/api";
import Button from "../components/ui/Button";

const MAX_MB = 25;
const EXTS = [".pdf", ".svg", ".ai", ".png"];
const SAFE_MM = 3;
const clampNum = (v, lo, hi, d) => {
  const n = Number(v);
  return n >= lo && n <= hi ? n : d;
};

export default function UploadArtwork() {
  const { slug } = useParams();
  const { state } = useLocation();
  const [params] = useSearchParams();
  const fromId = params.get("from"); // design whose size and material we reuse
  const reviseOrder = params.get("order"); // set when answering a change request
  const navigate = useNavigate();
  const inputRef = useRef(null);

  const [product, setProduct] = useState(null);
  const [config, setConfig] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [fit, setFit] = useState("fit");
  const [progress, setProgress] = useState(null); // null = idle
  const [dragging, setDragging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState(null);
  const [msg, setMsg] = useState({ type: "", text: "" });

  // Product and configuration (from the calculator, or the earlier design)
  useEffect(() => {
    (async () => {
      try {
        const loaded = fromId
          ? (await api.get(`/designs/${fromId}?slim=1`)).data
          : null;
        const { data } = await api.get(`/products/${slug}`);
        const s = data.size;
        const c = loaded?.config || state?.config || {};
        setProduct(data);
        setConfig({
          width: clampNum(c.width, s.minWidth, s.maxWidth, s.defaultWidth),
          height: clampNum(c.height, s.minHeight, s.maxHeight, s.defaultHeight),
          material: data.materials.some((m) => m.key === c.material)
            ? c.material
            : data.materials[0].key,
          quantity: clampNum(c.quantity, data.minQty, data.maxQty, data.minQty),
        });
      } catch {
        setMsg({ type: "error", text: "Could not load the product" });
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, fromId]);

  // Preview of the normalised file (needs the login token, so it is fetched as a blob)
  useEffect(() => {
    if (!analysis) return;
    let url;
    let alive = true;
    api
      .get(`/uploads/${analysis.assetId}/preview`, { responseType: "blob" })
      .then((r) => {
        if (!alive) return;
        url = URL.createObjectURL(r.data);
        setPreviewUrl(url);
      })
      .catch(
        () =>
          alive &&
          setMsg({ type: "error", text: "Could not load the preview" }),
      );
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [analysis?.assetId]);

  const handleFile = async (file) => {
    setMsg({ type: "", text: "" });
    if (!file) return;
    const ext = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
    if (!EXTS.includes(ext))
      return setMsg({
        type: "error",
        text: "Upload a PDF, SVG, AI or PNG file",
      });
    if (file.size > MAX_MB * 1024 * 1024)
      return setMsg({ type: "error", text: `File must be under ${MAX_MB} MB` });

    const fd = new FormData();
    fd.append("productSlug", slug);
    fd.append("width", config.width);
    fd.append("height", config.height);
    fd.append("file", file);

    setProgress(0);
    setAnalysis(null);
    setPreviewUrl(null);
    setSavedId(null);
    try {
      const { data } = await api.post("/uploads", fd, {
        onUploadProgress: (e) =>
          e.total && setProgress(Math.round((e.loaded / e.total) * 100)),
      });
      setAnalysis(data);
      setFit(data.suggestedFit);
    } catch (err) {
      setMsg({
        type: "error",
        text: err.response?.data?.message || "Upload failed",
      });
    } finally {
      setProgress(null);
    }
  };

  const useArtwork = async () => {
    setSaving(true);
    setMsg({ type: "", text: "" });
    try {
      const { data } = await api.post(`/uploads/${analysis.assetId}/design`, {
        productSlug: slug,
        config,
        fit,
      });
      setSavedId(data._id);
      if (reviseOrder) {
        await api.post(`/orders/${reviseOrder}/revise`, { designId: data._id });
        return navigate(`/orders/${reviseOrder}/proof`);
      }
      setMsg({ type: "ok", text: "Artwork saved to your account" });
    } catch (err) {
      setMsg({
        type: "error",
        text: err.response?.data?.message || "Could not save the artwork",
      });
    } finally {
      setSaving(false);
    }
  };

  if (!product || !config)
    return msg.text ? (
      <p className="p-10 text-center font-mono">{msg.text || "Loading…"}</p>
    ) : (
      <Loader2 size={24} className="mx-auto animate-spin text-accent-dark" />
    );

  const b = product.print.bleedMm;
  const busy = progress !== null;
  const dpiNow = analysis?.dpi?.[fit];
  const blocked = dpiNow != null && dpiNow < analysis.minDpi;
  const lowDpi = dpiNow != null && !blocked && dpiNow < analysis.warnDpi;
  const material = product.materials.find(
    (m) => m.key === config.material,
  )?.label;

  return (
    <section className="mx-auto max-w-6xl px-4 py-10">
      <Link
        to={reviseOrder ? `/orders/${reviseOrder}/proof` : `/products/${slug}`}
        className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider hover:text-accent-dark"
      >
        <ArrowLeft size={14} />{" "}
        {reviseOrder ? "Back to proof" : "Back to configure"}
      </Link>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_340px]">
        <div>
          <p className="font-mono text-xs tracking-[0.2em] uppercase text-accent-dark mb-2">
            § Upload
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold">
            Upload your{" "}
            <span className="font-serif italic font-normal text-accent">
              artwork.
            </span>
          </h1>

          {!analysis ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => inputRef.current.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                handleFile(e.dataTransfer.files[0]);
              }}
              className={`cursor-pointer mt-6 w-full min-h-72 flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-10 text-center transition-colors ${dragging ? "border-accent bg-accent/10" : "border-line bg-white/60 hover:border-accent"}`}
            >
              <FileUp size={40} className="text-accent-dark" />
              <span className="font-display text-xl font-bold">
                {busy
                  ? progress < 100
                    ? `Uploading… ${progress}%`
                    : "Checking your file…"
                  : "Drop your file here or click to browse"}
              </span>
              <span className="font-mono text-xs text-ink/60">
                PDF, SVG, AI or PNG · up to {MAX_MB} MB
              </span>
            </button>
          ) : (
            <div
              className="mt-6 rounded-2xl bg-ink p-4 sm:p-6"
              style={{
                backgroundImage:
                  "linear-gradient(rgba(255,255,255,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.05) 1px,transparent 1px)",
                backgroundSize: "24px 24px",
              }}
            >
              <div
                className="relative mx-auto bg-white"
                style={{
                  aspectRatio: `${analysis.box.w} / ${analysis.box.h}`,
                  width: `min(100%, ${(460 * analysis.box.w) / analysis.box.h}px)`,
                }}
              >
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Your artwork inside the print area"
                    className="absolute inset-0 h-full w-full"
                    style={{ objectFit: fit === "fill" ? "cover" : "contain" }}
                  />
                ) : (
                  <div className="absolute inset-0 animate-pulse bg-line" />
                )}
                <svg
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  viewBox={`0 0 ${analysis.box.w} ${analysis.box.h}`}
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    fillRule="evenodd"
                    fill="rgba(239,68,68,.22)"
                    d={`M0 0H${analysis.box.w}V${analysis.box.h}H0Z M${b} ${b}H${analysis.box.w - b}V${analysis.box.h - b}H${b}Z`}
                  />
                  <rect
                    x={b + SAFE_MM}
                    y={b + SAFE_MM}
                    width={config.width - 2 * SAFE_MM}
                    height={config.height - 2 * SAFE_MM}
                    fill="none"
                    stroke="#3f7a55"
                    strokeWidth="1"
                    strokeDasharray="4 3"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
              </div>
            </div>
          )}

          <p className="mt-3 font-mono text-xs text-ink/60">
            {config.width} × {config.height} mm · bleed {b} mm · red band =
            bleed (trimmed off) · dashed = safe zone ({SAFE_MM} mm)
          </p>
        </div>

        <aside className="space-y-4">
          <input
            ref={inputRef}
            type="file"
            className="hidden"
            disabled={busy}
            accept=".pdf,.svg,.ai,.png,application/pdf,image/svg+xml,image/png"
            onChange={(e) => {
              handleFile(e.target.files[0]);
              e.target.value = "";
            }}
          />

          <div className="rounded-2xl border border-line bg-white/60 p-5">
            <p className="font-mono text-xs uppercase tracking-wider text-accent-dark mb-2">
              Your file
            </p>
            {analysis ? (
              <>
                <p className="font-display font-bold break-all">
                  {analysis.originalName}
                </p>
                <p className="font-mono text-xs text-ink/60 mt-1">
                  {analysis.format.toUpperCase()} ·{" "}
                  {analysis.kind === "vector"
                    ? "vector, rendered at print resolution"
                    : `${analysis.widthPx}×${analysis.heightPx} px`}
                  {dpiNow != null ? ` · ${dpiNow} DPI at this size` : ""}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  className="cursor-pointer mt-3 min-h-10 px-4 text-sm"
                  disabled={busy}
                  onClick={() => inputRef.current.click()}
                >
                  <RefreshCw size={15} /> {busy ? "Uploading…" : "Replace file"}
                </Button>
              </>
            ) : (
              <p className="text-sm text-ink/70">
                Upload a finished file. We will check it and show how it sits on
                the print area.
              </p>
            )}
          </div>

          {analysis && (
            <div className="rounded-2xl border border-line bg-white/60 p-5 space-y-4">
              <p className="font-mono text-xs uppercase tracking-wider text-accent-dark">
                Placement
              </p>
              <div
                role="radiogroup"
                aria-label="Artwork placement"
                className="grid grid-cols-2 gap-2"
              >
                {[
                  ["fit", "Fit inside", "Shows everything, may leave margins"],
                  ["fill", "Fill & crop", "Covers the area including bleed"],
                ].map(([v, label, hint]) => (
                  <button
                    key={v}
                    type="button"
                    role="radio"
                    aria-checked={fit === v}
                    onClick={() => {
                      setFit(v);
                      setSavedId(null);
                    }}
                    className={`cursor-pointer min-h-11 rounded-xl border p-3 text-left ${fit === v ? "border-accent bg-accent/10" : "border-line hover:border-accent"}`}
                  >
                    <span className="block font-display text-sm font-bold">
                      {label}
                    </span>
                    <span className="block text-xs text-ink/60">{hint}</span>
                  </button>
                ))}
              </div>

              {blocked && (
                <p
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                >
                  Too low resolution ({dpiNow} DPI at this size). Upload a
                  larger image: at least {analysis.minDpi} DPI.
                </p>
              )}
              {lowDpi && (
                <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                  {dpiNow} DPI at this size. It will print, but may look soft.{" "}
                  {analysis.warnDpi}+ DPI is recommended.
                </p>
              )}
              {analysis.warnings.length > 0 && (
                <ul className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 list-disc pl-6 space-y-1">
                  {analysis.warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="rounded-2xl border border-line bg-white/60 p-5 text-sm">
            <p className="font-display font-bold">{product.name}</p>
            <p className="text-ink/70">
              {material} · {config.quantity} units
            </p>
          </div>

          {msg.text && (
            <p
              role="alert"
              className={`text-sm ${msg.type === "error" ? "text-red-600" : "text-accent-dark"}`}
            >
              {msg.text}
            </p>
          )}

          <Button
            type="button"
            className="w-full cursor-pointer"
            disabled={!analysis || blocked || saving || !!savedId}
            onClick={useArtwork}
          >
            {saving
              ? "Saving…"
              : reviseOrder
                ? "Submit revised proof"
                : savedId
                  ? "Saved"
                  : "Use this artwork"}
          </Button>
          {savedId && !reviseOrder && (
            <Button
              to={`/checkout/${savedId}`}
              variant="dark"
              className="w-full cursor-pointer"
            >
              Continue to checkout
            </Button>
          )}
        </aside>
      </div>
    </section>
  );
}

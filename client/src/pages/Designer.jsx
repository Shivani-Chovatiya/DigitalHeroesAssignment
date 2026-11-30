import { useEffect, useMemo, useRef, useState } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { Canvas } from "fabric";
import {
  ArrowLeft,
  ImagePlus,
  Loader2,
  Save,
  Trash2,
  Type,
} from "lucide-react";
import api from "../lib/api";
import Button from "../components/ui/Button";
import Input from "../components/ui/Input";
import Select from "../components/ui/Select";
import {
  FONTS,
  SAFE_MM,
  MIN_FONT_MM,
  MAX_FONT_MM,
  makeLimits,
  lockToPrintArea,
  addText,
  addImage,
  applyProps,
  readSelection,
  prepareLoaded,
  rescaleCanvasJSON,
} from "../lib/designer";

const clampNum = (v, lo, hi, d) => {
  const n = Number(v);
  return n >= lo && n <= hi ? n : d;
};

export default function Designer() {
  const { slug } = useParams();
  const { state } = useLocation();

  const wrapRef = useRef(null);
  const hostRef = useRef(null);
  const canvasRef = useRef(null);
  const fileRef = useRef(null);

  const [product, setProduct] = useState(null);
  const [config, setConfig] = useState(null);
  const [dims, setDims] = useState(null);
  const [sel, setSel] = useState(null);
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState(null);

  const limits = useMemo(() => (dims ? makeLimits(dims) : null), [dims]);

  const [params] = useSearchParams();
  const fromId = params.get("from"); // design to edit
  const reviseOrder = params.get("order"); // order being revised
  const navigate = useNavigate();
  const [loadedDesign, setLoadedDesign] = useState(null);

  // 1. Load the product; use the config from the calculator, or defaults after a refresh
  useEffect(() => {
    (async () => {
      try {
        const loaded = fromId
          ? (await api.get(`/designs/${fromId}`)).data
          : null;
        const { data } = await api.get(`/products/${slug}`);
        const s = data.size;
        const c = loaded?.config || state?.config || {};
        setProduct(data);
        setLoadedDesign(loaded);
        setConfig({
          width: clampNum(c.width, s.minWidth, s.maxWidth, s.defaultWidth),
          height: clampNum(c.height, s.minHeight, s.maxHeight, s.defaultHeight),
          material: data.materials.some((m) => m.key === c.material)
            ? c.material
            : data.materials[0].key,
          quantity: clampNum(c.quantity, data.minQty, data.maxQty, data.minQty),
        });
      } catch {
        setMsg({ type: "error", text: "Could not load the product or design" });
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, fromId]);
  // 2. Work out the canvas scale: pixels per mm, fitted to the screen
  useEffect(() => {
    if (!product || !config || !wrapRef.current) return;
    const bleed = product.print.bleedMm;
    const totalW = config.width + 2 * bleed;
    const totalH = config.height + 2 * bleed;
    const avail = Math.max(
      200,
      Math.min(wrapRef.current.clientWidth - 48, 640),
    );
    const K = Math.min(avail / totalW, 520 / totalH);
    setDims({
      K,
      W: totalW * K,
      H: totalH * K,
      bleedPx: bleed * K,
      safePx: SAFE_MM * K,
    });
  }, [product, config]);

  // 3. Create the Fabric canvas
  // useEffect(() => {
  //   if (!dims) return;
  //   const el = document.createElement("canvas");
  //   hostRef.current.appendChild(el);
  //   const canvas = new Canvas(el, {
  //     width: dims.W,
  //     height: dims.H,
  //     backgroundColor: "#ffffff",
  //     preserveObjectStacking: true,
  //   });
  //   canvasRef.current = canvas;

  //   lockToPrintArea(canvas, makeLimits(dims));
  //   const refresh = () =>
  //     setSel(readSelection(canvas.getActiveObject(), dims.K));
  //   [
  //     "selection:created",
  //     "selection:updated",
  //     "selection:cleared",
  //     "object:modified",
  //     "text:changed",
  //   ].forEach((ev) => canvas.on(ev, refresh));

  //   return () => {
  //     canvasRef.current = null;
  //     Promise.resolve(canvas.dispose()).finally(() => el.remove());
  //   };
  // }, [dims]);
  useEffect(() => {
    if (!dims) return;
    let cancelled = false;
    const el = document.createElement("canvas");
    hostRef.current.appendChild(el);
    const canvas = new Canvas(el, {
      width: dims.W,
      height: dims.H,
      backgroundColor: "#ffffff",
      preserveObjectStacking: true,
    });
    canvasRef.current = canvas;

    const lim = makeLimits(dims);
    lockToPrintArea(canvas, lim);
    const refresh = () =>
      setSel(readSelection(canvas.getActiveObject(), dims.K));
    [
      "selection:created",
      "selection:updated",
      "selection:cleared",
      "object:modified",
      "text:changed",
    ].forEach((ev) => canvas.on(ev, refresh));

    // Revision mode: load the existing artwork onto the canvas
    const saved = loadedDesign?.design;
    if (saved?.canvas) {
      Promise.all(FONTS.map((f) => document.fonts.load(`16px "${f}"`)))
        .then(() =>
          canvas.loadFromJSON(
            rescaleCanvasJSON(saved.canvas, dims.K / (saved.pxPerMm || dims.K)),
          ),
        )
        .then(() => {
          if (cancelled) return;
          prepareLoaded(canvas, lim);
          canvas.requestRenderAll();
        })
        .catch(
          () =>
            !cancelled &&
            setMsg({ type: "error", text: "Could not load your artwork" }),
        );
    }

    return () => {
      cancelled = true;
      canvasRef.current = null;
      Promise.resolve(canvas.dispose()).finally(() => el.remove());
    };
  }, [dims]); // eslint-disable-line react-hooks/exhaustive-deps
  // Delete key removes the selected object (not while typing)
  useEffect(() => {
    const onKey = (e) => {
      const c = canvasRef.current;
      if (e.key !== "Delete" || !c) return;
      if (["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName)) return;
      const o = c.getActiveObject();
      if (o && !o.isEditing) onDelete();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const onAddText = async () => {
    await document.fonts.load('16px "Inter"');
    addText(canvasRef.current, limits);
  };

  const onFile = (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (!/^image\/(png|jpe?g|svg\+xml|webp)$/.test(file.type))
      return setMsg({
        type: "error",
        text: "Use a PNG, JPG, SVG or WebP image",
      });
    if (file.size > 3 * 1024 * 1024)
      return setMsg({ type: "error", text: "Image must be under 3 MB" });
    setMsg({ type: "", text: "" });
    const reader = new FileReader();
    reader.onload = () => addImage(canvasRef.current, reader.result, limits);
    reader.readAsDataURL(file);
  };

  const onDelete = () => {
    const c = canvasRef.current;
    if (!c) return;
    c.getActiveObjects().forEach((o) => c.remove(o));
    c.discardActiveObject();
    c.requestRenderAll();
    setSel(null);
  };

  const change = async (props) => {
    const c = canvasRef.current;
    const o = c?.getActiveObject();
    if (!o) return;
    if (props.fontFamily)
      await document.fonts.load(`16px "${props.fontFamily}"`);
    applyProps(c, o, props, limits);
    setSel(readSelection(o, dims.K));
  };

  const commitSize = (e) => {
    const mm = Math.min(
      MAX_FONT_MM,
      Math.max(MIN_FONT_MM, Number(e.target.value) || MIN_FONT_MM),
    );
    change({ fontSize: mm * dims.K });
  };

  const onSave = async () => {
    const c = canvasRef.current;
    if (!c || c.getObjects().length === 0)
      return setMsg({ type: "error", text: "Add some artwork first" });
    c.discardActiveObject();
    c.requestRenderAll();
    setSaving(true);
    try {
      const { data } = await api.post("/designs", {
        productSlug: slug,
        name: `${product.name} design`,
        config,
        design: {
          version: 1,
          widthMm: config.width,
          heightMm: config.height,
          bleedMm: product.print.bleedMm,
          pxPerMm: dims.K, // lets the server convert pixels to mm for print files
          canvas: c.toJSON(),
        },
        // thumbnail: c.toDataURL({
        //   format: "jpeg",
        //   quality: 0.7,
        //   multiplier: Math.min(1, 240 / dims.W),
        // }),
        thumbnail: c.toDataURL({
          format: "jpeg",
          quality: 0.85,
          multiplier: Math.min(1.5, 800 / dims.W),
        }),
      });
      setSavedId(data._id);
      if (reviseOrder) {
        await api.post(`/orders/${reviseOrder}/revise`, { designId: data._id });
        return navigate(`/orders/${reviseOrder}/proof`);
      }
      setMsg({ type: "ok", text: "Design saved to your account" });
      // setSavedId(data._id);
      // setMsg({ type: "ok", text: "Design saved to your account" });
    } catch (err) {
      setMsg({
        type: "error",
        text: err.response?.data?.message || "Could not save the design",
      });
    } finally {
      setSaving(false);
    }
  };

  if (!product || !config) {
    return msg.text ? (
      <p className="p-10 text-center font-mono">{msg.text || "Loading…"}</p>
    ) : (
      <Loader2 size={24} className="mx-auto animate-spin text-accent-dark" />
    );
  }

  const material = product.materials.find(
    (m) => m.key === config.material,
  )?.label;

  return (
    <section className="mx-auto max-w-6xl px-4 py-10">
      <Link
        // to={`/products/${slug}`}
        to={reviseOrder ? `/orders/${reviseOrder}/proof` : `/products/${slug}`}
        className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider hover:text-accent-dark"
      >
        <ArrowLeft size={14} /> Back to configure
      </Link>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_340px]">
        {/* Canvas */}
        <div>
          <p className="font-mono text-xs tracking-[0.2em] uppercase text-accent-dark mb-2">
            § Designer
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold">
            Design your{" "}
            <span className="font-serif italic font-normal text-accent">
              {product.name}
            </span>
          </h1>

          <div
            ref={wrapRef}
            className="mt-6 rounded-2xl bg-ink p-4 sm:p-6 flex justify-center overflow-hidden"
            style={{
              backgroundImage:
                "linear-gradient(rgba(255,255,255,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.05) 1px,transparent 1px)",
              backgroundSize: "24px 24px",
            }}
          >
            {dims && (
              <div
                className="relative shrink-0"
                style={{ width: dims.W, height: dims.H }}
              >
                <div ref={hostRef} />
                {/* Bleed band (trimmed off) */}
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    boxSizing: "border-box",
                    border: `${dims.bleedPx}px solid rgba(239,68,68,.2)`,
                  }}
                />
                {/* Safe zone */}
                <div
                  className="pointer-events-none absolute border border-dashed border-accent-dark"
                  style={{ inset: dims.bleedPx + dims.safePx }}
                />
              </div>
            )}
          </div>

          <p className="mt-3 font-mono text-xs text-ink/60">
            {config.width} × {config.height} mm · bleed {product.print.bleedMm}{" "}
            mm · {product.print.dpi} DPI · red band = bleed · dashed = safe zone
            ({SAFE_MM} mm)
          </p>
        </div>

        {/* Tools */}
        <aside className="space-y-4">
          <div className="rounded-2xl border border-line bg-white/60 p-5">
            <p className="font-mono text-xs uppercase tracking-wider text-accent-dark mb-3">
              Tools
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="dark" onClick={onAddText}>
                <Type size={16} /> Text
              </Button>
              <Button
                type="button"
                variant="outline"
                className="cursor-pointer"
                onClick={() => fileRef.current.click()}
              >
                <ImagePlus size={16} /> Logo
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={onDelete}
                disabled={!sel}
                className="cursor-pointer"
              >
                <Trash2 size={16} /> Delete
              </Button>
            </div>
            <input
              ref={fileRef}
              type="file"
              className="hidden"
              onChange={onFile}
              accept="image/png,image/jpeg,image/svg+xml,image/webp"
            />
            {/* <p className="mt-3 text-xs text-ink/60">
              Drag to move. Use the corner handles to resize and rotate.
              Double-click text to type.
            </p> */}
            <p className="mt-3 text-xs text-ink/60">
              Drag to move. Use the corner handles to resize and rotate.
              Double-click text to type. For bulk jobs, type placeholders like{" "}
              <span className="font-mono">{"{{number}}"}</span> or{" "}
              <span className="font-mono">{"{{name}}"}</span> and fill them from
              a CSV later.
            </p>
          </div>

          {sel?.isText && (
            <div className="rounded-2xl border border-line bg-white/60 p-5 space-y-4">
              <Input
                label="Text"
                value={sel.text}
                onChange={(e) => change({ text: e.target.value })}
              />
              <Select
                label="Font"
                value={sel.fontFamily}
                onChange={(e) => change({ fontFamily: e.target.value })}
                options={FONTS.map((f) => ({ value: f, label: f }))}
              />
              <div className="grid grid-cols-2 gap-4">
                <Input
                  key={sel.fontSize}
                  label="Height (mm)"
                  type="number"
                  step="0.5"
                  min={MIN_FONT_MM}
                  max={MAX_FONT_MM}
                  defaultValue={sel.fontSize}
                  onBlur={commitSize}
                  onKeyDown={(e) => e.key === "Enter" && e.target.blur()}
                />
                <label className="block">
                  <span className="font-mono text-xs uppercase tracking-wider text-ink/70">
                    Colour
                  </span>
                  <input
                    type="color"
                    value={sel.fill}
                    onChange={(e) => change({ fill: e.target.value })}
                    className="mt-1 block w-full h-11 rounded-xl border border-line bg-white p-1"
                  />
                </label>
              </div>
              <p className="font-mono text-xs text-ink/60">
                Text shrinks to fit the safe zone. Size limit {MIN_FONT_MM}–
                {MAX_FONT_MM} mm.
              </p>
            </div>
          )}

          <div className="rounded-2xl border border-line bg-white/60 p-5 text-sm">
            <p className="font-display font-bold">{product.name}</p>
            <p className="text-ink/70">
              {material} · {config.quantity} units
            </p>
            {state?.quote && (
              <p className="font-mono text-xs text-ink/60 mt-1">
                Price is confirmed at checkout.
              </p>
            )}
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
            onClick={onSave}
            disabled={saving}
            className="w-full cursor-pointer"
          >
            <Save size={16} />{" "}
            {saving
              ? "Saving…"
              : reviseOrder
                ? "Submit revised proof"
                : savedId
                  ? "Save again"
                  : "Save design"}
            {/* <Save size={16} />{" "}
            {saving ? "Saving…" : savedId ? "Save again" : "Save design"} */}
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

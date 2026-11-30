// import { useEffect, useState } from "react";
// import { useParams, Link } from "react-router-dom";
// import { ArrowLeft } from "lucide-react";
// import api from "../lib/api";
// import { formatPaise } from "../lib/format";
// import useDebounce from "../hooks/useDebounce";
// import Button from "../components/ui/Button";
// import Input from "../components/ui/Input";
// import Select from "../components/ui/Select";
// import AnimatedNumber from "../components/ui/AnimatedNumber";

// export default function ProductDetail() {
//   const { slug } = useParams();
//   const [product, setProduct] = useState(null);
//   const [config, setConfig] = useState(null);
//   const [quote, setQuote] = useState(null);
//   const [error, setError] = useState("");
//   const debounced = useDebounce(config, 250);

//   // Load the product, then start with sensible defaults
//   useEffect(() => {
//     api
//       .get(`/products/${slug}`)
//       .then(({ data }) => {
//         setProduct(data);
//         setConfig({
//           width: data.size.defaultWidth,
//           height: data.size.defaultHeight,
//           material: data.materials[0].key,
//           quantity: data.minQty,
//         });
//       })
//       .catch(() => setError("Product not found"));
//   }, [slug]);

//   // Ask the SERVER for the price whenever options change
//   //   useEffect(() => {
//   //     if (!debounced) return;
//   //     api
//   //       .post(`/products/${slug}/price`, debounced)
//   //       .then(({ data }) => {
//   //         setQuote(data);
//   //         setError("");
//   //       })
//   //       .catch((err) =>
//   //         setError(err.response?.data?.message || "Could not calculate price"),
//   //       );
//   //   }, [debounced, slug]);
//   useEffect(() => {
//     if (!debounced) return;
//     api
//       .post(`/products/${slug}/price`, debounced)
//       .then(({ data }) => {
//         setQuote(data);
//         setError("");
//       })
//       .catch((err) => {
//         setQuote(null); // never show an old price next to an error
//         setError(err.response?.data?.message || "Could not calculate price");
//       });
//   }, [debounced, slug]);

//   if (!product || !config) {
//     return <p className="p-10 text-center font-mono">{error || "Loading…"}</p>;
//   }
//   const clamp = (v, min, max) => Math.min(max, Math.max(min, Number(v) || min));
//   const { size } = product;
//   const set = (key) => (e) => setConfig({ ...config, [key]: e.target.value });
//   //   const w = Number(config.width) || product.size.defaultWidth;
//   //   const h = Number(config.height) || product.size.defaultHeight;
//   const w = clamp(config.width, size.minWidth, size.maxWidth);
//   const h = clamp(config.height, size.minHeight, size.maxHeight);

//   const PriceBlock = (
//     <div>
//       <p className="font-display text-3xl sm:text-4xl font-bold">
//         {quote ? (
//           <AnimatedNumber
//             value={quote.total}
//             format={(v) => formatPaise(Math.round(v))}
//           />
//         ) : (
//           "—"
//         )}
//       </p>
//       <p className="font-mono text-xs text-ink/60">
//         {quote
//           ? `incl. ${quote.gstRate}% GST · ${formatPaise(quote.perUnitInclTax)} each`
//           : "Enter valid options"}
//       </p>
//     </div>
//   );

//   return (
//     <section className="mx-auto max-w-6xl px-4 py-10 pb-32 lg:pb-10">
//       <Link
//         to="/products"
//         className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider mb-6 hover:text-accent-dark"
//       >
//         <ArrowLeft size={14} /> All products
//       </Link>

//       <div className="grid gap-8 lg:grid-cols-2">
//         {/* Live preview */}
//         <div className="lg:sticky lg:top-24 self-start">
//           <div
//             className="rounded-2xl bg-ink h-72 sm:h-96 flex items-center justify-center p-8"
//             style={{
//               backgroundImage:
//                 "linear-gradient(rgba(255,255,255,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.05) 1px,transparent 1px)",
//               backgroundSize: "24px 24px",
//             }}
//           >
//             <div
//               className="relative bg-cream rounded-sm transition-all duration-300"
//               style={{
//                 aspectRatio: `${w} / ${h}`,
//                 height: h >= w ? "100%" : "auto",
//                 width: w > h ? "100%" : "auto",
//                 maxWidth: "100%",
//                 maxHeight: "100%",
//               }}
//             >
//               <div className="absolute inset-[6%] border border-dashed border-accent-dark rounded-sm flex items-center justify-center">
//                 <span className="font-mono text-[10px] sm:text-xs text-accent-dark text-center px-2">
//                   PRINT AREA
//                   <br />
//                   {w} × {h} mm
//                 </span>
//               </div>
//             </div>
//           </div>
//           <p className="mt-3 font-mono text-xs text-ink/60">
//             Bleed {product.print.bleedMm} mm · {product.print.dpi} DPI · dashed
//             line = safe zone
//           </p>
//         </div>

//         {/* Configurator */}
//         <div>
//           <p className="font-mono text-xs tracking-[0.2em] uppercase text-accent-dark mb-2">
//             Configure
//           </p>
//           <h1 className="font-display text-4xl font-bold">{product.name}</h1>
//           <p className="mt-2 text-ink/70">{product.description}</p>

//           <div className="mt-8 grid grid-cols-2 gap-4">
//             {/* <Input
//               label={`Width (mm)`}
//               type="number"
//               value={config.width}
//               onChange={set("width")}
//               min={size.minWidth}
//               max={size.maxWidth}
//             />
//             <Input
//               label={`Height (mm)`}
//               type="number"
//               value={config.height}
//               onChange={set("height")}
//               min={size.minHeight}
//               max={size.maxHeight}
//             /> */}
//             <Input
//               label="Width (mm)"
//               type="number"
//               value={config.width}
//               onChange={set("width")}
//               onBlur={() =>
//                 setConfig({
//                   ...config,
//                   width: clamp(config.width, size.minWidth, size.maxWidth),
//                 })
//               }
//               min={size.minWidth}
//               max={size.maxWidth}
//             />

//             <Input
//               label="Height (mm)"
//               type="number"
//               value={config.height}
//               onChange={set("height")}
//               onBlur={() =>
//                 setConfig({
//                   ...config,
//                   height: clamp(config.height, size.minHeight, size.maxHeight),
//                 })
//               }
//               min={size.minHeight}
//               max={size.maxHeight}
//             />

//             <div className="col-span-2">
//               <Select
//                 label="Material"
//                 value={config.material}
//                 onChange={set("material")}
//                 options={product.materials.map((m) => ({
//                   value: m.key,
//                   label: m.label,
//                 }))}
//               />
//             </div>

//             <div className="col-span-2">
//               {/* <Input
//                 label={`Quantity (${product.minQty}–${product.maxQty})`}
//                 type="number"
//                 value={config.quantity}
//                 onChange={set("quantity")}
//                 min={product.minQty}
//                 max={product.maxQty}
//               /> */}

//               <Input
//                 label={`Quantity (${product.minQty}–${product.maxQty})`}
//                 type="number"
//                 value={config.quantity}
//                 onChange={set("quantity")}
//                 onBlur={() =>
//                   setConfig({
//                     ...config,
//                     quantity: clamp(
//                       config.quantity,
//                       product.minQty,
//                       product.maxQty,
//                     ),
//                   })
//                 }
//                 min={product.minQty}
//                 max={product.maxQty}
//               />
//             </div>
//           </div>

//           {error && (
//             <p className="mt-4 text-red-600 text-sm" role="alert">
//               {error}
//             </p>
//           )}
//           <p className=" font-mono text-xs text-ink/60 mt-2">
//             Allowed: {size.minWidth}–{size.maxWidth} mm wide, {size.minHeight}–
//             {size.maxHeight} mm high
//           </p>
//           {/* Price panel */}
//           <div className="mt-8 rounded-2xl border border-line bg-white/60 p-6">
//             {PriceBlock}

//             {quote && quote.discountPercent > 0 && (
//               <p className="mt-3 text-sm text-accent-dark font-medium">
//                 Volume discount applied: {quote.discountPercent}% off (−
//                 {formatPaise(quote.discount)})
//               </p>
//             )}

//             {quote?.nextTier && (
//               <div className="mt-4">
//                 <p className="text-sm">
//                   Add {quote.nextTier.moreNeeded} more to save{" "}
//                   {quote.nextTier.percent}%
//                 </p>
//                 <div className="mt-2 h-2 rounded-full bg-line overflow-hidden">
//                   <div
//                     className="h-full bg-accent transition-all duration-300"
//                     style={{
//                       width: `${Math.min(100, (quote.quantity / quote.nextTier.minQty) * 100)}%`,
//                     }}
//                   />
//                 </div>
//               </div>
//             )}

//             <ul className="mt-5 font-mono text-xs text-ink/60 space-y-1">
//               {product.discountTiers.map((t) => (
//                 <li key={t.minQty}>
//                   {t.minQty}+ units → {t.percent}% off
//                 </li>
//               ))}
//               <div className="lg:hidden mt-5">
//                 <Button
//                   to={`/upload/${slug}`}
//                   state={{ config, quote }}
//                   variant="outline"
//                   className="w-full"
//                 >
//                   Upload finished artwork
//                 </Button>
//               </div>
//             </ul>

//             {/* <div className="hidden lg:block mt-6">

//               <Button
//                 to={`/design/${slug}`}
//                 state={{ config, quote }}
//                 className="w-full"
//               >
//                 Continue to design
//               </Button>
//             </div> */}
//             <div className="hidden lg:block mt-6 space-y-3">
//               <Button
//                 to={`/design/${slug}`}
//                 state={{ config, quote }}
//                 className="w-full"
//               >
//                 Continue to design
//               </Button>
//               <Button
//                 to={`/upload/${slug}`}
//                 state={{ config, quote }}
//                 variant="outline"
//                 className="w-full"
//               >
//                 Upload finished artwork
//               </Button>
//             </div>
//           </div>
//         </div>
//       </div>

//       {/* Mobile sticky bar */}
//       <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-cream border-t border-line px-4 py-3 flex items-center justify-between gap-4">
//         {PriceBlock}
//         <Button to={`/design/${slug}`} state={{ config, quote }}>
//           Design
//         </Button>
//       </div>
//     </section>
//   );
// }
import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, Loader2 } from "lucide-react";
import api from "../lib/api";
import { formatPaise } from "../lib/format";
import useDebounce from "../hooks/useDebounce";
import Button from "../components/ui/Button";
import Input from "../components/ui/Input";
import Select from "../components/ui/Select";
import AnimatedNumber from "../components/ui/AnimatedNumber";

// Keeps a typed value inside its allowed range
const clamp = (v, min, max) => Math.min(max, Math.max(min, Number(v) || min));

export default function ProductDetail() {
  const { slug } = useParams();
  const [product, setProduct] = useState(null);
  const [config, setConfig] = useState(null);
  const [quote, setQuote] = useState(null);
  const [error, setError] = useState("");
  const debounced = useDebounce(config, 250);

  // Load the product, then start with sensible defaults
  useEffect(() => {
    api
      .get(`/products/${slug}`)
      .then(({ data }) => {
        setProduct(data);
        setConfig({
          width: data.size.defaultWidth,
          height: data.size.defaultHeight,
          material: data.materials[0].key,
          quantity: data.minQty,
        });
      })
      .catch(() => setError("Product not found"));
  }, [slug]);

  // Ask the SERVER for the price whenever options change
  useEffect(() => {
    if (!debounced) return;
    api
      .post(`/products/${slug}/price`, debounced)
      .then(({ data }) => {
        setQuote(data);
        setError("");
      })
      .catch((err) => {
        setQuote(null); // never show an old price next to an error
        setError(err.response?.data?.message || "Could not calculate price");
      });
  }, [debounced, slug]);

  if (!product || !config) {
    return error ? (
      <p className="p-10 text-center font-mono">{error}</p>
    ) : (
      <Loader2 size={24} className="mx-auto animate-spin text-accent-dark" />
    );
  }

  const { size } = product;
  const set = (key) => (e) => setConfig({ ...config, [key]: e.target.value });

  // Safe values for the preview and for the next pages (designer / upload)
  const w = clamp(config.width, size.minWidth, size.maxWidth);
  const h = clamp(config.height, size.minHeight, size.maxHeight);
  const ready = {
    width: w,
    height: h,
    material: config.material,
    quantity: Math.round(
      clamp(config.quantity, product.minQty, product.maxQty),
    ),
  };

  const PriceBlock = (
    <div>
      <p className="font-display text-3xl sm:text-4xl font-bold">
        {quote ? (
          <AnimatedNumber
            value={quote.total}
            format={(v) => formatPaise(Math.round(v))}
          />
        ) : (
          "—"
        )}
      </p>
      <p className="font-mono text-xs text-ink/60">
        {quote
          ? `incl. ${quote.gstRate}% GST · ${formatPaise(quote.perUnitInclTax)} each`
          : "Enter valid options"}
      </p>
    </div>
  );

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 pb-32 lg:pb-10">
      <Link
        to="/products"
        className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider mb-6 hover:text-accent-dark"
      >
        <ArrowLeft size={14} /> All products
      </Link>

      <div className="grid gap-8 lg:grid-cols-2">
        {/* Live preview */}
        <div className="lg:sticky lg:top-24 self-start">
          <div
            className="rounded-2xl bg-ink h-72 sm:h-96 flex items-center justify-center p-8"
            style={{
              backgroundImage:
                "linear-gradient(rgba(255,255,255,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.05) 1px,transparent 1px)",
              backgroundSize: "24px 24px",
            }}
          >
            <div
              className="relative bg-cream rounded-sm transition-all duration-300"
              style={{
                aspectRatio: `${w} / ${h}`,
                height: h >= w ? "100%" : "auto",
                width: w > h ? "100%" : "auto",
                maxWidth: "100%",
                maxHeight: "100%",
              }}
            >
              <div className="absolute inset-[6%] border border-dashed border-accent-dark rounded-sm flex items-center justify-center">
                <span className="font-mono text-[10px] sm:text-xs text-accent-dark text-center px-2">
                  PRINT AREA
                  <br />
                  {w} × {h} mm
                </span>
              </div>
            </div>
          </div>
          <p className="mt-3 font-mono text-xs text-ink/60">
            Bleed {product.print.bleedMm} mm · {product.print.dpi} DPI · dashed
            line = safe zone
          </p>
        </div>

        {/* Configurator */}
        <div>
          <p className="font-mono text-xs tracking-[0.2em] uppercase text-accent-dark mb-2">
            Configure
          </p>
          <h1 className="font-display text-4xl font-bold">{product.name}</h1>
          <p className="mt-2 text-ink/70">{product.description}</p>

          <div className="mt-8 grid grid-cols-2 gap-4">
            <Input
              label="Width (mm)"
              type="number"
              value={config.width}
              onChange={set("width")}
              onBlur={() =>
                setConfig({
                  ...config,
                  width: clamp(config.width, size.minWidth, size.maxWidth),
                })
              }
              min={size.minWidth}
              max={size.maxWidth}
            />
            <Input
              label="Height (mm)"
              type="number"
              value={config.height}
              onChange={set("height")}
              onBlur={() =>
                setConfig({
                  ...config,
                  height: clamp(config.height, size.minHeight, size.maxHeight),
                })
              }
              min={size.minHeight}
              max={size.maxHeight}
            />

            <div className="col-span-2">
              <Select
                label="Material"
                value={config.material}
                onChange={set("material")}
                options={product.materials.map((m) => ({
                  value: m.key,
                  label: m.label,
                }))}
              />
            </div>

            <div className="col-span-2">
              <Input
                label={`Quantity (${product.minQty}–${product.maxQty})`}
                type="number"
                value={config.quantity}
                onChange={set("quantity")}
                onBlur={() =>
                  setConfig({
                    ...config,
                    // whole numbers only, because the server rejects decimals
                    quantity: Math.round(
                      clamp(config.quantity, product.minQty, product.maxQty),
                    ),
                  })
                }
                min={product.minQty}
                max={product.maxQty}
              />
            </div>

            <p className="col-span-2 -mt-2 font-mono text-xs text-ink/60">
              Allowed: {size.minWidth}–{size.maxWidth} mm wide, {size.minHeight}
              –{size.maxHeight} mm high
            </p>
          </div>

          {error && (
            <p className="mt-4 text-red-600 text-sm" role="alert">
              {error}
            </p>
          )}

          {/* Price panel */}
          <div className="mt-8 rounded-2xl border border-line bg-white/60 p-6">
            {PriceBlock}

            {quote && quote.discountPercent > 0 && (
              <p className="mt-3 text-sm text-accent-dark font-medium">
                Volume discount applied: {quote.discountPercent}% off (−
                {formatPaise(quote.discount)})
              </p>
            )}

            {quote?.nextTier && (
              <div className="mt-4">
                <p className="text-sm">
                  Add {quote.nextTier.moreNeeded} more to save{" "}
                  {quote.nextTier.percent}%
                </p>
                <div className="mt-2 h-2 rounded-full bg-line overflow-hidden">
                  <div
                    className="h-full bg-accent transition-all duration-300"
                    style={{
                      width: `${Math.min(100, (quote.quantity / quote.nextTier.minQty) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            )}

            <ul className="mt-5 font-mono text-xs text-ink/60 space-y-1">
              {product.discountTiers.map((t) => (
                <li key={t.minQty}>
                  {t.minQty}+ units → {t.percent}% off
                </li>
              ))}
            </ul>

            {/* Mobile: the sticky bar only has room for "Design", so upload lives here */}
            <div className="lg:hidden mt-5">
              <Button
                to={`/upload/${slug}`}
                state={{ config: ready, quote }}
                variant="outline"
                className="w-full cursor-pointer"
              >
                Upload finished artwork
              </Button>
            </div>

            {/* Desktop actions */}
            <div className="hidden lg:block mt-6 space-y-3">
              <Button
                to={`/design/${slug}`}
                state={{ config: ready, quote }}
                className="w-full cursor-pointer"
              >
                Continue to design
              </Button>
              <Button
                to={`/upload/${slug}`}
                state={{ config: ready, quote }}
                variant="outline"
                className="w-full cursor-pointer"
              >
                Upload finished artwork
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile sticky bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-cream border-t border-line px-4 py-3 flex items-center justify-between gap-4">
        {PriceBlock}
        <Button to={`/design/${slug}`} state={{ config: ready, quote }}>
          Design
        </Button>
      </div>
    </section>
  );
}

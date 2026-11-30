import { useEffect, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { Loader2, Lock } from "lucide-react";
import api from "../lib/api";
import Button from "../components/ui/Button";
import PriceBreakdown from "../components/PriceBreakdown";

export default function Checkout() {
  const { designId } = useParams();
  const [design, setDesign] = useState(null);
  const [product, setProduct] = useState(null);
  const [quote, setQuote] = useState(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState(200);
  const [busy, setBusy] = useState(false);
  const [params] = useSearchParams();
  const reorderOf = params.get("reorder");
  const navigate = useNavigate();
  useEffect(() => {
    (async () => {
      try {
        const { data: d } = await api.get(`/designs/${designId}`);
        const [{ data: p }, { data: q }] = await Promise.all([
          api.get(`/products/${d.productSlug}`),
          api.post(`/products/${d.productSlug}/price`, d.config),
        ]);
        setDesign(d);
        setProduct(p);
        setQuote(q);
      } catch (err) {
        setStatus(err.response?.status || 500);
        setError(err.response?.data?.message || "Could not load your order");
      }
    })();
  }, [designId]);

  const pay = async () => {
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post("/orders/checkout", { designId });
      window.location.assign(data.url); // off to Stripe
    } catch (err) {
      setError(err.response?.data?.message || "Could not start checkout");
      setBusy(false);
    }
  };

  if (!design || !quote)
    return (
      <div className="p-10 items-center ">
        {error ? (
          <p className="p-10 text-center font-mono">{error} </p>
        ) : (
          <Loader2
            size={24}
            className="mx-auto animate-spin text-accent-dark"
          />
        )}
      </div>
    );

  const { config } = design;
  const material = product.materials.find(
    (m) => m.key === config.material,
  )?.label;

  return (
    <section className="mx-auto max-w-4xl px-4 py-12">
      <p className="font-mono text-xs tracking-[0.2em] uppercase text-accent-dark mb-2">
        § Checkout
      </p>
      <h1 className="font-display text-4xl font-bold">
        Review &{" "}
        <span className="font-serif italic font-normal text-accent">pay.</span>
      </h1>

      <div className="mt-8 grid gap-8 md:grid-cols-2">
        <div className="rounded-2xl border border-line bg-white/60 p-5">
          {design.thumbnail ? (
            <img
              src={design.thumbnail}
              alt="Your design"
              className="w-full rounded-lg border border-line"
            />
          ) : (
            <div className="h-48 rounded-lg bg-line" />
          )}
          <p className="mt-4 font-display text-xl font-bold">{product.name}</p>
          <p className="text-sm text-ink/70">
            {config.width} × {config.height} mm · {material} · {config.quantity}{" "}
            units
          </p>
          {/* <Link
            to={`/design/${product.slug}`}
            state={{ config }}
            className="mt-3 inline-block font-mono text-xs uppercase tracking-wider underline text-accent-dark"
          >
            Edit design
          </Link> */}
          {reorderOf ? (
            <p className="mt-3 font-mono text-xs text-accent-dark">
              Reorder: your approved artwork is reused.
            </p>
          ) : (
            <Link
              to={
                design.source === "upload"
                  ? `/upload/${product.slug}?from=${design._id}`
                  : `/design/${product.slug}`
              }
              //   to={`/design/${product.slug}?from=${design._id}`}
              state={{ config }}
              className="mt-3 inline-block font-mono text-xs uppercase tracking-wider underline text-accent-dark"
            >
              Edit design
            </Link>
          )}
        </div>

        <div className="rounded-2xl border border-line bg-white/60 p-5 self-start">
          <PriceBreakdown quote={quote} />
          {error && (
            <p className="mt-3 text-red-600 text-sm" role="alert">
              {error}
            </p>
          )}
          {/* {status===401 && (
             <Button
            type="button"
            
              onClick={() => {
                // Handle change quantity action
                navigate(` /orders/${o._id}/reorder`)
              }}
            className="w-full mt-4"
          >
            Change Quantity
          </Button>
          )} */}
          <Button
            type="button"
            onClick={pay}
            disabled={busy}
            className="w-full mt-4 cursor-pointer"
          >
            <Lock size={16} />{" "}
            {busy ? "Redirecting…" : "Pay securely with Stripe"}
          </Button>
          <p className="mt-3 font-mono text-xs text-ink/60 text-center">
            Payment is handled by Stripe. We never see your card.
          </p>
        </div>
      </div>
    </section>
  );
}

// import { useEffect, useState } from "react";
// import { Link, useParams, useSearchParams } from "react-router-dom";
// import { Lock, Minus, Plus } from "lucide-react";
// import api from "../lib/api";
// import Button from "../components/ui/Button";
// import PriceBreakdown from "../components/PriceBreakdown";

// export default function Checkout() {
//   const { designId } = useParams();

//   const [design, setDesign] = useState(null);
//   const [product, setProduct] = useState(null);
//   const [quote, setQuote] = useState(null);
//   const [error, setError] = useState("");

//   const [busy, setBusy] = useState(false);
//   const [quantityBusy, setQuantityBusy] = useState(false);

//   const [quantity, setQuantity] = useState(1);

//   const [params] = useSearchParams();
//   const reorderOf = params.get("reorder");

//   useEffect(() => {
//     (async () => {
//       try {
//         const { data: d } = await api.get(`/designs/${designId}`);

//         const [{ data: p }, { data: q }] = await Promise.all([
//           api.get(`/products/${d.productSlug}`),
//           api.post(`/products/${d.productSlug}/price`, d.config),
//         ]);

//         setDesign(d);
//         setProduct(p);
//         setQuote(q);
//         setQuantity(Number(d.config.quantity) || 1);
//       } catch (err) {
//         setError(err.response?.data?.message || "Could not load your order");
//       }
//     })();
//   }, [designId]);

//   // Increase / Decrease quantity
//   const updateQuantity = async (newQuantity) => {
//     if (newQuantity < 1 || newQuantity === quantity || quantityBusy || busy) {
//       return;
//     }

//     setQuantityBusy(true);
//     setError("");

//     try {
//       const updatedConfig = {
//         ...design.config,
//         quantity: newQuantity,
//       };

//       // Recalculate price with updated quantity
//       const { data: updatedQuote } = await api.post(
//         `/products/${design.productSlug}/price`,
//         updatedConfig,
//       );

//       setQuantity(newQuantity);
//       setQuote(updatedQuote);

//       // Update local design config
//       setDesign((prev) => ({
//         ...prev,
//         config: updatedConfig,
//       }));
//     } catch (err) {
//       setError(err.response?.data?.message || "Could not update quantity");
//     } finally {
//       setQuantityBusy(false);
//     }
//   };

//   // Stripe checkout
//   const pay = async () => {
//     setBusy(true);
//     setError("");

//     try {
//       const { data } = await api.post("/orders/checkout", {
//         designId,
//         quantity,
//       });

//       window.location.assign(data.url);
//     } catch (err) {
//       setError(err.response?.data?.message || "Could not start checkout");
//       setBusy(false);
//     }
//   };

//   if (!design || !quote || !product) {
//     return <p className="p-10 text-center font-mono">{error || "Loading…"}</p>;
//   }

//   const { config } = design;

//   const material = product.materials?.find(
//     (m) => m.key === config.material,
//   )?.label;

//   return (
//     <section className="mx-auto max-w-4xl px-4 py-12">
//       <p className="font-mono text-xs tracking-[0.2em] uppercase text-accent-dark mb-2">
//         § Checkout
//       </p>

//       <h1 className="font-display text-4xl font-bold">
//         Review &{" "}
//         <span className="font-serif italic font-normal text-accent">pay.</span>
//       </h1>

//       <div className="mt-8 grid gap-8 md:grid-cols-2">
//         {/* Product Details */}
//         <div className="rounded-2xl border border-line bg-white/60 p-5">
//           {design.thumbnail ? (
//             <img
//               src={design.thumbnail}
//               alt="Your design"
//               className="w-full rounded-lg border border-line"
//             />
//           ) : (
//             <div className="h-48 rounded-lg bg-line" />
//           )}

//           <p className="mt-4 font-display text-xl font-bold">{product.name}</p>

//           <p className="text-sm text-ink/70">
//             {config.width} × {config.height} mm · {material}
//           </p>

//           {/* Quantity Selector */}
//           <div className="mt-5 flex items-center justify-between">
//             <div>
//               <p className="font-display font-semibold">Quantity</p>
//               <p className="text-xs text-ink/60">Select your required units</p>
//             </div>

//             <div className="flex items-center gap-3 rounded-xl border border-line p-1">
//               <button
//                 type="button"
//                 onClick={() => updateQuantity(quantity - 1)}
//                 disabled={quantity <= 1 || quantityBusy || busy}
//                 className="flex h-9 w-9 items-center justify-center rounded-lg border border-line transition hover:bg-line disabled:cursor-not-allowed disabled:opacity-40"
//                 aria-label="Decrease quantity"
//               >
//                 <Minus size={16} />
//               </button>

//               <span className="min-w-8 text-center font-semibold tabular-nums">
//                 {quantityBusy ? "..." : quantity}
//               </span>

//               <button
//                 type="button"
//                 onClick={() => updateQuantity(quantity + 1)}
//                 disabled={quantityBusy || busy}
//                 className="flex h-9 w-9 items-center justify-center rounded-lg border border-line transition hover:bg-line disabled:cursor-not-allowed disabled:opacity-40"
//                 aria-label="Increase quantity"
//               >
//                 <Plus size={16} />
//               </button>
//             </div>
//           </div>

//           <p className="mt-2 text-xs text-ink/60">{quantity} units selected</p>

//           {/* Edit Design / Reorder */}
//           {reorderOf ? (
//             <p className="mt-3 font-mono text-xs text-accent-dark">
//               Reorder: your approved artwork is reused.
//             </p>
//           ) : (
//             <Link
//               to={`/design/${product.slug}?from=${design._id}`}
//               state={{
//                 config: {
//                   ...config,
//                   quantity,
//                 },
//               }}
//               className="mt-3 inline-block font-mono text-xs uppercase tracking-wider underline text-accent-dark"
//             >
//               Edit design
//             </Link>
//           )}
//         </div>

//         {/* Price Details */}
//         <div className="rounded-2xl border border-line bg-white/60 p-5 self-start">
//           <PriceBreakdown quote={quote} />

//           {error && (
//             <p className="mt-3 text-red-600 text-sm" role="alert">
//               {error}
//             </p>
//           )}

//           <Button
//             type="button"
//             onClick={pay}
//             disabled={busy || quantityBusy}
//             className="w-full mt-4"
//           >
//             <Lock size={16} />{" "}
//             {busy ? "Redirecting…" : "Pay securely with Stripe"}
//           </Button>

//           <p className="mt-3 font-mono text-xs text-ink/60 text-center">
//             Payment is handled by Stripe. We never see your card.
//           </p>
//         </div>
//       </div>
//     </section>
//   );
// }

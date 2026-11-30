import { useEffect, useState } from "react";
import { Loader2, X } from "lucide-react";
import api from "../lib/api";
import { divisions } from "../data/divisions";
import SectionHeading from "../components/ui/SectionHeading";

export const galleryImage = (id) =>
  `${api.defaults.baseURL}/gallery/${id}/image`;

export default function Gallery() {
  const [division, setDivision] = useState("");
  const [items, setItems] = useState(null);
  const [open, setOpen] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setItems(null);
    api
      .get("/gallery", { params: division ? { division } : {} })
      .then((r) => {
        setItems(r.data);
        setError("");
      })
      .catch(() => setError("Could not load the gallery"));
  }, [division]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const chip = (value, label) => (
    <button
      key={value}
      onClick={() => setDivision(value)}
      aria-pressed={division === value}
      className={`cursor-pointer min-h-10 px-4 rounded-full border font-mono text-xs uppercase tracking-wider shrink-0 transition-colors ${division === value ? "bg-ink text-cream border-ink" : "border-line hover:border-accent"}`}
    >
      {label}
    </button>
  );

  return (
    <section className="mx-auto max-w-6xl px-4 py-16">
      <SectionHeading
        label="§ Gallery · Live work"
        title="Real print,"
        accent="real results."
        text="Recent work from all six divisions."
      />

      <div
        className="flex gap-2 overflow-x-auto pb-2 -mx-4 px-4"
        role="group"
        aria-label="Filter by product family"
      >
        {chip("", "All")}
        {divisions.map((d) => chip(d.slug, d.name))}
      </div>

      {error && (
        <p role="alert" className="mt-6 text-red-600">
          {error}
        </p>
      )}
      {!items ? (
        <Loader2 size={24} className="mx-auto animate-spin text-accent-dark" />
      ) : items.length === 0 ? (
        <p className="mt-8 text-ink/70">No work in this family yet.</p>
      ) : (
        <ul className="mt-8 columns-1 sm:columns-2 lg:columns-3 gap-4">
          {items.map((it) => (
            <li key={it._id} className="mb-4 break-inside-avoid">
              <button
                onClick={() => setOpen(it)}
                className="cursor-pointer group block w-full text-left rounded-2xl overflow-hidden border border-line bg-white/60"
              >
                <img
                  src={galleryImage(it._id)}
                  alt={`${it.title}: ${it.caption}`}
                  loading="lazy"
                  className="w-full transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <span className="block p-4">
                  <span className="block font-display font-bold">
                    {it.title}
                  </span>
                  <span className="block font-mono text-[11px] uppercase text-accent-dark">
                    {divisions.find((d) => d.slug === it.division)?.name}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={open.title}
          onClick={() => setOpen(null)}
          className="fixed inset-0 z-[60] bg-ink/90 grid place-items-center p-4"
        >
          <button
            autoFocus
            aria-label="Close"
            onClick={() => setOpen(null)}
            className="cursor-pointer absolute top-4 right-4 p-2 text-cream"
          >
            <X size={28} />
          </button>
          <figure
            onClick={(e) => e.stopPropagation()}
            className="max-w-3xl w-full"
          >
            <img
              src={galleryImage(open._id)}
              alt={`${open.title}: ${open.caption}`}
              className="w-full max-h-[75vh] object-contain rounded-xl"
            />
            <figcaption className="mt-3 text-cream">
              <b className="font-display">{open.title}</b>
              <span className="block text-sm text-cream/70">
                {open.caption}
              </span>
            </figcaption>
          </figure>
        </div>
      )}
    </section>
  );
}

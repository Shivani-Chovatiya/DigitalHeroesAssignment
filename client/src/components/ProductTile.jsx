import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";

export default function ProductTile({ item, index }) {
  const Icon = item.icon;
  return (
    <Link
      to={`/products/${item.slug}`}
      className="group relative block rounded-2xl border border-line bg-white/50 p-6 min-h-52 transition hover:-translate-y-1 hover:border-accent hover:shadow-lg"
    >
      <span className="font-mono text-xs text-accent-dark">0{index + 1}</span>
      <Icon className="mt-6 mb-4 text-accent-dark" size={32} />
      <h3 className="font-display text-xl font-bold">{item.name}</h3>
      <p className="mt-1 text-sm text-ink/70">{item.desc}</p>
      <ArrowUpRight className="absolute top-5 right-5 opacity-0 group-hover:opacity-100 transition" />
    </Link>
  );
}

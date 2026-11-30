import { NavLink } from "react-router-dom";

const TABS = [
  ["/admin", "Pipeline", true],
  ["/admin/reports", "Reports"],
  ["/admin/users", "Users"],
  ["/admin/products", "Products"],
  ["/admin/gallery", "Gallery"],
];

export default function AdminNav() {
  return (
    <nav
      aria-label="Admin sections"
      className="mb-8 flex gap-2 border-b border-line overflow-x-auto"
    >
      {TABS.map(([to, label, end]) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            `px-4 min-h-11 inline-flex items-center shrink-0 font-mono text-xs uppercase tracking-wider border-b-2 -mb-px ${isActive ? "border-accent font-bold" : "border-transparent text-ink/60 hover:text-ink"}`
          }
        >
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

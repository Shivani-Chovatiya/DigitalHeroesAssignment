import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { Menu, X } from "lucide-react";
import Button from "../ui/Button";
import { useAuth } from "../../context/AuthContext";

const links = [
  { to: "/products", label: "Products" },
  { to: "/gallery", label: "Gallery" },
  { to: "/dashboard", label: "Dashboard" },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();
  const nav =
    user?.role === "admin"
      ? [
          ...links.filter((l) => l.to !== "/dashboard"),
          { to: "/admin", label: "Admin" },
        ]
      : links;
  return (
    <header className="sticky top-0 z-50 bg-cream/90 backdrop-blur border-b border-line">
      <div className="mx-auto max-w-6xl px-4 h-16 flex items-center justify-between">
        <Link to="/" className="font-display font-bold text-xl">
          digital<span className="text-accent">.</span>heroes
        </Link>

        <nav className="hidden md:flex items-center gap-8">
          {nav.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className="font-mono text-sm uppercase tracking-wider hover:text-accent-dark"
            >
              {l.label}
            </NavLink>
          ))}
          {/* <Button to="/login" variant="dark" className="min-h-10 px-5">
            Sign in
          </Button> */}
          {user ? (
            <Button
              variant="dark"
              onClick={logout}
              className="min-h-10 px-5 cursor-pointer"
            >
              Logout
            </Button>
          ) : (
            <Button to="/login" variant="dark" className="min-h-10 px-5">
              Sign in
            </Button>
          )}
        </nav>

        <button
          className="md:hidden p-2 cursor-pointer"
          onClick={() => setOpen(!open)}
          aria-label="Menu"
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>

      {open && (
        <nav className="md:hidden border-t border-line bg-cream px-4 py-4 flex flex-col gap-4">
          {links.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              onClick={() => setOpen(false)}
              className="font-display text-lg"
            >
              {l.label}
            </Link>
          ))}
          {/* <Button to="/login" onClick={() => setOpen(false)}>
            Sign in
          </Button> */}
          {user ? (
            <Button onClick={logout} className="min-h-10 px-5 cursor-pointer">
              Logout
            </Button>
          ) : (
            <Button to="/login" className="min-h-10 px-5">
              Sign in
            </Button>
          )}
        </nav>
      )}
    </header>
  );
}

import { Link } from "react-router-dom";

const styles = {
  primary: "bg-accent text-ink hover:bg-accent-dark hover:text-white",
  dark: "bg-ink text-cream hover:bg-accent hover:text-ink",
  outline:
    "border border-current hover:bg-accent hover:text-ink hover:border-accent",
};

export default function Button({
  to,
  variant = "primary",
  className = "",
  children,
  ...props
}) {
  const cls = `inline-flex cursor-pointer items-center justify-center gap-2 min-h-11 px-6 rounded-full font-display font-medium transition-colors duration-200 ${styles[variant]} ${className}`;
  return to ? (
    <Link to={to} className={cls} {...props}>
      {children}
    </Link>
  ) : (
    <button className={cls} {...props}>
      {children}
    </button>
  );
}

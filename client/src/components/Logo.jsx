// Digital Heroes logo: a "D" with a flowing hero cape, plus the wordmark.
// Pure SVG and text, so it stays crisp at any size and needs no image file.

export function LogoMark({ size = 36, ring = false, title, className = "" }) {
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {/* badge (a faint ring keeps it visible on dark backgrounds) */}
      <rect
        x=".5"
        y=".5"
        width="47"
        height="47"
        rx="11.5"
        fill="#0b0b14"
        stroke={ring ? "#f4f0e8" : "none"}
        strokeOpacity=".25"
      />
      {/* the cape */}
      <path
        fill="#6ba37e"
        d="M14 12 C8.5 13.5 6 19 7 25 C7.8 29.5 6.8 34 3.5 38.5 C8 38.8 12 37.8 14 36 Z"
      />
      {/* the D */}
      <path
        fillRule="evenodd"
        fill="#f4f0e8"
        d="M14 12 H25 A12 12 0 0 1 25 36 H14 Z M20 18 H25 A6 6 0 0 1 25 30 H20 Z"
      />
      {/* registration dot, a nod to print */}
      <circle cx="38.5" cy="9.5" r="2.2" fill="#6ba37e" />
    </svg>
  );
}

/**
 * variant "dark"  = dark text, for light backgrounds (navbar)
 * variant "light" = light text, for dark backgrounds (footer, hero)
 */
export default function Logo({
  variant = "dark",
  showText = true,
  size = 36,
  className = "",
}) {
  const light = variant === "light";
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark
        size={size}
        ring={light}
        title={showText ? undefined : "Digital Heroes"}
      />
      {showText && (
        <span className={`leading-none ${light ? "text-cream" : "text-ink"}`}>
          <span
            className="block font-display font-bold tracking-tight"
            style={{ fontSize: size * 0.6 }}
          >
            Digital<span className="text-accent"></span>
          </span>
          <span
            className={`mt-1 block font-mono uppercase ${light ? "text-accent" : "text-accent-dark"}`}
            style={{
              fontSize: Math.max(8, size * 0.27),
              letterSpacing: "0.32em",
            }}
          >
            Heroes
          </span>
        </span>
      )}
    </span>
  );
}

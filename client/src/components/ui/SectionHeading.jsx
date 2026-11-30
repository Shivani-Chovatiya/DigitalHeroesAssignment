export default function SectionHeading({ label, title, accent, text }) {
  return (
    <div className="mb-10 max-w-2xl">
      <p className="font-mono text-xs tracking-[0.2em] uppercase text-accent-dark mb-3">
        {label}
      </p>
      <h2 className="font-display text-4xl sm:text-5xl font-bold leading-tight">
        {title}{" "}
        <span className="font-serif italic font-normal text-accent">
          {accent}
        </span>
      </h2>
      {text && <p className="mt-4 text-ink/70">{text}</p>}
    </div>
  );
}

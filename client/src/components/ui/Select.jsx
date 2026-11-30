export default function Select({ label, options, ...props }) {
  return (
    <label className="block">
      <span className="font-mono text-xs uppercase tracking-wider text-ink/70">
        {label}
      </span>
      <select
        {...props}
        className="mt-1 w-full min-h-11 rounded-xl border border-line bg-white px-4 outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

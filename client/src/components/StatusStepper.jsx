const STEPS = ["order", "artwork", "proof", "production", "completed"];
const LABELS = {
  order: "Order",
  artwork: "Artwork",
  proof: "Proof",
  production: "Production",
  completed: "Done",
};

export default function StatusStepper({ status }) {
  const current = Math.max(0, STEPS.indexOf(status));
  return (
    <ol className="flex items-center gap-1 overflow-x-auto pb-1">
      {STEPS.map((s, i) => (
        <li key={s} className="flex items-center gap-1 shrink-0">
          <span
            className={`grid place-items-center w-6 h-6 rounded-full text-[10px] font-mono ${i <= current ? "bg-accent text-ink" : "bg-line text-ink/50"}`}
          >
            {i + 1}
          </span>
          <span
            className={`font-mono text-[11px] uppercase ${i === current ? "text-ink font-bold" : "text-ink/50"}`}
          >
            {LABELS[s]}
          </span>
          {i < STEPS.length - 1 && <span className="w-4 h-px bg-line" />}
        </li>
      ))}
    </ol>
  );
}

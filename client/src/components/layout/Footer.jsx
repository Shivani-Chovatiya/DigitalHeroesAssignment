import Logo from "../Logo";

export default function Footer() {
  return (
    <footer className="bg-ink text-cream/70 mt-24">
      <div className="mx-auto max-w-6xl px-4 py-10 flex flex-col sm:flex-row justify-between gap-4 font-mono text-xs uppercase tracking-wider">
        <Logo variant="light" size={32} />
        <span>© 2026 Digital Heroes · Print platform</span>
        <span>Six divisions · One platform</span>
      </div>
    </footer>
  );
}

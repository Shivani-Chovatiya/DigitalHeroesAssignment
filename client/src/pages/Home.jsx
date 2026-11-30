import Button from "../components/ui/Button";
import Reveal from "../components/ui/Reveal";
import SectionHeading from "../components/ui/SectionHeading";
import ProductTile from "../components/ProductTile";
import { divisions } from "../data/divisions";

const steps = ["Configure", "Design", "Approve proof", "Pay & track"];

export default function Home() {
  return (
    <>
      {/* Hero */}
      <section className="bg-ink text-cream">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:py-32">
          <p className="font-mono text-xs tracking-[0.2em] uppercase text-accent mb-4">
            § 00 · Web-to-print platform
          </p>
          <h1 className="font-display text-5xl sm:text-7xl font-bold leading-[1.05] max-w-3xl">
            Print,{" "}
            <span className="font-serif italic font-normal text-accent">
              without limits.
            </span>
          </h1>
          <p className="mt-6 max-w-xl text-cream/70">
            Configure, design and order from six print divisions. Instant
            prices, live proofs, one click to reorder.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button to="/products">Start an order</Button>
            <Button to="/gallery" variant="outline">
              See our work
            </Button>
          </div>
        </div>
      </section>

      {/* Product hub */}
      <section className="mx-auto max-w-6xl px-4 pt-20">
        <SectionHeading
          label="§ 01 · Product hub"
          title="Six divisions,"
          accent="one platform."
          text="Pick a range to configure and get an instant price."
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {divisions.map((d, i) => (
            <Reveal key={d.slug} delay={i * 0.05}>
              <ProductTile item={d} index={i} />
            </Reveal>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-4 pt-24">
        <SectionHeading
          label="§ 02 · How it works"
          title="From idea to"
          accent="print-ready."
        />
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <Reveal key={s} delay={i * 0.08}>
              <li className="rounded-2xl border border-line p-6">
                <span className="font-mono text-accent-dark text-sm">
                  0{i + 1}
                </span>
                <p className="font-display text-xl font-bold mt-2">{s}</p>
              </li>
            </Reveal>
          ))}
        </ol>
      </section>
    </>
  );
}

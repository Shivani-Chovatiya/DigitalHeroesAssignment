import SectionHeading from "../components/ui/SectionHeading";
import Reveal from "../components/ui/Reveal";
import ProductTile from "../components/ProductTile";
import { divisions } from "../data/divisions";

export default function Products() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-16">
      <SectionHeading
        label="  01 · Product hub"
        title="Choose a"
        accent="range."
        text="Configure any product and see the price instantly."
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {divisions.map((d, i) => (
          <Reveal key={d.slug} delay={i * 0.05}>
            <ProductTile item={d} index={i} />
          </Reveal>
        ))}
      </div>
    </section>
  );
}

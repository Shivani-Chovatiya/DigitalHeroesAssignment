import { useSearchParams } from "react-router-dom";
import Button from "../components/ui/Button";

export default function OrderCancelled() {
  const [params] = useSearchParams();
  const design = params.get("design");
  const reorder = params.get("reorder");
  return (
    <section className="mx-auto max-w-xl px-4 py-20 text-center">
      <h1 className="font-display text-4xl font-bold">
        Payment{" "}
        <span className="font-serif italic font-normal text-accent">
          cancelled.
        </span>
      </h1>
      <p className="mt-4 text-ink/70">
        No money was taken. Your design is saved, so you can pick up where you
        left off.
      </p>
      <div className="mt-8 flex justify-center gap-3">
        {design && (
          <Button
            // to={`/checkout/${design}`}
            to={`/checkout/${design}${reorder ? `?reorder=${reorder}` : ""}`}
          >
            Back to checkout
          </Button>
        )}
        <Button to="/products" variant="outline">
          Browse products
        </Button>
      </div>
    </section>
  );
}

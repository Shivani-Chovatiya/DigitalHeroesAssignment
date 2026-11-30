const GST_RATE = Number(process.env.GST_RATE) || 18;

const fail = (msg) => Object.assign(new Error(msg), { status: 400 });

/**
 * Calculates a price. All money is returned in PAISE (integers) to avoid
 * floating-point errors, and Stripe also wants the smallest currency unit.
 */
function calculatePrice(product, input) {
  const width = Number(input.width);
  const height = Number(input.height);
  const quantity = Number(input.quantity);
  const { size } = product;

  if (!(width >= size.minWidth && width <= size.maxWidth))
    throw fail(
      `Width must be between ${size.minWidth} and ${size.maxWidth} mm`,
    );
  if (!(height >= size.minHeight && height <= size.maxHeight))
    throw fail(
      `Height must be between ${size.minHeight} and ${size.maxHeight} mm`,
    );
  if (
    !Number.isInteger(quantity) ||
    quantity < product.minQty ||
    quantity > product.maxQty
  )
    throw fail(
      `Quantity must be a whole number between ${product.minQty} and ${product.maxQty}`,
    );

  const material = product.materials.find((m) => m.key === input.material);
  if (!material) throw fail("Invalid material");

  const areaCm2 = (width * height) / 100;
  const unitExTax =
    (product.basePrice + areaCm2 * product.ratePerCm2) * material.multiplier;
  const unitPrice = Math.round(unitExTax * 100);

  const subtotal = unitPrice * quantity;

  // Volume discount: highest tier whose floor is reached
  const tiers = [...product.discountTiers].sort((a, b) => a.minQty - b.minQty);
  const active = [...tiers].reverse().find((t) => quantity >= t.minQty);
  const discountPercent = active ? active.percent : 0;
  const discount = Math.round((subtotal * discountPercent) / 100);

  const net = subtotal - discount;
  const gst = Math.round((net * GST_RATE) / 100);
  const total = net + gst;

  const next = tiers.find((t) => t.minQty > quantity);

  return {
    currency: "INR",
    quantity,
    unitPrice,
    subtotal,
    discountPercent,
    discount,
    net,
    gstRate: GST_RATE,
    gst,
    total, // GST-inclusive
    perUnitInclTax: Math.round(total / quantity),
    nextTier: next
      ? {
          minQty: next.minQty,
          percent: next.percent,
          moreNeeded: next.minQty - quantity,
        }
      : null,
  };
}

module.exports = { calculatePrice, GST_RATE };

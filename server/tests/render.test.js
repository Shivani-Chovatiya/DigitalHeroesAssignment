const assert = require("node:assert");
const {
  renderDesign,
  buildPdf,
  findPlaceholders,
} = require("../services/renderer");

(async () => {
  const doc = {
    widthMm: 50,
    heightMm: 50,
    bleedMm: 3,
    pxPerMm: 10,
    canvas: {
      objects: [
        {
          type: "IText",
          text: "{{number}}",
          left: 280,
          top: 280,
          originX: "center",
          originY: "center",
          width: 200,
          height: 80,
          scaleX: 1,
          scaleY: 1,
          fontSize: 80,
          fontFamily: "Inter",
          fill: "#000000",
        },
      ],
    },
  };
  assert.deepStrictEqual(findPlaceholders(doc.canvas), ["number"]);

  const out = await renderDesign(doc, {
    dpi: 300,
    images: new Map(),
    row: { number: "1234567890123" },
  });
  assert.strictEqual(out.widthPx, 661); // 56 mm (50 + 2 x 3 mm bleed) at 300 DPI
  assert.strictEqual(out.png.slice(1, 4).toString(), "PNG");
  assert.strictEqual(out.warnings.length, 0); // a long number shrinks to fit instead of overflowing

  const pdf = await buildPdf(out.png, doc, "test");
  assert.strictEqual(pdf.slice(0, 4).toString(), "%PDF");
  console.log("Render tests passed");
})();

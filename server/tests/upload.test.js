const assert = require("node:assert");
const { PDFDocument } = require("pdf-lib");
const {
  detectFormat,
  assertSafeSvg,
  placement,
  normalizeUpload,
} = require("../services/uploadService");

(async () => {
  // Real contents are checked, not just the extension
  assert.throws(
    () =>
      detectFormat("fake.png", Buffer.from("this is not a png file at all")),
    /real PNG/,
  );
  assert.throws(
    () => detectFormat("notes.txt", Buffer.from("hello")),
    /PDF, SVG, AI or PNG/,
  );
  assert.throws(
    () => detectFormat("old.ai", Buffer.from("%!PS-Adobe-3.0 EPSF-3.0")),
    /PDF compatibility/,
  );
  assert.strictEqual(detectFormat("ok.ai", Buffer.from("%PDF-1.6 ....")), "ai");

  // SVG safety
  assert.throws(
    () =>
      assertSafeSvg(
        '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
      ),
    /scripts/,
  );
  assert.throws(
    () =>
      assertSafeSvg('<svg><image href="https://evil.example/x.png"/></svg>'),
    /external/,
  );
  assert.throws(
    () => assertSafeSvg('<svg onload="x()"></svg>'),
    /event handlers/,
  );
  assert.doesNotThrow(() =>
    assertSafeSvg(
      '<svg xmlns:xlink="http://www.w3.org/1999/xlink"><defs><linearGradient id="g"/></defs><rect fill="url(#g)"/><use xlink:href="#a"/></svg>',
    ),
  );

  // Placement maths: a 2:1 image in a 56 x 56 mm box
  const fit = placement({
    aw: 1000,
    ah: 500,
    box: { w: 56, h: 56 },
    fit: "fit",
  });
  assert.strictEqual(Math.round(fit.dpi), 454);
  assert.ok(Math.abs(fit.top - 140) < 0.001 && Math.abs(fit.left) < 0.001);
  assert.strictEqual(
    Math.round(
      placement({ aw: 1000, ah: 500, box: { w: 56, h: 56 }, fit: "fill" }).dpi,
    ),
    227,
  );

  // SVG -> PNG at print resolution (56 mm at 300 DPI = 661 px)
  const svg = Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><rect width="200" height="100" fill="#0b0b14"/><circle cx="50" cy="50" r="30" fill="#6ba37e"/></svg>',
  );
  const a = await normalizeUpload("svg", svg, {
    box: { w: 56, h: 56 },
    dpi: 300,
  });
  assert.strictEqual(a.png.subarray(1, 4).toString(), "PNG");
  assert.deepStrictEqual(
    [a.widthPx, a.heightPx, a.kind],
    [1322, 661, "vector"],
  );

  // PDF -> PNG
  const pdf = await PDFDocument.create();
  pdf
    .addPage([200, 100])
    .drawRectangle({ x: 10, y: 10, width: 60, height: 60 });
  const b = await normalizeUpload("pdf", Buffer.from(await pdf.save()), {
    box: { w: 56, h: 56 },
    dpi: 300,
  });
  assert.strictEqual(b.png.subarray(1, 4).toString(), "PNG");
  assert.ok(Math.abs(b.widthPx - 1322) <= 1 && Math.abs(b.heightPx - 661) <= 1);

  console.log("Upload tests passed");
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

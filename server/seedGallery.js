require("dotenv").config();
const { createCanvas } = require("@napi-rs/canvas");
require("./services/renderer"); // registers the fonts
const connectDB = require("./config/db");
const GalleryItem = require("./models/GalleryItem");
const storage = require("./services/storage");

const rr = (g, x, y, w, h, r) => {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
};

function draw({ shape, bg, fg, line1, line2 }) {
  const W = 800,
    H = 600;
  const c = createCanvas(W, H),
    g = c.getContext("2d");
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = "rgba(255,255,255,.07)";
  for (let x = 0; x <= W; x += 40) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, H);
    g.stroke();
  }
  for (let y = 0; y <= H; y += 40) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.stroke();
  }

  g.fillStyle = fg;
  g.strokeStyle = fg;
  g.textAlign = "center";
  g.textBaseline = "middle";
  if (shape === "label") {
    rr(g, 170, 140, 460, 320, 44);
    g.fill();
  }
  if (shape === "bib") {
    g.fillRect(130, 120, 540, 360);
  }
  if (shape === "plate") {
    rr(g, 150, 150, 500, 300, 70);
    g.fill();
  }
  if (shape === "stamp") {
    g.lineWidth = 14;
    g.beginPath();
    g.arc(400, 300, 190, 0, 7);
    g.stroke();
    g.lineWidth = 4;
    g.beginPath();
    g.arc(400, 300, 160, 0, 7);
    g.stroke();
  }
  if (shape === "trophy") {
    g.beginPath();
    g.arc(400, 230, 120, 0, 7);
    g.fill();
    g.fillRect(378, 340, 44, 90);
    rr(g, 290, 430, 220, 50, 10);
    g.fill();
  }
  if (shape === "laser") {
    rr(g, 140, 120, 520, 360, 24);
    g.fill();
    g.fillStyle = bg;
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.arc(200 + i * 80, 170, 14, 0, 7);
      g.fill();
      g.beginPath();
      g.arc(200 + i * 80, 430, 14, 0, 7);
      g.fill();
    }
  }
  if (shape === "bib") {
    g.fillStyle = bg;
    for (const [x, y] of [
      [160, 150],
      [640, 150],
      [160, 450],
      [640, 450],
    ]) {
      g.beginPath();
      g.arc(x, y, 9, 0, 7);
      g.fill();
    }
  }

  g.fillStyle = shape === "stamp" ? fg : bg;
  if (shape === "trophy") g.fillStyle = bg;
  const cy = shape === "trophy" ? 230 : 300;
  g.font = '86px "Space Grotesk"';
  g.fillText(line1, 400, cy - 14);
  g.font = '28px "JetBrains Mono"';
  g.fillText(line2, 400, cy + 64);
  g.fillStyle = "rgba(255,255,255,.45)";
  g.font = '16px "JetBrains Mono"';
  g.fillText("SAMPLE ARTWORK", 400, 560);
  return c.encode("png");
}

const SPECS = [
  {
    division: "labels-stickers",
    title: "Honey jar labels",
    caption: "Waterproof vinyl, 60 mm round-corner label",
    shape: "label",
    bg: "#0b0b14",
    fg: "#f4c95d",
    line1: "HONEY",
    line2: "RAW · 250 G",
  },
  {
    division: "labels-stickers",
    title: "Holographic sticker pack",
    caption: "Die-cut holographic stickers",
    shape: "label",
    bg: "#1b2a3a",
    fg: "#c9a7ff",
    line1: "STAR",
    line2: "HOLO · 50 MM",
  },
  {
    division: "race-numbers",
    title: "Trail 10K bibs",
    caption: "Tear-proof paper bibs with CSV numbering",
    shape: "bib",
    bg: "#0b0b14",
    fg: "#f4f0e8",
    line1: "1042",
    line2: "TRAIL 10K",
  },
  {
    division: "race-numbers",
    title: "City run bibs",
    caption: "Tyvek bibs, 1,200 runners merged from CSV",
    shape: "bib",
    bg: "#c8884a",
    fg: "#fff7e8",
    line1: "0087",
    line2: "CITY RUN",
  },
  {
    division: "mtb-boards",
    title: "Enduro number plates",
    caption: "Corrugated plastic number boards",
    shape: "plate",
    bg: "#0b0b14",
    fg: "#6ba37e",
    line1: "07",
    line2: "ENDURO · ELITE",
  },
  {
    division: "mtb-boards",
    title: "Downhill plates",
    caption: "Foam PVC plates for a race series",
    shape: "plate",
    bg: "#27333a",
    fg: "#f4f0e8",
    line1: "113",
    line2: "DOWNHILL",
  },
  {
    division: "stamps",
    title: "Studio stamp",
    caption: "Pre-inked round stamp, 40 mm",
    shape: "stamp",
    bg: "#0b0b14",
    fg: "#e0584c",
    line1: "STUDIO",
    line2: "EST. 2026",
  },
  {
    division: "stamps",
    title: "Approved stamp",
    caption: "Self-inking office stamp",
    shape: "stamp",
    bg: "#f4f0e8",
    fg: "#3f7a55",
    line1: "PAID",
    line2: "ACCOUNTS",
  },
  {
    division: "trophies",
    title: "Champions trophy",
    caption: "Engraved acrylic and metal award",
    shape: "trophy",
    bg: "#0b0b14",
    fg: "#d9b24c",
    line1: "1ST",
    line2: "",
  },
  {
    division: "trophies",
    title: "Fun-run awards",
    caption: "Wooden medals and plinths",
    shape: "trophy",
    bg: "#3b2a1f",
    fg: "#e8c9a0",
    line1: "FUN",
    line2: "",
  },
  {
    division: "laser-cut",
    title: "Engraved name plates",
    caption: "3 mm plywood, laser engraved",
    shape: "laser",
    bg: "#0b0b14",
    fg: "#d9b283",
    line1: "MAKERS",
    line2: "PLYWOOD 3 MM",
  },
  {
    division: "laser-cut",
    title: "Acrylic signage",
    caption: "Cut acrylic with mounting holes",
    shape: "laser",
    bg: "#14323a",
    fg: "#8fd3e0",
    line1: "OPEN",
    line2: "ACRYLIC 3 MM",
  },
];

(async () => {
  await connectDB();
  for (const old of await GalleryItem.find({ seeded: true }))
    await storage.remove(old.image.fileId);
  await GalleryItem.deleteMany({ seeded: true });

  for (const s of SPECS) {
    const png = await draw(s);
    const fileId = await storage.save(png, `seed-${s.division}`, {
      kind: "gallery",
    });
    await GalleryItem.create({
      title: s.title,
      division: s.division,
      caption: s.caption,
      image: { fileId, mime: "image/png" },
      seeded: true,
    });
  }
  console.log(`Seeded ${SPECS.length} gallery items`);
  process.exit(0);
})();

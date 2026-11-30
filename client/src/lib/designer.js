import { IText, FabricImage } from "fabric";

export const FONTS = [
  "Inter",
  "Space Grotesk",
  "JetBrains Mono",
  "Instrument Serif",
  "Arial",
];
export const SAFE_MM = 3; // safe zone inside the trim line
export const MIN_FONT_MM = 2; // about 6pt
export const MAX_FONT_MM = 150;

// All sizes are canvas pixels; K = pixels per mm
export const makeLimits = ({ K, W, H, bleedPx, safePx }) => ({
  K,
  W,
  H,
  safeW: W - 2 * (bleedPx + safePx),
  minFont: MIN_FONT_MM * K,
  maxFont: MAX_FONT_MM * K,
});

const remember = (o) => {
  o.__last = {
    left: o.left,
    top: o.top,
    scaleX: o.scaleX,
    scaleY: o.scaleY,
    angle: o.angle,
  };
};

function inside(o, W, H) {
  o.setCoords();
  const r = o.getBoundingRect();
  return (
    r.left >= -0.5 &&
    r.top >= -0.5 &&
    r.left + r.width <= W + 0.5 &&
    r.top + r.height <= H + 0.5
  );
}

// Push an object back inside the printable area
function nudgeInside(o, W, H) {
  o.setCoords();
  const r = o.getBoundingRect();
  let dx = 0,
    dy = 0;
  if (r.left < 0) dx = -r.left;
  else if (r.left + r.width > W) dx = W - (r.left + r.width);
  if (r.top < 0) dy = -r.top;
  else if (r.top + r.height > H) dy = H - (r.top + r.height);
  if (dx || dy) {
    o.set({ left: o.left + dx, top: o.top + dy });
    o.setCoords();
  }
}

// Per-placeholder fitting rule: min/max font size + shrink-to-fit
export function fitText(o, { safeW, minFont, maxFont }) {
  if (!(o instanceof IText)) return;
  o.set("fontSize", Math.min(maxFont, Math.max(minFont, o.fontSize)));
  while (o.getScaledWidth() > safeW && o.fontSize > minFont) {
    o.set("fontSize", Math.max(minFont, o.fontSize * 0.95));
  }
  o.setCoords();
}

// The core rule: nothing unprintable can exist
export function lockToPrintArea(canvas, limits) {
  const { W, H } = limits;
  canvas.selection = false; // single-object editing keeps the rules simple

  canvas.on("object:added", ({ target }) => remember(target));
  canvas.on("mouse:down", ({ target }) => target && remember(target));
  canvas.on("object:moving", ({ target }) => {
    nudgeInside(target, W, H);
    remember(target);
  });

  const guard = ({ target }) => {
    if (inside(target, W, H)) remember(target);
    else if (target.__last) {
      target.set(target.__last);
      target.setCoords();
    }
  };
  canvas.on("object:scaling", guard);
  canvas.on("object:rotating", guard);

  canvas.on("text:changed", ({ target }) => {
    fitText(target, limits);
    nudgeInside(target, W, H);
    canvas.requestRenderAll();
  });

  canvas.on("object:modified", ({ target }) => {
    if (target instanceof IText) {
      // Turn handle-scaling into a real font size so min/max rules apply
      target.set({
        fontSize: target.fontSize * target.scaleY,
        scaleX: 1,
        scaleY: 1,
      });
      fitText(target, limits);
      nudgeInside(target, W, H);
      canvas.requestRenderAll();
    }
    remember(target);
  });
}

export function addText(canvas, limits) {
  const t = new IText("Your text", {
    left: limits.W / 2,
    top: limits.H / 2,
    originX: "center",
    originY: "center",
    fontFamily: "Inter",
    fontSize: 8 * limits.K,
    fill: "#0b0b14",
  });
  t.setControlsVisibility({ ml: false, mr: false, mt: false, mb: false }); // no distorting stretch
  canvas.add(t);
  canvas.setActiveObject(t);
  canvas.requestRenderAll();
}

export async function addImage(canvas, dataUrl, { W, H }) {
  const img = await FabricImage.fromURL(dataUrl);
  const s = Math.min((W * 0.6) / img.width, (H * 0.6) / img.height, 1);
  img.set({
    left: W / 2,
    top: H / 2,
    originX: "center",
    originY: "center",
    scaleX: s,
    scaleY: s,
  });
  canvas.add(img);
  canvas.setActiveObject(img);
  canvas.requestRenderAll();
}

// Change properties from the side panel, but never break the print-area rule
export function applyProps(canvas, obj, props, limits) {
  const keys = [
    ...Object.keys(props),
    "left",
    "top",
    ...(obj instanceof IText ? ["fontSize"] : []),
  ];
  const prev = Object.fromEntries(keys.map((k) => [k, obj[k]]));
  obj.set(props);
  fitText(obj, limits);
  nudgeInside(obj, limits.W, limits.H);
  if (!inside(obj, limits.W, limits.H)) {
    obj.set(prev);
    obj.setCoords();
  }
  canvas.requestRenderAll();
}

export function readSelection(obj, K) {
  if (!obj) return null;
  const isText = obj instanceof IText;
  return {
    isText,
    text: isText ? obj.text : "",
    fontFamily: isText ? obj.fontFamily : "",
    fontSize: isText ? Math.round((obj.fontSize / K) * 10) / 10 : 0,
    fill: isText && typeof obj.fill === "string" ? obj.fill : "#000000",
  };
}
// Designs saved on another screen size are rescaled to the current canvas scale
export function rescaleCanvasJSON(json, f) {
  if (!f || Math.abs(f - 1) < 0.001) return json;
  return {
    ...json,
    objects: json.objects.map((o) => {
      const n = { ...o, left: o.left * f, top: o.top * f };
      if (["IText", "Textbox", "Text"].includes(o.type))
        n.fontSize = o.fontSize * f;
      else {
        n.scaleX = o.scaleX * f;
        n.scaleY = o.scaleY * f;
      }
      return n;
    }),
  };
}

// Re-apply the rules to objects loaded from JSON (control visibility is not saved)
export function prepareLoaded(canvas, limits) {
  canvas.getObjects().forEach((o) => {
    if (o instanceof IText) {
      o.setControlsVisibility({ ml: false, mr: false, mt: false, mb: false });
      fitText(o, limits);
    }
    nudgeInside(o, limits.W, limits.H);
    remember(o);
  });
}

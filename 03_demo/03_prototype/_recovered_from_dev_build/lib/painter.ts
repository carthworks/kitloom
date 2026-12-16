import type { DesignSpec, ZoneFill } from "./design";
import { BODY, BOX, COLLAR_BACK, COLLAR_FRONT, OUTLINE, SIDE_LEFT, SIDE_RIGHT } from "./jersey-shape";

/**
 * Paints jersey panels from a DesignSpec onto a 2D canvas.
 * Used for the live 3D texture (low res) and for print files (high res),
 * so preview and print can never drift apart.
 */

export type Side = "front" | "back";
export type PlayerText = { name: string; number: string };

const imageCache = new Map<string, HTMLImageElement>();

/** Returns the logo image if loaded; starts loading (and calls onReady) if not. */
function getImage(src: string, onReady?: () => void) {
  const cached = imageCache.get(src);
  if (cached) return cached.complete && cached.naturalWidth > 0 ? cached : null;
  const img = new Image();
  img.onload = () => onReady?.();
  img.src = src;
  imageCache.set(src, img);
  return null;
}

export function preloadImage(src: string) {
  return new Promise<void>((resolve) => {
    const img = getImage(src, () => resolve());
    if (img) resolve();
  });
}

function poly(ctx: CanvasRenderingContext2D, pts: [number, number][]) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

/** Fills the current clip with a zone's colours and pattern, in pattern-space units. */
function fillZone(ctx: CanvasRenderingContext2D, f: ZoneFill) {
  const { x, y, w, h } = { x: 0, y: 0, w: 240, h: 240 };
  ctx.fillStyle = f.base;
  ctx.fillRect(x, y, w, h);
  if (f.pattern === "solid") return;

  if (f.pattern === "gradient") {
    const a = (f.angle * Math.PI) / 180;
    const cx = 120, cy = 120, r = 130;
    const g = ctx.createLinearGradient(cx - Math.sin(a) * r, cy - Math.cos(a) * r, cx + Math.sin(a) * r, cy + Math.cos(a) * r);
    g.addColorStop(0, f.base);
    g.addColorStop(1, f.accent);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    return;
  }

  const s = f.scale; // 0.5..5, bigger = larger motif
  ctx.save();
  ctx.translate(120, 120);
  ctx.rotate((f.angle * Math.PI) / 180);
  ctx.translate(-120, -120);
  ctx.fillStyle = f.accent;
  ctx.strokeStyle = f.accent;
  const R = 200; // draw beyond the panel so rotation never leaves gaps
  const lo = 120 - R, hi = 120 + R;

  switch (f.pattern) {
    case "stripes": {
      const step = 10 * s;
      for (let i = lo; i < hi; i += step) ctx.fillRect(i, lo, step / 2, hi - lo);
      break;
    }
    case "hoops": {
      const step = 18 * s;
      for (let j = lo; j < hi; j += step) ctx.fillRect(lo, j, hi - lo, step / 2.5);
      break;
    }
    case "chevron": {
      const step = 14 * s;
      ctx.lineWidth = step / 3;
      for (let j = lo; j < hi; j += step) {
        ctx.beginPath();
        for (let i = lo, k = 0; i <= hi; i += step, k++) ctx.lineTo(i, j + (k % 2 ? step / 2 : 0));
        ctx.stroke();
      }
      break;
    }
    case "topo": {
      const step = 6 * s;
      ctx.lineWidth = Math.max(0.6, s * 0.5);
      for (let j = lo; j < hi; j += step) {
        ctx.beginPath();
        for (let i = lo; i <= hi; i += 4) {
          const yy = j + Math.sin(i / (12 * s) + j / 23) * 5 * s + Math.sin(i / (31 * s)) * 4 * s;
          i === lo ? ctx.moveTo(i, yy) : ctx.lineTo(i, yy);
        }
        ctx.stroke();
      }
      break;
    }
    case "halftone": {
      const step = 7 * s;
      for (let j = lo; j < hi; j += step)
        for (let i = lo; i < hi; i += step) {
          const t = (j - lo) / (hi - lo);
          ctx.beginPath();
          ctx.arc(i + ((j / step) % 2 ? step / 2 : 0), j, (step / 2.2) * t, 0, Math.PI * 2);
          ctx.fill();
        }
      break;
    }
    case "kolam": {
      const step = 12 * s;
      ctx.lineWidth = Math.max(0.6, s * 0.6);
      for (let j = lo; j < hi; j += step)
        for (let i = lo; i < hi; i += step) {
          ctx.beginPath();
          ctx.arc(i, j, step * 0.09, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(i + step / 2, j);
          ctx.lineTo(i + step, j + step / 2);
          ctx.lineTo(i + step / 2, j + step);
          ctx.lineTo(i, j + step / 2);
          ctx.closePath();
          ctx.stroke();
        }
      break;
    }
  }
  ctx.restore();
}

function drawText(
  ctx: CanvasRenderingContext2D,
  spec: DesignSpec,
  text: string,
  x: number,
  y: number,
  size: number,
) {
  if (!text) return;
  const family = spec.text.font === "Impact" ? "Impact, 'Arial Black', sans-serif" : `${spec.text.font}, Inter, sans-serif`;
  ctx.font = `800 ${size}px ${family}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = size * 0.12;
  ctx.strokeStyle = spec.text.outline;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = spec.text.color;
  ctx.fillText(text, x, y);
}

/**
 * Draws one panel into the given rectangle of the canvas.
 * (dx, dy, dw, dh) is where the panel's bounding box lands, in canvas pixels.
 */
export function drawPanel(
  ctx: CanvasRenderingContext2D,
  spec: DesignSpec,
  side: Side,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  player: PlayerText,
  onAssetReady?: () => void,
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(dx, dy, dw, dh);
  ctx.clip();
  // the 3D model's UVs already flip the back, so every panel is drawn as seen
  ctx.translate(dx, dy);
  ctx.scale(dw / BOX.w, dh / BOX.h);
  ctx.translate(-BOX.x, -BOX.y);

  // 1. sleeves fill everything first
  ctx.save();
  poly(ctx, OUTLINE);
  ctx.clip();
  fillZone(ctx, spec.zones.sleeves);
  ctx.restore();

  // 2. body
  ctx.save();
  poly(ctx, BODY);
  ctx.clip();
  fillZone(ctx, spec.zones.body);
  ctx.restore();

  // 3. side panels
  for (const p of [SIDE_LEFT, SIDE_RIGHT]) {
    ctx.save();
    poly(ctx, p);
    ctx.clip();
    fillZone(ctx, spec.zones.sidePanels);
    ctx.restore();
  }

  // 4. collar band
  const c = side === "front" ? COLLAR_FRONT : COLLAR_BACK;
  ctx.save();
  ctx.beginPath();
  ctx.arc(c.cx, c.cy, c.r + 5, 0, Math.PI);
  ctx.arc(c.cx, c.cy, c.r, Math.PI, 0, true);
  ctx.closePath();
  ctx.fillStyle = spec.zones.collar.base;
  ctx.fill();
  ctx.restore();

  // 5. text and logo
  if (side === "back") {
    drawText(ctx, spec, player.name.toUpperCase(), 120, 60, 17);
    drawText(ctx, spec, player.number, 120, 150, 72);
  } else {
    drawText(ctx, spec, spec.chestText.toUpperCase(), 120, 64, 13);
    drawText(ctx, spec, player.number, 120, 190, 36);
    if (spec.logo) {
      const img = getImage(spec.logo.dataUrl, onAssetReady);
      if (img) {
        const w = spec.logo.scale * 112;
        const h = (w * img.naturalHeight) / img.naturalWidth;
        const lx = 64 + spec.logo.x * 112 - w / 2;
        const ly = 22 + spec.logo.y * 210 - h / 2;
        ctx.drawImage(img, lx, ly, w, h);
      }
    }
  }
  ctx.restore();
}

/** Paints the 2:1 texture used by the 3D model: front on the left half, back on the right. */
export function paintTexture(
  canvas: HTMLCanvasElement,
  spec: DesignSpec,
  player: PlayerText,
  onAssetReady?: () => void,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  drawPanel(ctx, spec, "front", 0, 0, W / 2, H, player, onAssetReady);
  drawPanel(ctx, spec, "back", W / 2, 0, W / 2, H, player, onAssetReady);
}

/**
 * Renders one print-ready panel as a PNG blob.
 * widthPx controls resolution; at 2400 px a 60 cm panel is roughly 100 DPI.
 * The production worker should run this same code with skia-canvas at 300 DPI.
 */
export async function renderPanelPng(spec: DesignSpec, side: Side, player: PlayerText, widthPx = 2400) {
  if (spec.logo) await preloadImage(spec.logo.dataUrl);
  const h = Math.round((widthPx * BOX.h) / BOX.w);
  const canvas = document.createElement("canvas");
  canvas.width = widthPx;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  drawPanel(ctx, spec, side, 0, 0, widthPx, h, player);
  return new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b!), "image/png"));
}

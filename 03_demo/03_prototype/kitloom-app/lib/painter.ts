import type { DesignSpec, PartId, ZoneFill } from "./design";

/**
 * Paints garment parts from a DesignSpec onto 2D canvases.
 * The same code feeds the 3D textures, the flat previews and the print files,
 * so what the captain approves is exactly what the factory prints.
 */

export type PlayerText = { name: string; number: string };

/**
 * Pixel size of each part's panel at 1x. Aspect ratios match the 3D surfaces
 * (width = around the body, height = top to bottom), so artwork is not stretched.
 */
export const PART_SIZE: Record<PartId, { w: number; h: number }> = {
  front: { w: 1024, h: 1280 },
  back: { w: 1024, h: 1280 },
  sideLeft: { w: 320, h: 1024 },
  sideRight: { w: 320, h: 1024 },
  // set-in sleeves: around the arm by cap-to-cuff
  sleeveLeft: { w: 1024, h: 584 },
  sleeveRight: { w: 1024, h: 584 },
  collar: { w: 1536, h: 160 },
};

/** Fills the whole canvas with a part's colours and pattern. Pattern units scale with the canvas. */
export function fillPart(ctx: CanvasRenderingContext2D, f: ZoneFill, w: number, h: number) {
  ctx.save();
  const k = Math.max(w, h) / 240;
  ctx.translate((w - 240 * k) / 2, (h - 240 * k) / 2);
  ctx.scale(k, k);
  fillZone(ctx, f);
  ctx.restore();
}

/** Fills a 240 x 240 pattern-space square with colours and pattern. */
export function fillZone(ctx: CanvasRenderingContext2D, f: ZoneFill) {
  ctx.fillStyle = f.base;
  ctx.fillRect(-10, -10, 260, 260);
  if (f.pattern === "solid") return;

  if (f.pattern === "gradient") {
    const a = (f.angle * Math.PI) / 180;
    const cx = 120, cy = 120, r = 130;
    const g = ctx.createLinearGradient(cx - Math.sin(a) * r, cy - Math.cos(a) * r, cx + Math.sin(a) * r, cy + Math.cos(a) * r);
    g.addColorStop(0, f.base);
    g.addColorStop(1, f.accent);
    ctx.fillStyle = g;
    ctx.fillRect(-10, -10, 260, 260);
    return;
  }

  const s = f.scale;
  ctx.save();
  ctx.translate(120, 120);
  ctx.rotate((f.angle * Math.PI) / 180);
  ctx.translate(-120, -120);
  ctx.fillStyle = f.accent;
  ctx.strokeStyle = f.accent;
  const R = 200;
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
          if (i === lo) ctx.moveTo(i, yy);
          else ctx.lineTo(i, yy);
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

function drawText(ctx: CanvasRenderingContext2D, spec: DesignSpec, text: string, x: number, y: number, size: number) {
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
 * Composes one part: background fill, then the part's artwork overlay (rendered by Fabric.js),
 * then the roster-driven text (chest text, names and numbers).
 * The canvas may be any multiple of PART_SIZE; everything scales with it.
 */
export function composePart(
  canvas: HTMLCanvasElement,
  spec: DesignSpec,
  part: PartId,
  overlay: CanvasImageSource | null,
  player: PlayerText,
  opts: { guides?: boolean } = {},
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  fillPart(ctx, spec.parts[part], w, h);
  if (overlay) ctx.drawImage(overlay, 0, 0, w, h);

  if (part === "front") {
    drawText(ctx, spec, spec.chestText.toUpperCase(), w / 2, h * 0.24, h * 0.055);
    if (spec.frontNumber) drawText(ctx, spec, player.number, w / 2, h * 0.5, h * 0.13);
  }
  if (part === "back") {
    // below the shoulder line, where a back name sits on a real jersey
    drawText(ctx, spec, player.name.toUpperCase(), w / 2, h * 0.27, h * 0.07);
    drawText(ctx, spec, player.number, w / 2, h * 0.5, h * 0.25);
  }
  if (opts.guides) drawGuides(ctx, part, w, h);
}

/**
 * Standard decoration zones (x, y, w, h as fractions of the part canvas; y = 0 at the neck / sleeve cap).
 * Shown on the 3D preview only, never in print files.
 */
export const PLACEMENT_ZONES: Partial<Record<PartId, { label: string; box: [number, number, number, number] }[]>> = {
  front: [
    { label: "CHEST LOGO", box: [0.3, 0.165, 0.4, 0.13] },
    { label: "FRONT NUMBER", box: [0.39, 0.4, 0.22, 0.2] },
  ],
  back: [
    { label: "NAME", box: [0.3, 0.215, 0.4, 0.11] },
    { label: "NUMBER", box: [0.32, 0.36, 0.36, 0.28] },
  ],
  // on the outer side of the arm, turned a little to the front (visible from the front, as on a real kit)
  sleeveRight: [{ label: "SLEEVE PATCH", box: [0.5, 0.3, 0.22, 0.32] }],
  sleeveLeft: [{ label: "SLEEVE PATCH", box: [0.28, 0.3, 0.22, 0.32] }],
};

function drawGuides(ctx: CanvasRenderingContext2D, part: PartId, w: number, h: number) {
  const zones = PLACEMENT_ZONES[part];
  if (!zones) return;
  const unit = Math.max(w, h) / 1024;
  ctx.save();
  for (const { label, box } of zones) {
    const [x, y, bw, bh] = [box[0] * w, box[1] * h, box[2] * w, box[3] * h];
    ctx.setLineDash([10 * unit, 7 * unit]);
    ctx.lineWidth = 3.5 * unit;
    ctx.strokeStyle = "rgba(0,0,0,0.35)";
    ctx.strokeRect(x + 1.5 * unit, y + 1.5 * unit, bw, bh);
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.strokeRect(x, y, bw, bh);
    ctx.setLineDash([]);
    const size = Math.min(bh * 0.24, 22 * unit);
    ctx.font = `700 ${size}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.shadowColor = "rgba(0,0,0,0.45)";
    ctx.shadowBlur = 4 * unit;
    ctx.fillText(label, x + bw / 2, y + 6 * unit, bw - 8 * unit);
    ctx.shadowBlur = 0;
  }
  ctx.restore();
}

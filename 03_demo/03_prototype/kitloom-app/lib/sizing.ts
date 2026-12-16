import { armpitV, partOutline } from "./garment-data";
import type { BodyType, PartId, Size, SleeveType } from "./design";

/**
 * Size chart and graded cut pieces.
 * Each printable part becomes a real cut piece in centimetres, sized from the player's chest and length.
 * Values are a typical Indian teamwear chart; each factory should replace them with its own.
 */

export type SizeRow = { chest: number; length: number; sleeve: number };

/** Garment measurements in cm: chest = full circumference, length = shoulder to hem, sleeve = shoulder to cuff. */
export const SIZE_CHART: Record<BodyType, Record<Size, SizeRow>> = {
  male: {
    XS: { chest: 88, length: 66, sleeve: 19 },
    S: { chest: 94, length: 68, sleeve: 20 },
    M: { chest: 100, length: 70, sleeve: 21 },
    L: { chest: 106, length: 72, sleeve: 22 },
    XL: { chest: 112, length: 74, sleeve: 23 },
    XXL: { chest: 118, length: 76, sleeve: 24 },
    "3XL": { chest: 124, length: 78, sleeve: 25 },
  },
  female: {
    XS: { chest: 80, length: 60, sleeve: 16 },
    S: { chest: 86, length: 62, sleeve: 17 },
    M: { chest: 92, length: 64, sleeve: 18 },
    L: { chest: 98, length: 66, sleeve: 19 },
    XL: { chest: 104, length: 68, sleeve: 20 },
    XXL: { chest: 110, length: 70, sleeve: 21 },
    "3XL": { chest: 116, length: 72, sleeve: 22 },
  },
};

/** Radians of body circumference each panel's artwork canvas spans (see lib/body.ts UVs). */
const SPAN: Partial<Record<PartId, number>> = { front: Math.PI, back: Math.PI, sideLeft: 0.8, sideRight: 0.8 };

/** Size of a part's whole artwork canvas, in cm, for a given size. */
export function canvasCm(body: BodyType, part: PartId, size: Size, sleeve: SleeveType = "short") {
  const s = SIZE_CHART[body][size];
  if (part === "collar") return { w: s.chest * 0.42, h: 4 };
  // set-in sleeve: around the arm, and from the top of the sleeve cap down to the cuff
  if (part === "sleeveLeft" || part === "sleeveRight") return { w: s.chest * 0.4, h: s.sleeve * 1.1 };
  const span = SPAN[part]!;
  const h = part === "sideLeft" || part === "sideRight" ? s.length * armpitV(body, sleeve) : s.length;
  return { w: (span / (2 * Math.PI)) * s.chest, h };
}

export type CutPiece = {
  part: PartId;
  size: Size;
  /** Piece outline in cm, relative to the piece's own top-left (without seam allowance). */
  outline: [number, number][];
  /** Bounding box of the outline in cm. */
  w: number;
  h: number;
  /** Where the bounding box sits inside the artwork canvas, in cm. */
  offsetX: number;
  offsetY: number;
  canvas: { w: number; h: number };
  /** Area of the outline in cm², for fabric utilisation. */
  area: number;
};

function polygonArea(pts: [number, number][]) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    a += x1 * y2 - x2 * y1;
  }
  return Math.abs(a) / 2;
}

export function cutPiece(body: BodyType, part: PartId, size: Size, sleeve: SleeveType = "short"): CutPiece {
  const canvas = canvasCm(body, part, size, sleeve);
  const uv = partOutline(part, body, sleeve);
  const xs = uv.map(([u]) => u * canvas.w);
  const ys = uv.map(([, v]) => v * canvas.h);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const outline = uv.map(([u, v]) => [u * canvas.w - minX, v * canvas.h - minY] as [number, number]);
  return {
    part,
    size,
    outline,
    w: maxX - minX,
    h: maxY - minY,
    offsetX: minX,
    offsetY: minY,
    canvas,
    area: polygonArea(outline),
  };
}

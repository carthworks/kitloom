import JSZip from "jszip";
import { partsFor, sleeveOf, type DesignSpec, type PartId, type RosterEntry, type Size } from "./design";
import { nest, type NestResult } from "./nesting";
import { renderPart } from "./overlays";
import { PART_SIZE } from "./painter";
import { cutPiece, type CutPiece } from "./sizing";

/**
 * Builds the factory's cutting plan ("marker") for an order:
 * every player's pieces at their own size, nested on the roll, then rendered as print sheets.
 */

export type MarkerOptions = {
  rollWidth: number; // cm
  gap: number; // cm between pieces
  bleed: number; // cm of extra print around each piece (seam allowance)
  sheetLength: number; // cm, 0 = one continuous roll
  allowRotate: boolean;
  dpi: number;
  cutLines: boolean;
  labels: boolean;
};

export const DEFAULT_MARKER: MarkerOptions = {
  rollWidth: 160,
  gap: 1,
  bleed: 1,
  sheetLength: 300,
  allowRotate: false,
  dpi: 100,
  cutLines: true,
  labels: true,
};

export type MarkerPiece = CutPiece & {
  id: string;
  player: { name: string; number: string } | null; // null = same for everyone (sleeves etc.)
  playerLabel: string;
  /** Size in cm including bleed on every side. */
  bw: number;
  bh: number;
};

export type Marker = { pieces: MarkerPiece[]; result: NestResult; options: MarkerOptions };

const SHORT: Record<PartId, string> = {
  front: "FRONT",
  back: "BACK",
  sideLeft: "SIDE L",
  sideRight: "SIDE R",
  sleeveLeft: "SLEEVE L",
  sleeveRight: "SLEEVE R",
  collar: "COLLAR",
};

export function buildMarker(spec: DesignSpec, opts: MarkerOptions): Marker {
  const players: RosterEntry[] = spec.roster.length
    ? spec.roster
    : [{ id: "preview", name: spec.previewName, number: spec.previewNumber, size: "M", phone: "", paid: false }];
  const pieces: MarkerPiece[] = [];
  players.forEach((p, pi) => {
    const size = (p.size || "M") as Size;
    for (const part of partsFor(spec)) {
      const cp = cutPiece(spec.bodyType, part, size, sleeveOf(spec));
      const personal = part === "back" || (part === "front" && spec.frontNumber);
      pieces.push({
        ...cp,
        id: `${pi}-${part}`,
        player: personal ? { name: p.name, number: p.number } : null,
        playerLabel: `${p.number || "—"} ${p.name || "PLAYER"}`.trim(),
        bw: cp.w + 2 * opts.bleed,
        bh: cp.h + 2 * opts.bleed,
      });
    }
  });
  const result = nest(
    pieces.map((p) => ({ id: p.id, w: p.bw, h: p.bh, area: p.area, canRotate: true })),
    opts.rollWidth,
    { gap: opts.gap, sheetLength: opts.sheetLength, allowRotate: opts.allowRotate },
  );
  return { pieces, result, options: opts };
}

const cmToPx = (cm: number, dpi: number) => Math.round((cm / 2.54) * dpi);

/** Renders one sheet of the marker as a PNG blob, at the chosen DPI. */
export async function renderSheet(spec: DesignSpec, marker: Marker, sheet: number, onPiece?: () => void) {
  const { options: o, result, pieces } = marker;
  const sh = result.sheets[sheet];
  const W = cmToPx(o.rollWidth, o.dpi);
  const H = Math.max(1, cmToPx(sh.length, o.dpi));
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);

  const cache = new Map<string, HTMLCanvasElement>();
  for (const pl of result.placements.filter((p) => p.sheet === sheet)) {
    const pc = pieces.find((p) => p.id === pl.id)!;
    const px = (cm: number) => (cm / 2.54) * o.dpi;

    // artwork for this part at the needed resolution (shared parts render once)
    const key = `${pc.part}|${pc.player ? `${pc.player.name}#${pc.player.number}` : "*"}|${pc.size}`;
    let art = cache.get(key);
    if (!art) {
      const mult = px(pc.canvas.w) / PART_SIZE[pc.part].w;
      art = await renderPart(spec, pc.part, pc.player ?? { name: spec.previewName, number: spec.previewNumber }, Math.max(0.2, mult));
      cache.set(key, art);
    }

    // piece canvas: artwork masked to the cut outline plus bleed
    const bw = Math.ceil(px(pc.bw)), bh = Math.ceil(px(pc.bh));
    const piece = document.createElement("canvas");
    piece.width = bw;
    piece.height = bh;
    const pctx = piece.getContext("2d")!;
    const b = px(o.bleed);
    const path = new Path2D();
    pc.outline.forEach(([x, y], i) => (i ? path.lineTo(b + px(x), b + px(y)) : path.moveTo(b + px(x), b + px(y))));
    path.closePath();
    pctx.fillStyle = "#000";
    pctx.fill(path);
    pctx.lineJoin = "round";
    pctx.lineWidth = b * 2;
    pctx.stroke(path);
    pctx.globalCompositeOperation = "source-in";
    // the whole artwork canvas, positioned so the piece's box lines up (bleed extends the artwork)
    pctx.drawImage(art, b - px(pc.offsetX), b - px(pc.offsetY), px(pc.canvas.w), px(pc.canvas.h));
    pctx.globalCompositeOperation = "source-over";
    if (o.cutLines) {
      pctx.strokeStyle = "rgba(0,0,0,0.55)";
      pctx.lineWidth = Math.max(1, o.dpi / 100);
      pctx.setLineDash([px(0.4), px(0.3)]);
      pctx.stroke(path);
      pctx.setLineDash([]);
    }

    // place on the sheet (rotated 90° if the nest says so)
    ctx.save();
    ctx.translate(px(pl.x), px(pl.y));
    if (pl.rotated) {
      ctx.translate(bh, 0);
      ctx.rotate(Math.PI / 2);
    }
    ctx.drawImage(piece, 0, 0);
    ctx.restore();

    if (o.labels) {
      const label = `${SHORT[pc.part]} · ${pc.size} · ${pc.player ? pc.playerLabel : "ALL"}`;
      ctx.save();
      ctx.font = `600 ${Math.max(9, px(0.45))}px Inter, Arial, sans-serif`;
      ctx.fillStyle = "rgba(0,0,0,0.75)";
      ctx.textBaseline = "bottom";
      ctx.fillText(label, px(pl.x) + 2, px(pl.y + (pl.rotated ? pc.bw : pc.bh)) - 1, pl.rotated ? px(pc.bh) : px(pc.bw));
      ctx.restore();
    }
    onPiece?.();
  }
  return new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b!), "image/png"));
}

/** Vector cutting map: outlines, labels and sheet frames in cm. Opens in CorelDRAW, Illustrator or Inkscape. */
export function markerSvg(marker: Marker) {
  const { options: o, result, pieces } = marker;
  let y0 = 0;
  const parts: string[] = [];
  result.sheets.forEach((s) => {
    parts.push(`<g id="sheet-${s.index + 1}"><rect x="0" y="${y0}" width="${o.rollWidth}" height="${s.length}" fill="none" stroke="#0E7C7B" stroke-width="0.2"/>`);
    parts.push(`<text x="0.5" y="${y0 + 1.5}" font-size="1.2" fill="#0E7C7B">Sheet ${s.index + 1} · ${s.length.toFixed(1)} cm</text>`);
    for (const pl of result.placements.filter((p) => p.sheet === s.index)) {
      const pc = pieces.find((p) => p.id === pl.id)!;
      const pts = pc.outline
        .map(([x, y]) => {
          const lx = x + o.bleed, ly = y + o.bleed;
          return pl.rotated ? [pl.x + (pc.bh - ly), y0 + pl.y + lx] : [pl.x + lx, y0 + pl.y + ly];
        })
        .map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`)
        .join(" ");
      parts.push(`<polygon points="${pts}" fill="none" stroke="#000" stroke-width="0.1"/>`);
      const cx = pl.x + (pl.rotated ? pc.bh : pc.bw) / 2, cy = y0 + pl.y + (pl.rotated ? pc.bw : pc.bh) / 2;
      parts.push(`<text x="${cx.toFixed(2)}" y="${cy.toFixed(2)}" font-size="1.6" text-anchor="middle" fill="#FF6B2C">${SHORT[pc.part]} ${pc.size}</text>`);
      parts.push(`<text x="${cx.toFixed(2)}" y="${(cy + 2).toFixed(2)}" font-size="1.2" text-anchor="middle" fill="#333">${pc.player ? escapeXml(pc.playerLabel) : "ALL"}</text>`);
    }
    parts.push("</g>");
    y0 += s.length + 5;
  });
  const total = y0 - 5;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${o.rollWidth}cm" height="${total}cm" viewBox="0 0 ${o.rollWidth} ${total}">
${parts.join("\n")}
</svg>`;
}

function escapeXml(s: string) {
  return s.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);
}

export function cutListCsv(marker: Marker) {
  const rows = ["sheet,part,size,player,x_cm,y_cm,w_cm,h_cm,rotated"];
  for (const pl of marker.result.placements) {
    const pc = marker.pieces.find((p) => p.id === pl.id)!;
    rows.push([pl.sheet + 1, pc.part, pc.size, pc.player ? `"${pc.playerLabel}"` : "ALL", pl.x.toFixed(1), pl.y.toFixed(1), pc.bw.toFixed(1), pc.bh.toFixed(1), pl.rotated ? "yes" : "no"].join(","));
  }
  return rows.join("\n");
}

export async function buildMarkerZip(spec: DesignSpec, marker: Marker, code: string, fabricPerMetre: number, onProgress?: (done: number, total: number) => void) {
  const zip = new JSZip();
  const total = marker.result.placements.length;
  let done = 0;
  for (const s of marker.result.sheets) {
    const blob = await renderSheet(spec, marker, s.index, () => onProgress?.(++done, total));
    zip.file(`sheets/sheet_${String(s.index + 1).padStart(2, "0")}_${Math.round(s.length)}cm.png`, blob);
  }
  zip.file("cutting_map.svg", markerSvg(marker));
  zip.file("cut_list.csv", cutListCsv(marker));
  const o = marker.options;
  const metres = marker.result.totalLength / 100;
  zip.file(
    "summary.txt",
    [
      `${spec.teamName} — ${spec.kitName} (${code})`,
      `Fit: ${spec.bodyType === "male" ? "Men's" : "Women's"}`,
      `Roll width: ${o.rollWidth} cm · gap ${o.gap} cm · bleed ${o.bleed} cm · ${o.dpi} DPI`,
      `Pieces: ${marker.pieces.length} on ${marker.result.sheets.length} sheet(s)`,
      `Fabric: ${metres.toFixed(2)} m · utilisation ${(marker.result.utilisation * 100).toFixed(0)}%`,
      fabricPerMetre ? `Fabric cost: ₹${Math.round(metres * fabricPerMetre).toLocaleString("en-IN")} at ₹${fabricPerMetre}/m` : "Fabric cost: set ₹ per metre in factory settings",
      marker.result.unplaced.length ? `NOT PLACED (wider than the roll): ${marker.result.unplaced.length} pieces` : "",
    ]
      .filter(Boolean)
      .join("\n"),
  );
  return zip.generateAsync({ type: "blob" });
}

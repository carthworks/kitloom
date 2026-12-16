"use client";

import { PART_LABEL, partsFor, sleeveOf, type DesignSpec, type Size } from "./design";
import { renderPart } from "./overlays";
import { cutPiece } from "./sizing";

/**
 * Exports a design as one SVG at true product size: every cut piece for one size, its printed
 * artwork clipped to the piece outline, laid out on a roll. The SVG's units are centimetres
 * (width="…cm", viewBox in cm), so CorelDRAW, Illustrator and Inkscape open it at real scale.
 * A 10 cm bar is included to check the scale after printing.
 */
export async function buildDesignSvg(
  spec: DesignSpec,
  opts: { size: Size; player: { name: string; number: string }; rollWidthCm?: number; pxPerCm?: number },
) {
  const { size, player } = opts;
  const roll = Math.max(60, opts.rollWidthCm ?? 160);
  const gap = 2, margin = 2, label = 1.6;
  const parts = partsFor(spec);

  // shelf layout across the roll, tallest pieces first
  const pieces = parts.map((p) => cutPiece(spec.bodyType, p, size, sleeveOf(spec))).sort((a, b) => b.h - a.h);
  let x = margin, y = margin + 3, rowH = 0;
  const placed = pieces.map((pc) => {
    if (x + pc.w > roll - margin && x > margin) {
      x = margin;
      y += rowH + gap + label;
      rowH = 0;
    }
    const at = { pc, x, y };
    x += pc.w + gap;
    rowH = Math.max(rowH, pc.h);
    return at;
  });
  const W = roll;
  const H = y + rowH + label + margin;

  const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  const f = (n: number) => +n.toFixed(3);
  const out: string[] = [];
  out.push(`<?xml version="1.0" encoding="UTF-8"?>`);
  out.push(
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${f(W)}cm" height="${f(H)}cm" viewBox="0 0 ${f(W)} ${f(H)}">`,
  );
  out.push(`<title>${esc(`${spec.teamName} · ${spec.kitName} · size ${size}`)}</title>`);
  out.push(`<desc>KitLoom export at true scale: 1 unit = 1 cm. ${esc(player.name)} ${esc(player.number)}, ${spec.bodyType === "male" ? "men's" : "women's"} fit.</desc>`);
  out.push(`<defs>`);
  placed.forEach(({ pc, x, y }, i) => {
    const pts = pc.outline.map(([px, py]) => `${f(x + px)},${f(y + py)}`).join(" ");
    out.push(`<clipPath id="cut${i}"><polygon points="${pts}"/></clipPath>`);
  });
  out.push(`</defs>`);
  out.push(
    `<text x="${margin}" y="${margin + 1.2}" font-family="Arial, sans-serif" font-size="1.2" fill="#111827">${esc(`${spec.teamName} · ${spec.kitName} · size ${size} · ${player.name} ${player.number}`)}</text>`,
  );
  // 10 cm scale bar
  out.push(`<g id="scale-10cm"><rect x="${f(W - margin - 10)}" y="${margin}" width="10" height="0.4" fill="#111827"/><text x="${f(W - margin - 10)}" y="${margin + 1.6}" font-family="Arial, sans-serif" font-size="0.9" fill="#111827">10 cm</text></g>`);

  const pxPerCm = opts.pxPerCm ?? 40; // about 100 DPI: sharp on screen and for proofs
  for (let i = 0; i < placed.length; i++) {
    const { pc, x, y } = placed[i];
    const multiplier = Math.min(4, Math.max(0.5, (pc.canvas.w * pxPerCm) / 1024));
    const canvas = await renderPart(spec, pc.part, player, multiplier);
    const href = canvas.toDataURL("image/png");
    const pts = pc.outline.map(([px, py]) => `${f(x + px)},${f(y + py)}`).join(" ");
    out.push(`<g id="${pc.part}-${size}">`);
    out.push(
      `<image x="${f(x - pc.offsetX)}" y="${f(y - pc.offsetY)}" width="${f(pc.canvas.w)}" height="${f(pc.canvas.h)}" preserveAspectRatio="none" clip-path="url(#cut${i})" href="${href}" xlink:href="${href}"/>`,
    );
    out.push(`<polygon points="${pts}" fill="none" stroke="#111827" stroke-width="0.05"/>`);
    out.push(
      `<text x="${f(x)}" y="${f(y + pc.h + 1.1)}" font-family="Arial, sans-serif" font-size="0.9" fill="#4b5563">${esc(`${PART_LABEL[pc.part]} · ${size} · ${pc.w.toFixed(1)} × ${pc.h.toFixed(1)} cm`)}</text>`,
    );
    out.push(`</g>`);
  }
  out.push(`</svg>`);
  return new Blob([out.join("\n")], { type: "image/svg+xml" });
}

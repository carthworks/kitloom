/**
 * Rectangle nesting on a fabric roll (skyline, bottom-left fill).
 * Pieces are packed by their bounding box plus a gap; sheets start a new section of roll
 * when a sheet length limit is set (handy for printers that take files in fixed lengths).
 *
 * This is a fast first version. True-shape nesting (interlocking the curved pieces) can
 * replace it later with the same input and output.
 */

export type NestItem = { id: string; w: number; h: number; area: number; canRotate: boolean };
export type Placement = { id: string; sheet: number; x: number; y: number; w: number; h: number; rotated: boolean };
export type NestResult = {
  placements: Placement[];
  sheets: { index: number; length: number }[];
  totalLength: number;
  utilisation: number; // 0..1, real piece area over fabric used
  unplaced: string[];
};

type Seg = { x: number; y: number; w: number };

function fit(sky: Seg[], i: number, w: number, rollW: number) {
  const x = sky[i].x;
  if (x + w > rollW + 1e-6) return null;
  let y = 0;
  let remain = w;
  for (let j = i; j < sky.length && remain > 1e-6; j++) {
    y = Math.max(y, sky[j].y);
    remain -= sky[j].w;
  }
  if (remain > 1e-6) return null;
  return { x, y };
}

function place(sky: Seg[], x: number, y: number, w: number) {
  const out: Seg[] = [];
  const x2 = x + w;
  for (const s of sky) {
    const s2 = s.x + s.w;
    if (s2 <= x || s.x >= x2) {
      out.push(s);
      continue;
    }
    if (s.x < x) out.push({ x: s.x, y: s.y, w: x - s.x });
    if (s2 > x2) out.push({ x: x2, y: s.y, w: s2 - x2 });
  }
  out.push({ x, y, w });
  out.sort((a, b) => a.x - b.x);
  // merge neighbours at the same height
  const merged: Seg[] = [];
  for (const s of out) {
    const last = merged.at(-1);
    if (last && Math.abs(last.y - s.y) < 1e-6 && Math.abs(last.x + last.w - s.x) < 1e-6) last.w += s.w;
    else merged.push({ ...s });
  }
  return merged;
}

export function nest(items: NestItem[], rollWidth: number, opts: { gap?: number; sheetLength?: number; allowRotate?: boolean } = {}): NestResult {
  const gap = opts.gap ?? 1;
  const sheetLength = opts.sheetLength && opts.sheetLength > 0 ? opts.sheetLength : Infinity;
  const order = [...items].sort((a, b) => Math.max(b.w, b.h) * b.area - Math.max(a.w, a.h) * a.area);

  const placements: Placement[] = [];
  const unplaced: string[] = [];
  // one skyline per sheet; every piece tries earlier sheets first, so gaps get filled
  const skies: Seg[][] = [[{ x: 0, y: 0, w: rollWidth }]];
  const sheetLengths: number[] = [0];

  for (const it of order) {
    const options: { w: number; h: number; rotated: boolean }[] = [{ w: it.w + gap, h: it.h + gap, rotated: false }];
    if (opts.allowRotate && it.canRotate) options.push({ w: it.h + gap, h: it.w + gap, rotated: true });

    const tryPlace = (sky: Seg[]) => {
      let best: { x: number; y: number; o: (typeof options)[number]; score: number } | null = null;
      for (const o of options)
        for (let i = 0; i < sky.length; i++) {
          const p = fit(sky, i, o.w, rollWidth);
          if (!p || p.y + o.h > sheetLength + 1e-6) continue;
          const score = (p.y + o.h) * 10000 + p.x;
          if (!best || score < best.score) best = { ...p, o, score };
        }
      return best;
    };

    let sheet = -1;
    let best: ReturnType<typeof tryPlace> = null;
    for (let si = 0; si < skies.length && !best; si++) {
      best = tryPlace(skies[si]);
      if (best) sheet = si;
    }
    if (!best && sheetLength !== Infinity) {
      skies.push([{ x: 0, y: 0, w: rollWidth }]);
      sheetLengths.push(0);
      sheet = skies.length - 1;
      best = tryPlace(skies[sheet]);
    }
    if (!best) {
      unplaced.push(it.id);
      continue;
    }
    skies[sheet] = place(skies[sheet], best.x, best.y + best.o.h, best.o.w);
    placements.push({ id: it.id, sheet, x: best.x, y: best.y, w: best.o.w - gap, h: best.o.h - gap, rotated: best.o.rotated });
    sheetLengths[sheet] = Math.max(sheetLengths[sheet], best.y + best.o.h);
  }

  const totalLength = sheetLengths.reduce((a, b) => a + b, 0);
  const used = items.filter((i) => !unplaced.includes(i.id)).reduce((a, i) => a + i.area, 0);
  return {
    placements,
    sheets: sheetLengths.map((length, index) => ({ index, length })),
    totalLength,
    utilisation: totalLength ? used / (rollWidth * totalLength) : 0,
    unplaced,
  };
}

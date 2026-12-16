import * as THREE from "three";

/**
 * Build-time generator for the 6-panel baseball cap (structured crown, curved brim, top button,
 * snapback or closed back). Like lib/body.ts it runs only in scripts/build-models.ts; the browser
 * gets the result as an encrypted .nds file.
 *
 * Parts and their artwork canvases (UV):
 *   front  – the two front panels, u = across (left to right seen from the front), v = rim (0) to top (1)
 *   sides  – the two side panels (one shared canvas; u runs front to back on each, so text reads correctly on both)
 *   back   – the two back panels; u across seen from behind, v = rim to top
 *   brim   – top of the visor: u = across, v = crown edge (0) to outer edge (1)
 *   under  – underside of the visor, same mapping
 *   button – the top button
 *   strap  – snapback strap across the back opening
 * Units are metres; the rim sits at y = 0, the front faces +z.
 */

export type CapClosure = "snapback" | "closed";
export const CAP_PART_IDS = ["front", "sides", "back", "brim", "under", "button", "strap"] as const;
export type CapPartId = (typeof CAP_PART_IDS)[number];

const RX = 0.094; // half width at the rim
const RZ = 0.104; // half depth at the rim
const H = 0.122; // crown height
const SEAMS = [-Math.PI, (-2 * Math.PI) / 3, -Math.PI / 3, 0, Math.PI / 3, (2 * Math.PI) / 3, Math.PI];

/** Crown surface point at angle th (0 = front centre, +x to the wearer's left) and height parameter ph (0 rim .. 1 top). */
function crown(th: number, ph: number) {
  const a = (ph * Math.PI) / 2;
  // structured front: the front panels stand more upright than the back
  const front = Math.max(0, Math.cos(th));
  // structured front stands upright; the back slopes down to the strap
  const r = Math.pow(Math.max(0, Math.cos(a)), 0.95 - 0.5 * front);
  // soft creases along the six seams
  let crease = 0;
  for (const s of SEAMS) crease = Math.max(crease, Math.exp(-(((th - s) / 0.035) ** 2)));
  const k = 1 - 0.012 * crease * Math.sin(a * 2 + 0.3);
  const lift = 1 + 0.06 * front - 0.05 * Math.max(0, -Math.cos(th)); // taller front, lower back
  return new THREE.Vector3(RX * Math.sin(th) * r * k, H * Math.sin(a) * lift, RZ * Math.cos(th) * r * k);
}

type Grid = { pos: number[]; uv: number[]; ao: number[]; idx: number[] };
const grid = (): Grid => ({ pos: [], uv: [], ao: [], idx: [] });

function finish(g: Grid) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(g.pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(g.uv, 2));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(g.ao.flatMap((a) => [a, a, a]), 3));
  geo.setIndex(g.idx);
  geo.computeVertexNormals();
  return geo;
}

/** A (th, ph) patch of the crown; keep(th, ph) can drop quads (the snapback opening). */
function crownPatch(
  g: Grid,
  th0: number,
  th1: number,
  uOf: (th: number) => number,
  phMin: (th: number) => number = () => 0,
  N = 48,
  M = 40,
) {
  const start = g.pos.length / 3;
  for (let i = 0; i <= N; i++)
    for (let j = 0; j <= M; j++) {
      const th = th0 + ((th1 - th0) * i) / N;
      const lo = phMin(th);
      const ph = Math.min(1, lo + ((1 - lo) * j) / M); // the bottom edge follows phMin exactly (snapback arch)
      const p = crown(th, ph);
      g.pos.push(p.x, p.y, p.z);
      g.uv.push(uOf(th), ph);
      g.ao.push(0.82 + 0.18 * Math.min(1, ph * 3)); // a little darker at the rim
    }
  for (let i = 0; i < N; i++)
    for (let j = 0; j < M; j++) {
      const a = start + i * (M + 1) + j, b = a + M + 1;
      // outward-facing winding
      g.idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
}

export function buildCap(closure: CapClosure = "snapback"): Record<CapPartId, THREE.BufferGeometry> {
  const D = Math.PI / 180;
  // front: both front panels, -60°..60°; u left to right as seen from the front (wearer's right is -x)
  const front = grid();
  crownPatch(front, -60 * D, 60 * D, (th) => 0.5 + th / (120 * D), undefined, 72, 48);

  // sides: 60..120 and -120..-60 share one canvas
  const sides = grid();
  crownPatch(sides, 60 * D, 120 * D, (th) => (th - 60 * D) / (60 * D), undefined, 36, 40);
  crownPatch(sides, -120 * D, -60 * D, (th) => (th + 120 * D) / (60 * D), undefined, 36, 40);

  // back: 120..240; snapback leaves an arched opening at the centre bottom
  const back = grid();
  const arch = (th: number) => {
    if (closure !== "snapback") return 0;
    const d = Math.abs(th - Math.PI) / (22 * D);
    return d < 1 ? 0.3 * Math.sqrt(1 - d * d) : 0;
  };
  crownPatch(back, 120 * D, 240 * D, (th) => (th - 120 * D) / (120 * D), arch, 160, 48);

  // button on top
  const button = grid();
  {
    const start = 0, N = 24, M = 6, r = 0.011;
    for (let i = 0; i <= N; i++)
      for (let j = 0; j <= M; j++) {
        const a = (i / N) * Math.PI * 2, b = (j / M) * (Math.PI / 2);
        button.pos.push(r * Math.cos(b) * Math.sin(a), H * 1.004 + 0.005 * Math.sin(b), r * Math.cos(b) * Math.cos(a));
        button.uv.push(i / N, j / M);
        button.ao.push(0.9 + 0.1 * (j / M));
      }
    for (let i = 0; i < N; i++)
      for (let j = 0; j < M; j++) {
        const a = start + i * (M + 1) + j, c = a + M + 1;
        button.idx.push(a, c, a + 1, a + 1, c, c + 1);
      }
  }

  // strap across the snapback opening
  const strap = grid();
  if (closure === "snapback") {
    const N = 24, M = 2;
    for (let i = 0; i <= N; i++)
      for (let j = 0; j <= M; j++) {
        const th = (158 + (44 * i) / N) * D, ph = 0.012 + (0.07 * j) / M;
        const p = crown(th, ph).multiplyScalar(1.004);
        strap.pos.push(p.x, p.y, p.z);
        strap.uv.push(i / N, j / M);
        strap.ao.push(0.9);
      }
    for (let i = 0; i < N; i++)
      for (let j = 0; j < M; j++) {
        const a = i * (M + 1) + j, b = a + M + 1;
        strap.idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
  }

  // brim: from the crown edge (-80°..80°) out and down, curved at the sides
  const brim = grid(), under = grid();
  {
    const N = 64, M = 20, T = 0.0035;
    const pt = (s: number, t: number) => {
      const th = s * 66 * D;
      const edge = crown(th, 0);
      // long at the centre, rounding off to the crown at the ends
      const len = 0.001 + 0.075 * Math.pow(Math.max(0, 1 - s * s), 0.55);
      const out = new THREE.Vector3(Math.sin(th) * 0.55, 0, Math.cos(th)).normalize();
      const p = edge.clone().addScaledVector(out, len * t);
      // pre-curved brim, tilted slightly down; the curve scales with the brim's length so the ends meet the crown
      p.y += (-0.03 * s * s * t - 0.01 * t * t) * (len / 0.076) + 0.002;
      return p;
    };
    for (const [g, off, ao] of [[brim, 0, 1], [under, -T, 0.8]] as const) {
      for (let i = 0; i <= N; i++)
        for (let j = 0; j <= M; j++) {
          const s = -1 + (2 * i) / N, t = j / M;
          const p = pt(s, t);
          g.pos.push(p.x, p.y + off, p.z);
          g.uv.push((s + 1) / 2, t);
          g.ao.push(ao * (0.9 + 0.1 * t));
        }
      for (let i = 0; i < N; i++)
        for (let j = 0; j < M; j++) {
          const a = i * (M + 1) + j, b = a + M + 1;
          if (g === brim) g.idx.push(a, a + 1, b, b, a + 1, b + 1);
          else g.idx.push(a, b, a + 1, a + 1, b, b + 1);
        }
    }
    // edge band joining top and underside (part of the underside canvas: plain)
    const start = under.pos.length / 3;
    for (let i = 0; i <= N; i++) {
      const s = -1 + (2 * i) / N;
      const p = pt(s, 1);
      under.pos.push(p.x, p.y, p.z, p.x, p.y - T, p.z);
      under.uv.push((s + 1) / 2, 0.999, (s + 1) / 2, 0.999);
      under.ao.push(0.95, 0.85);
    }
    for (let i = 0; i < N; i++) {
      const a = start + i * 2;
      under.idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }

  const geos = { front, sides, back, brim, under, button, strap };
  const out = {} as Record<CapPartId, THREE.BufferGeometry>;
  for (const id of CAP_PART_IDS) out[id] = finish(geos[id]);
  // check winding against a point inside the cap; flip any part whose faces point inwards
  const centre = new THREE.Vector3(0, H * 0.4, 0);
  for (const id of ["front", "sides", "back", "button", "strap"] as const) {
    const g = out[id];
    if (!g.index || g.index.count === 0) continue;
    const p = g.attributes.position, n = g.attributes.normal;
    let score = 0;
    for (let v = 0; v < p.count; v += 17) score += (p.getX(v) - centre.x) * n.getX(v) + (p.getY(v) - centre.y) * n.getY(v) + (p.getZ(v) - centre.z) * n.getZ(v);
    if (score < 0) {
      const ix = g.index.array as Uint32Array | Uint16Array;
      for (let t = 0; t < ix.length; t += 3) [ix[t + 1], ix[t + 2]] = [ix[t + 2], ix[t + 1]];
      g.computeVertexNormals();
    }
  }
  // centre vertically for the viewer
  for (const g of Object.values(out)) g.translate(0, -H / 2, 0);
  return out;
}

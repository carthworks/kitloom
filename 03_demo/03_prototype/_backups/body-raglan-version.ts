import * as THREE from "three";
import type { BodyType, PartId } from "./design";

/**
 * Raglan jersey modelled as ONE smooth body: a torso and two arms blended into a single
 * implicit surface (signed distance field), meshed with surface nets. Shoulders, armpits
 * and the sleeve roots are therefore continuous, with no tubes, gaps or open rings.
 *
 * The surface is then cut along real garment seams into printable parts:
 *   - raglan seams from the collar down to each armpit (sleeves)
 *   - side seams (front, back, left and right side panels)
 *   - a ribbed collar band (round or V-neck)
 * Seams are cut exactly through the triangles, so the lines are clean, not stepped.
 *
 * UV conventions are the same as before, so painting, the Fabric.js editor, print files,
 * the cutting plan and posters keep working:
 *   front: u = (theta + PI/2) / PI, back: u = (theta - PI/2) / PI (theta from the front, 0..2PI)
 *   sides: u = (theta - start) / 0.8, sleeves: u = angle around the arm (seam under the arm)
 *   v runs from the hem (0) to the neck (1).
 * Units are metres; the hem sits at y = 0 before the final centring.
 */

export type NeckStyle = "round" | "v";
export type GarmentGeometry = Record<PartId, THREE.BufferGeometry>;

type Profile = {
  height: number;
  /** [v, rx (half width), rz (half depth)] from hem (v = 0) to armpit (v = ARMPIT) */
  keys: [number, number, number][];
  neck: [number, number];
  chest: number; // forward bulge at the chest (bust for the women's fit)
  shoulderSlope: number; // rise per metre from shoulder point to neck
  sleeve: { length: number; root: number; cuff: number; angle: number };
};

const ARMPIT = 0.78;

const PROFILES: Record<BodyType, Profile> = {
  male: {
    height: 0.75,
    keys: [
      [0, 0.244, 0.13],
      [0.28, 0.234, 0.126],
      [0.52, 0.246, 0.138],
      [0.7, 0.262, 0.148],
      [ARMPIT, 0.262, 0.144],
    ],
    neck: [0.086, 0.074],
    chest: 0.012,
    shoulderSlope: 0.3,
    sleeve: { length: 0.25, root: 0.082, cuff: 0.064, angle: 58 },
  },
  female: {
    height: 0.69,
    keys: [
      [0, 0.236, 0.13],
      [0.32, 0.198, 0.12],
      [0.54, 0.214, 0.134],
      [0.68, 0.222, 0.142],
      [ARMPIT, 0.214, 0.136],
    ],
    neck: [0.08, 0.07],
    chest: 0.034,
    shoulderSlope: 0.3,
    sleeve: { length: 0.21, root: 0.072, cuff: 0.058, angle: 60 },
  },
};

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
/** Polynomial smooth minimum / maximum (rounded unions and intersections). */
function smin(a: number, b: number, k: number) {
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
  return b + (a - b) * h - k * h * (1 - h);
}
const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);

/* ------------------------------------------------------------------ */
/* Body description                                                    */
/* ------------------------------------------------------------------ */

type Body = {
  p: Profile;
  neck: NeckStyle;
  H: number; // neck height
  yA: number; // armpit height
  rxA: number;
  rzA: number;
  arms: { s: 1 | -1; S: THREE.Vector3; d: THREE.Vector3; up: THREE.Vector3; C: THREE.Vector3; L: number }[];
  thetaA: number; // angle of the raglan seam at the armpit
};

function makeBody(type: BodyType, neck: NeckStyle): Body {
  const p = PROFILES[type];
  const H = p.height;
  const yA = H * 0.86;
  const [, rxA, rzA] = p.keys[p.keys.length - 1];
  const a = (p.sleeve.angle * Math.PI) / 180;
  const arms = ([1, -1] as const).map((s) => {
    const S = new THREE.Vector3(s * rxA * 0.76, yA - 0.012, 0);
    const d = new THREE.Vector3(s * Math.cos(a), -Math.sin(a), 0).normalize();
    const up = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 0, 1), d).multiplyScalar(s).normalize();
    const C = S.clone().addScaledVector(d, p.sleeve.length);
    return { s, S, d, up, C, L: p.sleeve.length };
  });
  const b: Body = { p, neck, H, yA, rxA, rzA, arms, thetaA: 1.3 };
  // raglan seam angle at the armpit: where the seam line meets the torso
  const U = raglanPoints(b)[0].U;
  b.thetaA = Math.asin(clamp(U.x / rxA, 0, 0.999));
  return b;
}

function raglanPoints(b: Body) {
  return b.arms.map((arm) => ({
    s: arm.s,
    N: new THREE.Vector3(arm.s * b.p.neck[0] * 1.02, b.H, 0),
    U: new THREE.Vector3(arm.s * b.rxA * 0.95, b.yA - 0.004, 0),
  }));
}

function ring(b: Body, y: number) {
  const ks = b.p.keys;
  const v = (clamp(y, 0, b.yA) / b.yA) * ARMPIT;
  let i = 0;
  while (i < ks.length - 2 && v > ks[i + 1][0]) i++;
  const t = smooth(ks[i][0], ks[i + 1][0], v);
  return { rx: ks[i][1] + (ks[i + 1][1] - ks[i][1]) * t, rz: ks[i][2] + (ks[i + 1][2] - ks[i][2]) * t };
}

/** v coordinate (0 hem .. 1 neck) used for torso UVs. */
function vOf(b: Body, y: number) {
  if (y <= b.yA) return (clamp(y, 0, b.yA) / b.yA) * ARMPIT;
  return ARMPIT + (clamp(y, b.yA, b.H) - b.yA) / (b.H - b.yA) * (1 - ARMPIT);
}

/** Torso: an elliptical column with a sloping shoulder cap and the chest/bust shape. */
function torsoSdf(b: Body, x: number, y: number, z: number) {
  const { rx, rz } = ring(b, y);
  const th = Math.atan2(x, z);
  let rzE = rz;
  if (z > 0) {
    const g = Math.exp(-(((y / b.H - 0.66) / 0.08) ** 2));
    const bump = Math.exp(-(((th - 0.42) / 0.32) ** 2)) + Math.exp(-(((th + 0.42) / 0.32) ** 2));
    rzE += b.p.chest * g * bump;
  }
  // gentle drape: soft vertical flutes towards the hem, diagonal pulls under the arms
  const side = Math.abs(Math.sin(th));
  const yy = y / b.H;
  const folds =
    0.0014 * Math.sin(th * 13 + y * 9) * (1 - smooth(0.05, 0.45, yy)) +
    0.0012 * side * Math.sin(y * 70 + Math.abs(x) * 90) * smooth(0.55, 0.74, yy) * (1 - smooth(0.78, 0.86, yy));
  const q = Math.sqrt((x / rx) ** 2 + (z / rzE) ** 2);
  const col = (q - 1) * Math.min(rx, rzE) - folds;
  const [nx, nz] = b.p.neck;
  const dn = Math.max(0, Math.sqrt((x / nx) ** 2 + (z / nz) ** 2) - 1) * nx;
  const cap = (y - (b.H - b.p.shoulderSlope * dn)) * 0.95;
  return smax(smax(col, cap, 0.034), -(y + 0.03), 0.004);
}

function armSdf(b: Body, arm: Body["arms"][number], x: number, y: number, z: number) {
  const px = x - arm.S.x, py = y - arm.S.y, pz = z - arm.S.z;
  const t = px * arm.d.x + py * arm.d.y + pz * arm.d.z;
  const tc = clamp(t, -0.06, arm.L + 0.05);
  const cx = px - arm.d.x * tc, cy = py - arm.d.y * tc, cz = pz - arm.d.z * tc;
  const r = b.p.sleeve.root + (b.p.sleeve.cuff - b.p.sleeve.root) * clamp(t / arm.L, 0, 1);
  const tube = Math.sqrt(cx * cx + cy * cy + cz * cz) - r;
  return smax(tube, t - arm.L, 0.004); // flat cuff, removed later to open the sleeve
}

function bodySdf(b: Body, x: number, y: number, z: number) {
  const t = torsoSdf(b, x, y, z);
  const a0 = armSdf(b, b.arms[0], x, y, z);
  const a1 = armSdf(b, b.arms[1], x, y, z);
  return smin(smin(t, a0, 0.05), a1, 0.05);
}

/* ------------------------------------------------------------------ */
/* Meshing: naive surface nets                                         */
/* ------------------------------------------------------------------ */

function surfaceNets(f: (x: number, y: number, z: number) => number, min: THREE.Vector3, max: THREE.Vector3, h: number) {
  const nx = Math.ceil((max.x - min.x) / h) + 1;
  const ny = Math.ceil((max.y - min.y) / h) + 1;
  const nz = Math.ceil((max.z - min.z) / h) + 1;
  const val = new Float32Array(nx * ny * nz);
  const id = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) val[id(i, j, k)] = f(min.x + i * h, min.y + j * h, min.z + k * h);

  const cellVert = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1);
  const cid = (i: number, j: number, k: number) => i + (nx - 1) * (j + (ny - 1) * k);
  const pos: number[] = [];
  const corners = [
    [0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1],
  ];
  const edges = [
    [0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7],
  ];
  const cv = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          cv[c] = val[id(i + corners[c][0], j + corners[c][1], k + corners[c][2])];
          if (cv[c] < 0) mask |= 1 << c;
        }
        if (mask === 0 || mask === 255) continue;
        let sx = 0, sy = 0, sz = 0, n = 0;
        for (const [a, bb] of edges) {
          const va = cv[a], vb = cv[bb];
          if (va < 0 === vb < 0) continue;
          const t = va / (va - vb);
          sx += corners[a][0] + (corners[bb][0] - corners[a][0]) * t;
          sy += corners[a][1] + (corners[bb][1] - corners[a][1]) * t;
          sz += corners[a][2] + (corners[bb][2] - corners[a][2]) * t;
          n++;
        }
        cellVert[cid(i, j, k)] = pos.length / 3;
        pos.push(min.x + (i + sx / n) * h, min.y + (j + sy / n) * h, min.z + (k + sz / n) * h);
      }

  const idx: number[] = [];
  const quad = (a: number, b2: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b2 < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, c, b2, a, d, c);
    else idx.push(a, b2, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const a = val[id(i, j, k)], c = val[id(i + 1, j, k)];
        if (a < 0 === c < 0) continue;
        quad(cellVert[cid(i, j - 1, k - 1)], cellVert[cid(i, j, k - 1)], cellVert[cid(i, j, k)], cellVert[cid(i, j - 1, k)], a < 0);
      }
  for (let k = 1; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const a = val[id(i, j, k)], c = val[id(i, j + 1, k)];
        if (a < 0 === c < 0) continue;
        quad(cellVert[cid(i - 1, j, k - 1)], cellVert[cid(i - 1, j, k)], cellVert[cid(i, j, k)], cellVert[cid(i, j, k - 1)], a < 0);
      }
  for (let k = 0; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const a = val[id(i, j, k)], c = val[id(i, j, k + 1)];
        if (a < 0 === c < 0) continue;
        quad(cellVert[cid(i - 1, j - 1, k)], cellVert[cid(i, j - 1, k)], cellVert[cid(i, j, k)], cellVert[cid(i - 1, j, k)], a < 0);
      }
  // wind every triangle so its front face points out of the body
  for (let t = 0; t < idx.length; t += 3) [idx[t + 1], idx[t + 2]] = [idx[t + 2], idx[t + 1]];
  return { pos: new Float32Array(pos), idx };
}

/** One pass of Laplacian smoothing (keeps the surface fair after meshing). */
function relax(pos: Float32Array, idx: number[], amount: number) {
  const n = pos.length / 3;
  const sum = new Float32Array(pos.length);
  const cnt = new Uint16Array(n);
  for (let t = 0; t < idx.length; t += 3)
    for (let e = 0; e < 3; e++) {
      const a = idx[t + e], c = idx[t + ((e + 1) % 3)];
      for (let q = 0; q < 3; q++) {
        sum[a * 3 + q] += pos[c * 3 + q];
        sum[c * 3 + q] += pos[a * 3 + q];
      }
      cnt[a]++;
      cnt[c]++;
    }
  for (let v = 0; v < n; v++) {
    if (!cnt[v]) continue;
    for (let q = 0; q < 3; q++) pos[v * 3 + q] += (sum[v * 3 + q] / cnt[v] - pos[v * 3 + q]) * amount;
  }
}

function vertexNormals(pos: Float32Array, idx: number[]) {
  const nrm = new Float32Array(pos.length);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (let t = 0; t < idx.length; t += 3) {
    a.fromArray(pos, idx[t] * 3);
    b.fromArray(pos, idx[t + 1] * 3);
    c.fromArray(pos, idx[t + 2] * 3);
    n.subVectors(b, a).cross(c.clone().sub(a));
    for (const v of [idx[t], idx[t + 1], idx[t + 2]]) {
      nrm[v * 3] += n.x;
      nrm[v * 3 + 1] += n.y;
      nrm[v * 3 + 2] += n.z;
    }
  }
  for (let v = 0; v < nrm.length; v += 3) {
    const l = Math.hypot(nrm[v], nrm[v + 1], nrm[v + 2]) || 1;
    nrm[v] /= l;
    nrm[v + 1] /= l;
    nrm[v + 2] /= l;
  }
  return nrm;
}

/* ------------------------------------------------------------------ */
/* Openings, seams and parts                                           */
/* ------------------------------------------------------------------ */

/** How far below the neck line the opening reaches at a given x (front only). */
function neckDip(b: Body, x: number) {
  const nx = b.p.neck[0];
  return b.neck === "v" ? 0.09 * Math.max(0, 1 - Math.abs(x) / (nx * 1.12)) : 0.026 * Math.max(0, 1 - (x / (nx * 1.05)) ** 2);
}

/** Continuous field: < 0 inside the neck opening, > 0 on the garment. The cut follows its zero line exactly. */
function neckField(b: Body, p: THREE.Vector3) {
  const [nx, nz] = b.p.neck;
  const re = Math.sqrt((p.x / nx) ** 2 + (p.z / nz) ** 2);
  const top = Math.max((re - 1) * nx, b.H - 0.04 - p.y);
  if (p.z <= 0) return top;
  // front scoop (round) or V, measured as height below the neck line
  const front = Math.max(Math.abs(p.x) - nx * 1.12, b.H - neckDip(b, p.x) - p.y, (re - 2.6) * nx);
  return Math.min(top, front);
}

type V = { p: THREE.Vector3; n: THREE.Vector3; ao: number };
type Tri = [V, V, V];

const lerpV = (a: V, c: V, t: number): V => ({
  p: a.p.clone().lerp(c.p, t),
  n: a.n.clone().lerp(c.n, t).normalize(),
  ao: a.ao + (c.ao - a.ao) * t,
});

/** Splits triangles where f changes sign: returns [negative side, positive side]. Seams come out exact. */
function clip(tris: Tri[], f: (p: THREE.Vector3) => number): [Tri[], Tri[]] {
  const neg: Tri[] = [], pos: Tri[] = [];
  for (const t of tris) {
    const s = t.map((v) => f(v.p));
    const ins = s.map((x) => x < 0);
    const nIn = ins.filter(Boolean).length;
    if (nIn === 3) { neg.push(t); continue; }
    if (nIn === 0) { pos.push(t); continue; }
    // rotate so the lone vertex is first
    const lone = nIn === 1 ? ins.indexOf(true) : ins.indexOf(false);
    const a = t[lone], b = t[(lone + 1) % 3], c = t[(lone + 2) % 3];
    const sa = s[lone], sb = s[(lone + 1) % 3], sc = s[(lone + 2) % 3];
    const ab = lerpV(a, b, sa / (sa - sb));
    const ac = lerpV(a, c, sa / (sa - sc));
    const loneSide: Tri[] = [[a, ab, ac]];
    const other: Tri[] = [[ab, b, c], [ab, c, ac]];
    if (nIn === 1) { neg.push(...loneSide); pos.push(...other); }
    else { pos.push(...loneSide); neg.push(...other); }
  }
  return [neg, pos];
}

function edges(b: Body) {
  // below the armpit: side seams; above it the raglan seam bounds the panels and
  // front meets back along the top of the shoulder (theta = PI/2)
  const front = (y: number) => {
    if (y > b.yA) return Math.PI / 2;
    return 1.05 + (b.thetaA - 1.05) * smooth(0.6, ARMPIT, vOf(b, y));
  };
  const back = (y: number) => {
    if (y > b.yA) return Math.PI / 2;
    return 1.85 + (Math.PI - b.thetaA - 1.85) * smooth(0.6, ARMPIT, vOf(b, y));
  };
  return { front, back };
}

function raglanSide(b: Body, p: THREE.Vector3) {
  const s = p.x >= 0 ? 0 : 1;
  const { N, U } = raglanPoints(b)[s];
  const ax = U.x - N.x, ay = U.y - N.y;
  const cross = ax * (p.y - N.y) - ay * (p.x - N.x);
  return (s === 0 ? 1 : -1) * cross; // > 0 = sleeve side of the seam
}

/** > 0 on the sleeves, < 0 on the body. */
function sleeveField(b: Body, p: THREE.Vector3) {
  const U = raglanPoints(b)[p.x >= 0 ? 0 : 1].U;
  if (p.y >= U.y) return raglanSide(b, p);
  const arm = b.arms[p.x >= 0 ? 0 : 1];
  return torsoSdf(b, p.x, p.y, p.z) - armSdf(b, arm, p.x, p.y, p.z);
}

function uvFor(b: Body, part: PartId, p: THREE.Vector3): [number, number] {
  const th = Math.atan2(p.x, p.z);
  const th2 = th < 0 ? th + 2 * Math.PI : th;
  const v = vOf(b, p.y);
  switch (part) {
    case "front":
      return [(th + Math.PI / 2) / Math.PI, v];
    case "back":
      return [(th2 - Math.PI / 2) / Math.PI, v];
    case "sideRight":
      return [(th - 1.05) / 0.8, v / 0.8];
    case "sideLeft":
      return [(th2 - (2 * Math.PI - 1.85)) / 0.8, v / 0.8];
    default: {
      const arm = b.arms[part === "sleeveRight" ? 0 : 1];
      const rel = p.clone().sub(arm.S);
      const t = rel.dot(arm.d);
      const phi = Math.atan2(rel.z, rel.dot(arm.up) * 1); // 0 = top of the arm, ±PI = underarm
      const N = raglanPoints(b)[part === "sleeveRight" ? 0 : 1].N;
      const tTop = N.clone().sub(arm.S).dot(arm.d);
      const u = arm.s > 0 ? (phi + Math.PI) / (2 * Math.PI) : (Math.PI - phi) / (2 * Math.PI);
      return [u, 1 - (t - tTop) / (arm.L - tTop)];
    }
  }
}

function toGeometry(b: Body, part: PartId, tris: Tri[]) {
  const n = tris.length * 3;
  const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3);
  let o = 0;
  const wraps = part === "sleeveLeft" || part === "sleeveRight";
  for (const t of tris) {
    const uvs = t.map((v) => uvFor(b, part, v.p));
    if (wraps) {
      // triangles across the underarm seam: keep u continuous (textures repeat in u)
      const us = uvs.map((q) => q[0]);
      if (Math.max(...us) - Math.min(...us) > 0.5) uvs.forEach((q) => q[0] < 0.5 && (q[0] += 1));
    }
    t.forEach((v, i) => {
      pos.set([v.p.x, v.p.y, v.p.z], o * 3);
      nrm.set([v.n.x, v.n.y, v.n.z], o * 3);
      uv.set(uvs[i], o * 2);
      col.set([v.ao, v.ao, v.ao], o * 3);
      o++;
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nrm, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

/** Moves a point onto the surface along the field's gradient. */
function project(b: Body, p: THREE.Vector3, iters = 6) {
  const e = 0.0015;
  for (let i = 0; i < iters; i++) {
    const d = bodySdf(b, p.x, p.y, p.z);
    const g = new THREE.Vector3(
      bodySdf(b, p.x + e, p.y, p.z) - bodySdf(b, p.x - e, p.y, p.z),
      bodySdf(b, p.x, p.y + e, p.z) - bodySdf(b, p.x, p.y - e, p.z),
      bodySdf(b, p.x, p.y, p.z + e) - bodySdf(b, p.x, p.y, p.z - e),
    ).normalize();
    p.addScaledVector(g, -d);
  }
  return p;
}

function surfaceNormal(b: Body, p: THREE.Vector3) {
  const e = 0.0015;
  return new THREE.Vector3(
    bodySdf(b, p.x + e, p.y, p.z) - bodySdf(b, p.x - e, p.y, p.z),
    bodySdf(b, p.x, p.y + e, p.z) - bodySdf(b, p.x, p.y - e, p.z),
    bodySdf(b, p.x, p.y, p.z + e) - bodySdf(b, p.x, p.y, p.z - e),
  ).normalize();
}

/** Ribbed collar band following the neck opening (round or V). */
function collarGeometry(b: Body) {
  const [nx, nz] = b.p.neck;
  const SEG = 128, ROWS = 6, W = b.neck === "v" ? 0.02 : 0.024;
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
  for (let i = 0; i <= SEG; i++) {
    const s = i / SEG;
    const th = s * Math.PI * 2; // 0 = front centre
    const x = nx * 1.02 * Math.sin(th) * (b.neck === "v" && Math.cos(th) > 0 ? 1.1 : 1);
    const y = b.H - (Math.cos(th) > 0 ? neckDip(b, x) : 0) + 0.002;
    const base = project(b, new THREE.Vector3(x, y, nz * 0.9 * Math.cos(th)));
    const n = surfaceNormal(b, base);
    const upT = new THREE.Vector3(0, 1, 0).addScaledVector(n, -n.y);
    if (upT.lengthSq() < 0.05) upT.set(-Math.sin(th) * 0.2, 1, -Math.cos(th) * 0.2);
    upT.normalize();
    for (let r = 0; r <= ROWS; r++) {
      const t = r / ROWS;
      const bulge = 0.0035 * Math.sin(t * Math.PI) + 0.0012;
      const p = base.clone().addScaledVector(upT, W * t).addScaledVector(n, bulge);
      const pn = n.clone().multiplyScalar(Math.cos((t - 0.5) * 2.2)).addScaledVector(upT, -Math.sin((t - 0.5) * 2.2)).normalize();
      pos.push(p.x, p.y, p.z);
      nrm.push(pn.x, pn.y, pn.z);
      uv.push(s, t);
      const ao = 0.9 + 0.1 * Math.sin(t * Math.PI);
      col.push(ao, ao, ao);
    }
  }
  for (let i = 0; i < SEG; i++)
    for (let r = 0; r < ROWS; r++) {
      const a = i * (ROWS + 1) + r, c = a + ROWS + 1;
      idx.push(a, c, a + 1, a + 1, c, c + 1);
    }
  // make sure the outer layer faces outwards
  {
    const a = new THREE.Vector3().fromArray(pos, 0), b2 = new THREE.Vector3().fromArray(pos, (ROWS + 1) * 3), c = new THREE.Vector3().fromArray(pos, 3);
    if (b2.sub(a).cross(c.sub(a)).dot(new THREE.Vector3().fromArray(nrm, 0)) < 0)
      for (let t = 0; t < idx.length; t += 3) [idx[t + 1], idx[t + 2]] = [idx[t + 2], idx[t + 1]];
  }
  // inner layer: the inside of the rib shows the collar colour too, as on a real jersey
  const count = pos.length / 3;
  for (let v = 0; v < count; v++) {
    const n = new THREE.Vector3().fromArray(nrm, v * 3);
    pos.push(pos[v * 3] - n.x * 0.0018, pos[v * 3 + 1] - n.y * 0.0018, pos[v * 3 + 2] - n.z * 0.0018);
    nrm.push(-n.x, -n.y, -n.z);
    uv.push(uv[v * 2], uv[v * 2 + 1]);
    col.push(col[v * 3] * 0.9, col[v * 3 + 1] * 0.9, col[v * 3 + 2] * 0.9);
  }
  const outer = idx.length;
  for (let t = 0; t < outer; t += 3) idx.push(idx[t] + count, idx[t + 2] + count, idx[t + 1] + count);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

const cache = new Map<string, GarmentGeometry>();

export function buildGarment(type: BodyType, neckStyle: NeckStyle = "round"): GarmentGeometry {
  const key = `${type}|${neckStyle}`;
  const hit = cache.get(key);
  if (hit) return cloneAll(hit);

  const b = makeBody(type, neckStyle);
  const f = (x: number, y: number, z: number) => bodySdf(b, x, y, z);
  const H = 0.0055;
  const reach = Math.abs(b.arms[0].C.x) + b.p.sleeve.root + 0.05;
  const depth = b.rzA + b.p.chest + 0.05;
  const { pos, idx } = surfaceNets(f, new THREE.Vector3(-reach, -0.045, -depth), new THREE.Vector3(reach, b.H + 0.03, depth), H);
  relax(pos, idx, 0.45);
  relax(pos, idx, 0.3);

  // re-project onto the exact surface after relaxing, then normals and ambient occlusion
  const P = new THREE.Vector3();
  for (let v = 0; v < pos.length; v += 3) {
    P.fromArray(pos, v);
    const d = f(P.x, P.y, P.z);
    if (Math.abs(d) < 0.01) {
      const n = surfaceNormal(b, P);
      P.addScaledVector(n, -d);
      P.toArray(pos, v);
    }
  }
  const nrm = vertexNormals(pos, idx);
  const verts: V[] = [];
  for (let v = 0; v < pos.length / 3; v++) {
    const p = new THREE.Vector3().fromArray(pos, v * 3);
    const n = new THREE.Vector3().fromArray(nrm, v * 3);
    const probe = p.clone().addScaledVector(n, 0.035);
    const ao = clamp(0.55 + 0.45 * (f(probe.x, probe.y, probe.z) / 0.035), 0.72, 1);
    verts.push({ p, n, ao });
  }

  // open the hem, the cuffs and the neck (clip exactly at each edge)
  let tris: Tri[] = [];
  for (let t = 0; t < idx.length; t += 3) tris.push([verts[idx[t]], verts[idx[t + 1]], verts[idx[t + 2]]]);
  tris = clip(tris, (p) => -p.y)[0]; // keep y > 0
  for (const arm of b.arms)
    tris = clip(tris, (p) => {
      // only near this sleeve's cuff
      const rel = p.clone().sub(arm.S);
      const t = rel.dot(arm.d);
      const radial = rel.addScaledVector(arm.d, -t).length();
      const onSleeve = armSdf(b, arm, p.x, p.y, p.z) < torsoSdf(b, p.x, p.y, p.z) - 0.002;
      return t > arm.L * 0.5 && radial < b.p.sleeve.root * 1.8 && onSleeve ? t - arm.L + 0.001 : -1;
    })[0];
  tris = clip(tris, (p) => -neckField(b, p))[0]; // keep everything outside the neck opening

  // cut into parts along the seams: raglan line above the armpit, the arm itself below it
  const [torso, sleeves] = clip(tris, (p) => sleeveField(b, p));
  const sleeveR = sleeves.filter((t) => t[0].p.x + t[1].p.x + t[2].p.x > 0);
  const sleeveL = sleeves.filter((t) => t[0].p.x + t[1].p.x + t[2].p.x <= 0);
  const e = edges(b);
  const [front, rest] = clip(torso, (p) => Math.abs(Math.atan2(p.x, p.z)) - e.front(p.y));
  const [sides, back] = clip(rest, (p) => Math.abs(Math.atan2(p.x, p.z)) - e.back(p.y));
  const sideR = sides.filter((t) => t[0].p.x + t[1].p.x + t[2].p.x > 0);
  const sideL = sides.filter((t) => t[0].p.x + t[1].p.x + t[2].p.x <= 0);

  const geos: GarmentGeometry = {
    front: toGeometry(b, "front", front),
    back: toGeometry(b, "back", back),
    sideRight: toGeometry(b, "sideRight", sideR),
    sideLeft: toGeometry(b, "sideLeft", sideL),
    sleeveRight: toGeometry(b, "sleeveRight", sleeveR),
    sleeveLeft: toGeometry(b, "sleeveLeft", sleeveL),
    collar: collarGeometry(b),
  };
  // centre vertically around the origin for the camera
  Object.values(geos).forEach((g) => g.translate(0, -b.H / 2, 0));
  cache.set(key, geos);
  return cloneAll(geos);
}

function cloneAll(g: GarmentGeometry): GarmentGeometry {
  return Object.fromEntries(Object.entries(g).map(([k, v]) => [k, v.clone()])) as GarmentGeometry;
}

/**
 * Outline of each part in its own panel (0..1 UV space, y down), i.e. the cut piece shape.
 * Drawn in the 2D editor and used by the cutting plan.
 */
export function partOutline(part: PartId, type: BodyType = "male"): [number, number][] {
  const b = makeBody(type, "round");
  const e = edges(b);
  const pts: [number, number][] = [];
  const N = 48;
  const ys = Array.from({ length: N + 1 }, (_, i) => (i / N) * b.H);
  if (part === "front" || part === "back") {
    // raglan: the front and back panels narrow from the armpit up to the neck
    const edgeAt = (y: number) => {
      if (y <= b.yA) return part === "front" ? e.front(y) : e.back(y);
      const k = (y - b.yA) / (b.H - b.yA);
      const thN = Math.atan2(b.p.neck[0], b.p.neck[1]);
      const a = b.thetaA + (thN - b.thetaA) * k;
      return part === "front" ? a : Math.PI - a;
    };
    const toU = (th: number) => (part === "front" ? (th + Math.PI / 2) / Math.PI : (th - Math.PI / 2) / Math.PI);
    for (const y of ys) {
      const th = edgeAt(y);
      pts.push([toU(part === "front" ? th : 2 * Math.PI - th), 1 - vOf(b, y)]);
    }
    for (const y of [...ys].reverse()) {
      const th = edgeAt(y);
      pts.push([toU(part === "front" ? -th : th), 1 - vOf(b, y)]);
    }
    return pts;
  }
  if (part === "sideLeft" || part === "sideRight") {
    const yTop = b.yA;
    const sy = Array.from({ length: N + 1 }, (_, i) => (i / N) * yTop);
    const off = part === "sideRight" ? 1.05 : 2 * Math.PI - 1.85;
    for (const y of sy) {
      const th = part === "sideRight" ? e.front(y) : 2 * Math.PI - e.back(y);
      pts.push([(th - off) / 0.8, 1 - vOf(b, y) / 0.8]);
    }
    for (const y of [...sy].reverse()) {
      const th = part === "sideRight" ? e.back(y) : 2 * Math.PI - e.front(y);
      pts.push([(th - off) / 0.8, 1 - vOf(b, y) / 0.8]);
    }
    return pts;
  }
  if (part === "sleeveLeft" || part === "sleeveRight") {
    // raglan sleeve: straight cuff, sloping seams up to the neck
    const arm = b.arms[0];
    const { N: Np, U } = raglanPoints(b)[0];
    const tTop = Np.clone().sub(arm.S).dot(arm.d);
    const vAt = (p: THREE.Vector3) => 1 - (p.clone().sub(arm.S).dot(arm.d) - tTop) / (arm.L - tTop);
    const vU = vAt(U);
    return [
      [0, 1],
      [1, 1],
      [1, 1 - vU],
      [0.62, 0.02],
      [0.38, 0.02],
      [0, 1 - vU],
    ];
  }
  return [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ];
}

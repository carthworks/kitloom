import * as THREE from "three";
import type { BodyType, PartId } from "./design";

/**
 * Team jersey with SET-IN sleeves (the standard sublimated football / cricket cut):
 * a boxy body with square shoulders and short sleeves sewn into an armhole. The body and
 * both sleeves are blended into a single implicit surface (signed distance field), meshed
 * with surface nets, so the armhole is a clean seam with no gaps or open rings.
 *
 * The surface is then cut along real garment seams into printable parts:
 *   - armhole seams (sleeves), the shoulder seam on top
 *   - side seams (front, back, and tapered left and right side panels)
 *   - a ribbed collar band (round or V-neck) and rib trims on the cuffs
 * Seams are cut exactly through the triangles, so the lines are clean, not stepped.
 *
 * UV conventions are the same as before, so painting, the Fabric.js editor, print files,
 * the cutting plan and posters keep working:
 *   front: u = (theta + PI/2) / PI, back: u = (theta - PI/2) / PI (theta from the front, 0..2PI)
 *   sides: u = (theta - start) / 0.8, sleeves: u = angle around the arm (seam under the arm)
 *   v runs from the hem (0) to the neck (1).
 * Units are metres; the hem sits at y = 0 before the final centring.
 */

export type NeckStyle = "round" | "v" | "polo" | "mandarin";
export type SleeveStyle = "short" | "cap" | "sleeveless";
export type GarmentGeometry = Record<PartId, THREE.BufferGeometry>;

type Profile = {
  height: number;
  /** [v, rx (half width), rz (half depth)] from hem (v = 0) to armpit (v = ARMPIT) */
  keys: [number, number, number][];
  neck: [number, number];
  chest: number; // forward bulge at the chest (bust for the women's fit)
  shoulderSlope: number; // rise per metre from shoulder point to neck
  /** length from the armhole to the cuff, radii across the arm (up/down and front/back), angle below horizontal */
  /**
   * The sleeve hangs from the shoulder in two straight runs joined by a rounded bend:
   * a short cap run (angle1 below horizontal) and the hanging run (angle2) down to the cuff.
   */
  sleeve: { cap: number; length: number; rUp: number; rZ: number; cuffUp: number; cuffZ: number; angle1: number; angle2: number };
};

const ARMPIT = 0.78; // key positions: the last key is at the armpit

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
    chest: 0.011,
    shoulderSlope: 0.33,
    sleeve: { cap: 0.03, length: 0.17, rUp: 0.077, rZ: 0.069, cuffUp: 0.072, cuffZ: 0.064, angle1: 38, angle2: 38 },
  },
  female: {
    height: 0.69,
    keys: [
      [0, 0.236, 0.13],
      [0.32, 0.204, 0.122],
      [0.54, 0.218, 0.136],
      [0.68, 0.224, 0.144],
      [ARMPIT, 0.216, 0.136],
    ],
    neck: [0.08, 0.07],
    chest: 0.022,
    shoulderSlope: 0.34,
    sleeve: { cap: 0.028, length: 0.14, rUp: 0.067, rZ: 0.059, cuffUp: 0.063, cuffZ: 0.055, angle1: 40, angle2: 40 },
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
  AV: number; // armpit height as a fraction of the body (v of the armpit)
  SP: THREE.Vector3; // right shoulder point (top of the armhole)
  capT: number; // arm parameter at the top of the sleeve cap
  sleeve: SleeveStyle;
  /** Sleeve canvas length (cap top to cuff of the SHORT sleeve): cap sleeves use the top part of the same canvas, unstretched. */
  vLen: number;
  arms: Arm[];
};

type Seg = { A: THREE.Vector3; d: THREE.Vector3; up: THREE.Vector3; L: number; T0: number };
/** S = start (inside the body), J = the bend, C = cuff centre; L = total path length S..C */
type Arm = { s: 1 | -1; S: THREE.Vector3; J: THREE.Vector3; C: THREE.Vector3; L: number; seg: [Seg, Seg] };

/** Cap sleeve: a very short, slightly flared sleeve that just covers the shoulder, angled further out. */
function capProfile(p: Profile): Profile {
  const sl = p.sleeve;
  return { ...p, sleeve: { ...sl, cap: 0.02, length: 0.05, cuffUp: sl.rUp * 1.06, cuffZ: sl.rZ * 1.08, angle1: 30, angle2: 30 } };
}

function makeBody(type: BodyType, neck: NeckStyle, sleeve: SleeveStyle = "short"): Body {
  const base = PROFILES[type];
  const p = sleeve === "cap" ? capProfile(base) : base;
  const H = p.height;
  const [, rxA, rzA] = p.keys[p.keys.length - 1];
  const a1 = (p.sleeve.angle1 * Math.PI) / 180, a2 = (p.sleeve.angle2 * Math.PI) / 180;
  const sa = Math.sin(a1), ca = Math.cos(a1);
  // shoulder point: end of the shoulder seam, on the sloping shoulder line
  const spx = rxA * 0.97;
  const spy = H - p.shoulderSlope * (spx - p.neck[0]) - 0.004;
  // armhole depth: the sleeve cap's top edge leaves the shoulder point, its bottom edge the armpit
  const yA = spy - (2 * p.sleeve.rUp - (spx - rxA) * sa) / ca;
  const arms: Arm[] = ([1, -1] as const).map((s) => {
    const d1 = new THREE.Vector3(s * ca, -sa, 0);
    const up1 = new THREE.Vector3(s * sa, ca, 0);
    const d2 = new THREE.Vector3(s * Math.cos(a2), -Math.sin(a2), 0);
    const up2 = new THREE.Vector3(s * Math.sin(a2), Math.cos(a2), 0);
    const M = new THREE.Vector3((s * (spx + rxA)) / 2, (spy + yA) / 2, 0);
    const S = M.clone().addScaledVector(d1, -0.03);
    const L1 = p.sleeve.cap + 0.03;
    const J = S.clone().addScaledVector(d1, L1);
    const C = J.clone().addScaledVector(d2, p.sleeve.length);
    return {
      s, S, J, C, L: L1 + p.sleeve.length,
      seg: [
        { A: S, d: d1, up: up1, L: L1, T0: 0 },
        { A: J, d: d2, up: up2, L: p.sleeve.length, T0: L1 },
      ],
    };
  });
  // sleeveless: no sleeves; the armhole is cut a little deeper than a sleeve's armpit
  const yArm = sleeve === "sleeveless" ? yA - 0.015 : yA;
  const b: Body = { p, neck, H, yA: yArm, rxA, rzA, AV: yArm / H, SP: new THREE.Vector3(spx, spy, 0), capT: 0, arms: sleeve === "sleeveless" ? [] : arms, sleeve, vLen: 1 };
  if (b.arms.length) {
    b.capT = capT(b);
    if (sleeve === "short") b.vLen = b.arms[0].L - b.capT;
    else {
      const ref = makeBody(type, neck, "short");
      b.vLen = ref.vLen;
    }
  }
  return b;
}

/**
 * Sleeveless armhole: an ellipsoid cut into the side of the body, leaving a shoulder strap.
 * < 0 inside the opening (removed), > 0 on the garment.
 */
function armholeField(b: Body, p: THREE.Vector3) {
  const s = p.x >= 0 ? 1 : -1;
  const yc = (b.SP.y + b.yA) / 2 + 0.006;
  const ay = (b.SP.y - b.yA) / 2 + 0.014;
  const ax = b.rxA * 0.3, az = b.rzA * 0.7;
  const dx = (p.x - s * b.rxA * 1.04) / ax, dy = (p.y - yc) / ay, dz = (p.z + 0.004) / az;
  return (Math.sqrt(dx * dx + dy * dy + dz * dz) - 1) * Math.min(ax, ay, az);
}

/** v of the armpit for a fit and sleeve style: side panels run from the hem up to here. */
export function armpitV(type: BodyType, sleeve: SleeveStyle = "short") {
  return makeBody(type, "round", sleeve).AV;
}

function ring(b: Body, y: number) {
  const ks = b.p.keys;
  const v = (clamp(y, 0, b.yA) / b.yA) * ARMPIT;
  let i = 0;
  while (i < ks.length - 2 && v > ks[i + 1][0]) i++;
  const t = smooth(ks[i][0], ks[i + 1][0], v);
  return { rx: ks[i][1] + (ks[i + 1][1] - ks[i][1]) * t, rz: ks[i][2] + (ks[i + 1][2] - ks[i][2]) * t };
}

/** v coordinate (0 hem .. 1 neck) used for torso UVs: linear in height, so artwork is never stretched. */
function vOf(b: Body, y: number) {
  return clamp(y, 0, b.H) / b.H;
}

/** Torso: a slightly boxy column (superellipse) with square, sloping shoulders and the chest/bust shape. */
function torsoSdf(b: Body, x: number, y: number, z: number) {
  const { rx, rz } = ring(b, y);
  const th = Math.atan2(x, z);
  const yy = y / b.H;
  let rzE = rz;
  const frontMask = Math.max(0, Math.cos(th));
  if (frontMask > 0) {
    // Natural draped athletic chest/bust: one smooth, broad cloth contour bridging across
    // the front (no unnatural twin cones), tapering softly down toward the waist.
    const apex = b.AV - 0.1;
    const dy = yy - apex;
    // Asymmetric vertical spread: gentle slope above the chest, softer hanging drape below
    const spread = dy < 0 ? 0.18 : 0.13;
    const vCurve = Math.exp(-((dy / spread) ** 2));
    // Broad unified front drape (slightly softer at the very center sternum so it feels organic)
    const hCurve = Math.pow(frontMask, 1.35) * (0.94 + 0.06 * Math.sin(Math.min(Math.PI, Math.abs(th) * 2.2)));
    rzE += b.p.chest * vCurve * hCurve;
  }
  // gentle drape: soft vertical flutes towards the hem, diagonal pulls below the armholes
  const side = Math.abs(Math.sin(th));
  const folds =
    0.0014 * Math.sin(th * 13 + y * 9) * (1 - smooth(0.05, 0.4, yy)) +
    0.0011 * side * Math.sin(y * 70 + Math.abs(x) * 90) * smooth(b.AV - 0.16, b.AV - 0.04, yy) * (1 - smooth(b.AV - 0.02, b.AV + 0.04, yy));
  const n = 2.5;
  const q = Math.pow(Math.abs(x / rx) ** n + Math.abs(z / rzE) ** n, 1 / n);
  const col = (q - 1) * Math.min(rx, rzE) - folds;
  const [nx] = b.p.neck;
  // Smooth anatomical shoulder: no sharp kink at the collar, gentle trapezius slope along X,
  // and a rounded front-to-back arch over the collarbone & upper back instead of a flat strip.
  const dx = Math.abs(x) - nx * 0.92;
  const sx = 0.5 * (dx + Math.hypot(dx, 0.04)); // C1-smooth distance past the neck
  const zArch = 0.28 * (z * z) / (rzE + 0.04); // natural front-to-back shoulder rounding
  const shoulderY = b.H - b.p.shoulderSlope * sx - zArch;
  const cap = (y - shoulderY) * 0.92;
  return smax(smax(col, cap, 0.058), -(y + 0.03), 0.004);
}

/** Radii of the (slightly flattened) sleeve at path length T. */
function radii(b: Body, arm: Arm, T: number) {
  const k = clamp(T / arm.L, 0, 1);
  return {
    ru: b.p.sleeve.rUp + (b.p.sleeve.cuffUp - b.p.sleeve.rUp) * k,
    rz: b.p.sleeve.rZ + (b.p.sleeve.cuffZ - b.p.sleeve.rZ) * k,
  };
}

function segSdf(b: Body, arm: Arm, g: Seg, last: boolean, x: number, y: number, z: number) {
  const px = x - g.A.x, py = y - g.A.y;
  const t = px * g.d.x + py * g.d.y;
  const cu = px * g.up.x + py * g.up.y;
  const tc = clamp(t, 0, g.L);
  const { ru, rz } = radii(b, arm, g.T0 + tc);
  const dt = last ? 0 : t - tc; // rounded ends, except the flat cuff
  const sdf = (Math.sqrt((cu / ru) ** 2 + (z / rz) ** 2 + (dt / ru) ** 2) - 1) * Math.min(ru, rz);
  return { sdf: last ? smax(sdf, Math.max(-t - 0.02, t - g.L), 0.004) : sdf, T: g.T0 + t, cu, cz: z, ru, rz };
}

/** Frame on the sleeve: path length T, offsets across the arm (cu up/out, cz front/back) and radii. */
function armFrame(b: Body, arm: Arm, x: number, y: number, z: number) {
  const a = segSdf(b, arm, arm.seg[0], false, x, y, z);
  const c = segSdf(b, arm, arm.seg[1], true, x, y, z);
  // blend the two frames across the bend so the UVs stay continuous
  const w = smooth(-0.012, 0.012, a.sdf - c.sdf);
  const f = w > 0.5 ? c : a;
  return { ...f, t: f.T, w };
}

function armSdf(b: Body, arm: Arm, x: number, y: number, z: number) {
  // cheap rejection far from the sleeve
  const dx = x - (arm.J.x), dy = y - arm.J.y;
  if (dx * dx + dy * dy + z * z > 0.09) return 0.2;
  const a = segSdf(b, arm, arm.seg[0], false, x, y, z).sdf;
  const c = segSdf(b, arm, arm.seg[1], true, x, y, z).sdf;
  return Math.max(smin(a, c, 0.03), -0.25);
}

/** Point on the sleeve surface at path length T and angle phi (0 = top/outside of the arm). */
function armPoint(b: Body, arm: Arm, T: number, phi: number, lift = 0) {
  const g = T < arm.seg[1].T0 ? arm.seg[0] : arm.seg[1];
  const { ru, rz } = radii(b, arm, T);
  const q = g.A.clone().addScaledVector(g.d, T - g.T0).addScaledVector(g.up, (ru + lift) * Math.cos(phi));
  q.z += (rz + lift) * Math.sin(phi);
  const n = g.up.clone().multiplyScalar(Math.cos(phi) / ru);
  n.z += Math.sin(phi) / rz;
  return { q, n: n.normalize(), g };
}

function bodySdf(b: Body, x: number, y: number, z: number) {
  const t = torsoSdf(b, x, y, z);
  if (!b.arms.length) return t;
  const a0 = armSdf(b, b.arms[0], x, y, z);
  const a1 = armSdf(b, b.arms[1], x, y, z);
  return smin(smin(t, a0, 0.024), a1, 0.024);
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
  if (b.neck === "v") return 0.09 * Math.max(0, 1 - Math.abs(x) / (nx * 1.12));
  const depth = b.neck === "round" ? 0.05 : 0.03; // polo and mandarin sit higher on the neck
  return depth * Math.max(0, 1 - (x / (nx * 1.05)) ** 2) ** 0.8;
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
  // side seams below the armholes; the side panels taper to a point at the armpit,
  // above it front meets back along the top of the shoulder (theta = PI/2)
  const k = (y: number) => smooth(b.AV * 0.55, b.AV, vOf(b, y));
  const front = (y: number) => (y >= b.yA ? Math.PI / 2 : 1.05 + (Math.PI / 2 - 1.05) * k(y));
  const back = (y: number) => (y >= b.yA ? Math.PI / 2 : 1.85 + (Math.PI / 2 - 1.85) * k(y));
  return { front, back };
}

/** > 0 on the sleeves, < 0 on the body: the armhole seam is where sleeve and body meet. */
function sleeveField(b: Body, p: THREE.Vector3) {
  if (!b.arms.length) return -1;
  const arm = b.arms[p.x >= 0 ? 0 : 1];
  return torsoSdf(b, p.x, p.y, p.z) - armSdf(b, arm, p.x, p.y, p.z);
}

/** Path length along the arm where the armhole seam crosses the line at angle phi (bisection). */
function seamT(b: Body, arm: Arm, phi: number) {
  const at = (T: number) => {
    const { q } = armPoint(b, arm, T, phi);
    return torsoSdf(b, q.x, q.y, q.z);
  };
  let lo = 0, hi = arm.L;
  if (at(lo) > 0) return lo;
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2;
    if (at(m) < 0) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

/** Top of the sleeve canvas: the highest point of the sleeve cap. */
function capT(b: Body) {
  const arm = b.arms[0];
  let t = Infinity;
  for (let i = 0; i <= 64; i++) t = Math.min(t, seamT(b, arm, -Math.PI + (i / 64) * 2 * Math.PI));
  return t;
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
      return [(th - 1.05) / 0.8, v / b.AV];
    case "sideLeft":
      return [(th2 - (2 * Math.PI - 1.85)) / 0.8, v / b.AV];
    default: {
      const arm = b.arms[part === "sleeveRight" ? 0 : 1];
      const { t, cu, cz, ru, rz } = armFrame(b, arm, p.x, p.y, p.z);
      const phi = Math.atan2(cz / rz, cu / ru); // 0 = top/outside of the arm, ±PI = underarm seam
      const u = arm.s > 0 ? (phi + Math.PI) / (2 * Math.PI) : (Math.PI - phi) / (2 * Math.PI);
      return [u, 1 - (t - b.capT) / b.vLen];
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

/** Points of the exact neck cut, sorted by angle around the neck (0 = front centre). */
type NeckEdge = { a: number; p: THREE.Vector3 }[];

function neckEdgeOf(b: Body, tris: Tri[]): NeckEdge {
  const pts: NeckEdge = [];
  const seen = new Set<string>();
  for (const t of tris)
    for (const v of t) {
      if (v.p.y < b.H - 0.16 || Math.abs(neckField(b, v.p)) > 1e-5) continue;
      const key = `${v.p.x.toFixed(5)},${v.p.y.toFixed(5)},${v.p.z.toFixed(5)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      pts.push({ a: Math.atan2(v.p.x, v.p.z), p: v.p });
    }
  return pts.sort((m, n) => m.a - n.a);
}

/** The cut edge at angle th, interpolated between its two nearest points. */
function edgeAt(edge: NeckEdge, th: number) {
  const a = Math.atan2(Math.sin(th), Math.cos(th));
  let hi = edge.findIndex((e) => e.a >= a);
  if (hi < 0) hi = 0;
  const lo = (hi - 1 + edge.length) % edge.length;
  const A = edge[lo], B = edge[hi];
  let span = B.a - A.a, off = a - A.a;
  if (span <= 0) span += Math.PI * 2;
  if (off < 0) off += Math.PI * 2;
  return A.p.clone().lerp(B.p, Math.min(1, off / span));
}

/** The two armhole cut edges (right, left), each sorted by angle around the opening's centre (in the y-z plane). */
function armholeEdgesOf(b: Body, tris: Tri[]): [NeckEdge, NeckEdge] {
  const yc = (b.SP.y + b.yA) / 2;
  const sides: [NeckEdge, NeckEdge] = [[], []];
  const seen = new Set<string>();
  for (const t of tris)
    for (const v of t) {
      if (Math.abs(armholeField(b, v.p)) > 1e-5) continue;
      const key = `${v.p.x.toFixed(5)},${v.p.y.toFixed(5)},${v.p.z.toFixed(5)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      sides[v.p.x >= 0 ? 0 : 1].push({ a: Math.atan2(v.p.z, v.p.y - yc), p: v.p });
    }
  sides.forEach((e) => e.sort((m, n) => m.a - n.a));
  return sides;
}

/** Binding (rib trim) round a sleeveless armhole, folded over the edge, in the trim colour. */
function addArmholeBinding(b: Body, edge: NeckEdge, pos: number[], nrm: number[], uv: number[], col: number[], idx: number[]) {
  if (edge.length < 8) return;
  const SEG = 120, ROWS = 4, W = 0.016;
  const start = pos.length / 3;
  const e = 0.002;
  for (let i = 0; i <= SEG; i++) {
    const a = -Math.PI + (i / SEG) * Math.PI * 2;
    const base = edgeAt(edge, a);
    const n = surfaceNormal(b, base);
    // away from the opening, along the surface
    const g = new THREE.Vector3(
      armholeField(b, base.clone().setX(base.x + e)) - armholeField(b, base.clone().setX(base.x - e)),
      armholeField(b, base.clone().setY(base.y + e)) - armholeField(b, base.clone().setY(base.y - e)),
      armholeField(b, base.clone().setZ(base.z + e)) - armholeField(b, base.clone().setZ(base.z - e)),
    );
    g.addScaledVector(n, -g.dot(n)).normalize();
    for (let r = 0; r <= ROWS; r++) {
      const t = r / ROWS;
      const p = base.clone().addScaledVector(g, -0.002 + W * t).addScaledVector(n, 0.0017 + 0.0012 * Math.sin(t * Math.PI));
      pos.push(p.x, p.y, p.z);
      nrm.push(n.x, n.y, n.z);
      uv.push(0.004, 0.5); // plain trim colour
      const ao = 0.92 + 0.08 * Math.sin(t * Math.PI);
      col.push(ao, ao, ao);
    }
  }
  const local: number[] = [];
  for (let i = 0; i < SEG; i++)
    for (let r = 0; r < ROWS; r++) {
      const a = start + i * (ROWS + 1) + r, c = a + ROWS + 1;
      local.push(a, c, a + 1, a + 1, c, c + 1);
    }
  const A = new THREE.Vector3().fromArray(pos, local[0] * 3), B = new THREE.Vector3().fromArray(pos, local[1] * 3), C = new THREE.Vector3().fromArray(pos, local[2] * 3);
  if (B.sub(A).cross(C.sub(A)).dot(new THREE.Vector3().fromArray(nrm, local[0] * 3)) < 0)
    for (let t = 0; t < local.length; t += 3) [local[t + 1], local[t + 2]] = [local[t + 2], local[t + 1]];
  idx.push(...local);
}

/** Polo placket: a strip down the front centre with two buttons, in the trim colour. */
function addPlacket(b: Body, pos: number[], nrm: number[], uv: number[], col: number[], idx: number[]) {
  const top = b.H - neckDip(b, 0) + 0.004, len = 0.12, hw = 0.018;
  const face = (start: number, cols: number, rows: number) => {
    const local: number[] = [];
    for (let i = 0; i < cols; i++)
      for (let r = 0; r < rows; r++) {
        const a = start + i * (rows + 1) + r, c = a + rows + 1;
        local.push(a, c, a + 1, a + 1, c, c + 1);
      }
    const A = new THREE.Vector3().fromArray(pos, local[0] * 3), B = new THREE.Vector3().fromArray(pos, local[1] * 3), C = new THREE.Vector3().fromArray(pos, local[2] * 3);
    if (B.sub(A).cross(C.sub(A)).dot(new THREE.Vector3().fromArray(nrm, local[0] * 3)) < 0)
      for (let t = 0; t < local.length; t += 3) [local[t + 1], local[t + 2]] = [local[t + 2], local[t + 1]];
    idx.push(...local);
  };
  // the strip
  const start = pos.length / 3, C = 4, R = 12;
  for (let i = 0; i <= C; i++)
    for (let r = 0; r <= R; r++) {
      const x = -hw + (2 * hw * i) / C, y = top - (len * r) / R;
      const q = project(b, new THREE.Vector3(x, y, b.rzA + 0.03));
      const n = surfaceNormal(b, q);
      q.addScaledVector(n, 0.0026);
      pos.push(q.x, q.y, q.z);
      nrm.push(n.x, n.y, n.z);
      uv.push(0.004, 0.5);
      const edge = i === 0 || i === C || r === R ? 0.86 : 1;
      col.push(edge, edge, edge);
    }
  face(start, C, R);
  // two buttons
  for (const dy of [0.035, 0.08]) {
    const c0 = project(b, new THREE.Vector3(0, top - dy, b.rzA + 0.03));
    const n = surfaceNormal(b, c0);
    const tx = new THREE.Vector3(1, 0, 0).addScaledVector(n, -n.x).normalize();
    const ty = new THREE.Vector3().crossVectors(n, tx);
    const st = pos.length / 3, K = 16;
    for (let i = 0; i <= K; i++)
      for (let r = 0; r <= 1; r++) {
        const a = (i / K) * Math.PI * 2, rad = 0.0058 * r;
        const q = c0.clone().addScaledVector(n, 0.0048 - 0.0008 * r).addScaledVector(tx, Math.cos(a) * rad).addScaledVector(ty, Math.sin(a) * rad);
        pos.push(q.x, q.y, q.z);
        nrm.push(n.x, n.y, n.z);
        uv.push(0.004, 0.5);
        col.push(0.5, 0.5, 0.5); // darker: reads as a button against the placket
      }
    face(st, K, 1);
  }
}

/** Collar band following the neck opening: rib (round or V), polo (stand + fall + placket) or mandarin (stand). */
function collarGeometry(b: Body, edge?: NeckEdge, armEdges?: [NeckEdge, NeckEdge] | null) {
  const [nx, nz] = b.p.neck;
  const SEG = 128, ROWS = 10, W = b.neck === "v" ? 0.026 : 0.03;
  const style = b.neck;
  // polo and mandarin collars are open at the front centre (placket / split)
  const gap = style === "polo" ? 0.2 : style === "mandarin" ? 0.1 : 0;
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
  for (let i = 0; i <= SEG; i++) {
    const s = i / SEG;
    const th = gap + s * (Math.PI * 2 - 2 * gap); // 0 = front centre
    const x = nx * 1.02 * Math.sin(th) * (style === "v" && Math.cos(th) > 0 ? 1.1 : 1);
    const y = b.H - (Math.cos(th) > 0 ? neckDip(b, x) : 0) + 0.002;
    const base = edge ? edgeAt(edge, th) : project(b, new THREE.Vector3(x, y, nz * 0.9 * Math.cos(th)));
    const n = surfaceNormal(b, base);
    const out = new THREE.Vector3(Math.sin(th), 0, Math.cos(th));
    // "away from the opening" on the surface: the neck field grows onto the garment
    const e = 0.002;
    const gN = new THREE.Vector3(
      neckField(b, base.clone().setX(base.x + e)) - neckField(b, base.clone().setX(base.x - e)),
      neckField(b, base.clone().setY(base.y + e)) - neckField(b, base.clone().setY(base.y - e)),
      neckField(b, base.clone().setZ(base.z + e)) - neckField(b, base.clone().setZ(base.z - e)),
    );
    const outT = (gN.lengthSq() > 1e-12 ? gN : out.clone()).addScaledVector(n, -(gN.lengthSq() > 1e-12 ? gN : out).dot(n));
    const upT0 = new THREE.Vector3(0, 1, 0).addScaledVector(n, -n.y);
    if (upT0.lengthSq() < 0.05) upT0.copy(outT).multiplyScalar(-1);
    upT0.normalize();
    outT.normalize();
    // how close this point is to the open front ends (0 elsewhere, 1 at the end)
    const fromEnd = Math.min(th - gap, Math.PI * 2 - gap - th);
    const tip = gap ? 1 - smooth(0, 0.45, fromEnd) : 0;
    for (let r = 0; r <= ROWS; r++) {
      const t = r / ROWS;
      let p: THREE.Vector3, pn: THREE.Vector3;
      if (style === "mandarin") {
        // a straight band standing up around the neck, corners rounded at the front split
        const stand = new THREE.Vector3(0, 1, 0).addScaledVector(out, -0.12).normalize();
        const hgt = 0.034 * (1 - 0.15 * tip ** 2);
        p = base.clone().addScaledVector(stand, hgt * t - 0.003 * (1 - t)).addScaledVector(n, 0.0022);
        pn = out.clone().add(new THREE.Vector3(0, 0.25 * t, 0)).normalize();
      } else if (style === "polo") {
        // stand up the neck, then the fall folds over and lies on the shoulders, with points at the front
        const stand = new THREE.Vector3(0, 1, 0).addScaledVector(out, -0.12).normalize();
        const Hs = 0.028, F = 0.04 * (1 + 0.5 * tip);
        if (t < 0.35) {
          p = base.clone().addScaledVector(stand, Hs * (t / 0.35) - 0.003 * (1 - t / 0.35)).addScaledVector(n, 0.0022);
          pn = out.clone();
        } else {
          const k = (t - 0.35) / 0.65;
          // the fall: from the top of the stand, outwards and down over the shoulders; longer points at the front
          const down = new THREE.Vector3(0, -1, 0);
          p = base.clone()
            .addScaledVector(stand, Hs * (1 - k) ** 1.4)
            .addScaledVector(out, F * 0.85 * k)
            .addScaledVector(down, 0.012 * k + 0.03 * tip * k)
            .addScaledVector(n, 0.006 + 0.004 * Math.sin(k * Math.PI));
          pn = out.clone().multiplyScalar(0.55).add(new THREE.Vector3(0, 0.8, 0)).normalize();
        }
      } else {
        // rib: leaves the neck edge with a short stand, then lies on the shoulders
        const upT = upT0.clone().multiplyScalar(0.55).addScaledVector(outT, -0.45).normalize();
        const fold = 0.42;
        p = t < fold
          ? base.clone().addScaledVector(outT, W * 0.55 * (1 - t / fold) - 0.002 * (t / fold)).addScaledVector(n, 0.0016 + 0.0018 * Math.sin((t / fold) * Math.PI * 0.5))
          : base.clone().addScaledVector(upT, W * 0.42 * ((t - fold) / (1 - fold))).addScaledVector(n, 0.0034 - 0.002 * ((t - fold) / (1 - fold)));
        pn = (t < fold ? n.clone().addScaledVector(outT, -0.6 * (t / fold)) : n.clone().addScaledVector(upT, 0.4)).normalize();
      }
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
  if (style === "polo") addPlacket(b, pos, nrm, uv, col, idx);
  if (armEdges) for (const e of armEdges) addArmholeBinding(b, e, pos, nrm, uv, col, idx);

  // rib trims on both cuffs, in the trim (collar) colour, like a real set-in sleeve jersey
  const CW = 0.016, CSEG = 72, CROWS = 3;
  for (const arm of b.arms) {
    const start = pos.length / 3;
    for (let i = 0; i <= CSEG; i++) {
      const phi = -Math.PI + (i / CSEG) * 2 * Math.PI;
      for (let r = 0; r <= CROWS; r++) {
        const T = arm.L - CW + (CW + 0.0006) * (r / CROWS);
        const lift = 0.0016 + 0.0012 * Math.sin((r / CROWS) * Math.PI);
        const { q, n } = armPoint(b, arm, T, phi, lift);
        pos.push(q.x, q.y, q.z);
        nrm.push(n.x, n.y, n.z);
        uv.push(0.004, 0.5); // plain trim colour (away from any collar text)
        const ao = 0.93 + 0.07 * Math.sin((r / CROWS) * Math.PI);
        col.push(ao, ao, ao);
      }
    }
    const cuffIdx: number[] = [];
    for (let i = 0; i < CSEG; i++)
      for (let r = 0; r < CROWS; r++) {
        const a = start + i * (CROWS + 1) + r, c = a + CROWS + 1;
        cuffIdx.push(a, c, a + 1, a + 1, c, c + 1);
      }
    // face outwards
    const a = new THREE.Vector3().fromArray(pos, cuffIdx[0] * 3), b2 = new THREE.Vector3().fromArray(pos, cuffIdx[1] * 3), c = new THREE.Vector3().fromArray(pos, cuffIdx[2] * 3);
    if (b2.sub(a).cross(c.sub(a)).dot(new THREE.Vector3().fromArray(nrm, cuffIdx[0] * 3)) < 0)
      for (let t = 0; t < cuffIdx.length; t += 3) [cuffIdx[t + 1], cuffIdx[t + 2]] = [cuffIdx[t + 2], cuffIdx[t + 1]];
    idx.push(...cuffIdx);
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

/** The meshed body with hem and cuffs opened: the same for every collar, so it is built once per fit. */
const meshCache = new Map<string, Tri[]>();
function openBody(type: BodyType, sleeve: SleeveStyle): Tri[] {
  const mkey = `${type}|${sleeve}`;
  const hit = meshCache.get(mkey);
  if (hit) return hit;
  const b = makeBody(type, "round", sleeve);
  const f = (x: number, y: number, z: number) => bodySdf(b, x, y, z);
  const H = 0.0055;
  const reach = b.arms.length ? Math.abs(b.arms[0].C.x) + b.p.sleeve.rUp + 0.05 : b.rxA + 0.06;
  const low = b.arms.length ? Math.min(-0.045, b.arms[0].C.y - b.p.sleeve.rUp - 0.03) : -0.045;
  const depth = b.rzA + b.p.chest + 0.05;
  const { pos, idx } = surfaceNets(f, new THREE.Vector3(-reach, low, -depth), new THREE.Vector3(reach, b.H + 0.03, depth), H);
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
      const g = arm.seg[1];
      const rel = p.clone().sub(g.A);
      const t = rel.dot(g.d);
      const radial = rel.addScaledVector(g.d, -t).length();
      const onSleeve = armSdf(b, arm, p.x, p.y, p.z) < torsoSdf(b, p.x, p.y, p.z) - 0.002;
      return t > g.L * 0.4 && radial < b.p.sleeve.rUp * 1.8 && onSleeve ? t - g.L + 0.001 : -1;
    })[0];
  if (sleeve === "sleeveless") tris = clip(tris, (p) => -armholeField(b, p))[0]; // open the armholes
  meshCache.set(mkey, tris);
  return tris;
}

const cache = new Map<string, GarmentGeometry>();

export function buildGarment(type: BodyType, neckStyle: NeckStyle = "round", sleeve: SleeveStyle = "short"): GarmentGeometry {
  const key = `${type}|${neckStyle}|${sleeve}`;
  const hit = cache.get(key);
  if (hit) return cloneAll(hit);

  const b = makeBody(type, neckStyle, sleeve);
  let tris = openBody(type, sleeve);
  tris = clip(tris, (p) => -neckField(b, p))[0]; // keep everything outside the neck opening
  const edge = neckEdgeOf(b, tris);
  const armEdges = sleeve === "sleeveless" ? armholeEdgesOf(b, tris) : null;

  // cut into parts along the seams: the armholes first, then the side seams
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
    collar: collarGeometry(b, edge, armEdges),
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
export function partOutline(part: PartId, type: BodyType = "male", sleeve: SleeveStyle = "short"): [number, number][] {
  const b = makeBody(type, "round", sleeve);
  const e = edges(b);
  const pts: [number, number][] = [];
  const N = 48;
  const ys = Array.from({ length: N + 1 }, (_, i) => (i / N) * b.H);
  if (part === "front" || part === "back") {
    // set-in: full width up to the armhole, then the armhole curve in to the shoulder point and the shoulder seam to the neck
    const toU = (th: number) => (part === "front" ? (th + Math.PI / 2) / Math.PI : (th - Math.PI / 2) / Math.PI);
    const half: [number, number][] = [];
    for (const y of ys) {
      if (y <= b.yA) {
        const th = part === "front" ? e.front(y) : e.back(y);
        half.push([part === "front" ? th : 2 * Math.PI - th, 1 - vOf(b, y)]);
      } else {
        // armhole: from the side (theta = PI/2) curving in to the shoulder point
        const k = clamp((y - b.yA) / (b.SP.y - b.yA), 0, 1);
        const thS = Math.atan2(b.SP.x, b.rzA * 0.45);
        const thN = Math.atan2(b.p.neck[0], b.p.neck[1]);
        const thF = y <= b.SP.y
          ? Math.PI / 2 + (thS - Math.PI / 2) * Math.sin((k * Math.PI) / 2) ** 0.7
          : thS + (thN - thS) * clamp((y - b.SP.y) / (b.H - b.SP.y), 0, 1);
        const th = part === "front" ? thF : Math.PI - thF;
        half.push([part === "front" ? th : 2 * Math.PI - th, 1 - vOf(b, y)]);
      }
    }
    for (const [th, v] of half) pts.push([toU(th), v]);
    for (const [th, v] of [...half].reverse()) pts.push([toU(part === "front" ? -th : 2 * Math.PI - th), v]);
    return pts;
  }
  if (part === "sideLeft" || part === "sideRight") {
    const yTop = b.yA;
    const sy = Array.from({ length: N + 1 }, (_, i) => (i / N) * yTop);
    const off = part === "sideRight" ? 1.05 : 2 * Math.PI - 1.85;
    for (const y of sy) {
      const th = part === "sideRight" ? e.front(y) : 2 * Math.PI - e.back(y);
      pts.push([(th - off) / 0.8, 1 - vOf(b, y) / b.AV]);
    }
    for (const y of [...sy].reverse()) {
      const th = part === "sideRight" ? e.back(y) : 2 * Math.PI - e.front(y);
      pts.push([(th - off) / 0.8, 1 - vOf(b, y) / b.AV]);
    }
    return pts;
  }
  if (part === "sleeveLeft" || part === "sleeveRight") {
    // set-in sleeve: a bell-shaped cap (the armhole seam) above a straight cuff
    const arm = b.arms[0];
    if (!arm) return [[0, 0], [1, 0], [1, 1], [0, 1]];
    const vAt = (t: number) => 1 - (t - b.capT) / b.vLen;
    const M = 64;
    for (let i = 0; i <= M; i++) {
      const phi = -Math.PI + (i / M) * 2 * Math.PI;
      pts.push([(phi + Math.PI) / (2 * Math.PI), 1 - vAt(seamT(b, arm, phi))]);
    }
    // cuff: at the bottom of the canvas for short sleeves, higher up for cap sleeves
    const cuffY = 1 - vAt(arm.L);
    pts.push([1, cuffY], [0, cuffY]);
    return pts;
  }
  return [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ];
}

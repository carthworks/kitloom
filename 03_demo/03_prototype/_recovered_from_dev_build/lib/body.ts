import * as THREE from "three";
import type { BodyType, PartId } from "./design";

/**
 * Parametric garment that follows a body shape (male or female).
 * Every printable part is its own surface with its own UVs, so it can be selected,
 * coloured and printed on its own. Units are metres; the jersey stands on y = 0 at the hem.
 *
 * Replace with real CLO3D / Style3D glTF cuts later: keep the part names and UV conventions.
 */

type Profile = {
  height: number;
  /** [v, rx (half width), rz (half depth)] from hem (v = 0) to armpit (v = ARMPIT) */
  keys: [number, number, number][];
  neck: [number, number];
  chest: number; // forward bulge at the chest (bust for female)
  sleeve: { length: number; rootY: number; rootZ: number; taper: number; angle: number };
};

const ARMPIT = 0.78;

const PROFILES: Record<BodyType, Profile> = {
  male: {
    height: 0.74,
    keys: [
      [0, 0.25, 0.152],
      [0.3, 0.24, 0.148],
      [0.55, 0.256, 0.162],
      [0.7, 0.266, 0.17],
      [ARMPIT, 0.264, 0.164],
    ],
    neck: [0.082, 0.078],
    chest: 0.012,
    sleeve: { length: 0.25, rootY: 0.088, rootZ: 0.1, taper: 0.86, angle: 50 },
  },
  female: {
    height: 0.68,
    keys: [
      [0, 0.238, 0.15],
      [0.34, 0.2, 0.134],
      [0.55, 0.214, 0.146],
      [0.68, 0.222, 0.156],
      [ARMPIT, 0.214, 0.15],
    ],
    neck: [0.078, 0.072],
    chest: 0.042,
    sleeve: { length: 0.2, rootY: 0.078, rootZ: 0.09, taper: 0.88, angle: 52 },
  },
};

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Torso radii and height at v (0 = hem, 1 = neck). */
function torsoRing(p: Profile, v: number) {
  const yA = p.height * 0.86;
  if (v <= ARMPIT) {
    let i = 0;
    while (i < p.keys.length - 2 && v > p.keys[i + 1][0]) i++;
    const [v0, x0, z0] = p.keys[i];
    const [v1, x1, z1] = p.keys[i + 1];
    const t = smooth(v0, v1, v);
    return { rx: x0 + (x1 - x0) * t, rz: z0 + (z1 - z0) * t, y: (v / ARMPIT) * yA };
  }
  // shoulders: a rounded corner, then a gentle slope up to the neck
  const t = (v - ARMPIT) / (1 - ARMPIT);
  const [, xA, zA] = p.keys[p.keys.length - 1];
  const k = Math.pow(t, 1.25);
  const rise = 0.55 * smooth(0, 0.35, t) + 0.45 * t;
  return {
    rx: xA + (p.neck[0] - xA) * k,
    rz: zA + (p.neck[1] - zA) * k,
    y: yA + (p.height - yA) * rise,
  };
}

/** Side seams: the front/back panels widen into the shoulders, so the side panels end in a point at the armpit. */
function frontEdge(v: number) {
  return 1.05 + (Math.PI / 2 - 1.05) * smooth(0.6, 0.8, v);
}
function backEdge(v: number) {
  return 1.85 + (Math.PI / 2 - 1.85) * smooth(0.6, 0.8, v);
}

function torsoPoint(p: Profile, theta: number, v: number) {
  const r = torsoRing(p, v);
  let z = r.rz * Math.cos(theta);
  if (Math.cos(theta) > 0) {
    const g = Math.exp(-(((v - 0.64) / 0.075) ** 2));
    const bump = Math.exp(-(((theta - 0.42) / 0.3) ** 2)) + Math.exp(-(((theta + 0.42) / 0.3) ** 2));
    z += p.chest * g * bump * Math.cos(theta);
  }
  return new THREE.Vector3(r.rx * Math.sin(theta), r.y, z);
}

/** Builds an indexed surface from a parametric function over s,t in [0,1]. */
function surface(ns: number, nt: number, at: (s: number, t: number) => { p: THREE.Vector3; uv: [number, number] }, flip = false) {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= nt; j++)
    for (let i = 0; i <= ns; i++) {
      const r = at(i / ns, j / nt);
      pos.push(r.p.x, r.p.y, r.p.z);
      uv.push(r.uv[0], r.uv[1]);
    }
  const row = ns + 1;
  for (let j = 0; j < nt; j++)
    for (let i = 0; i < ns; i++) {
      const a = j * row + i, b = a + 1, c = a + row, d = c + 1;
      if (flip) idx.push(a, c, b, b, c, d);
      else idx.push(a, b, c, b, d, c);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function sleeve(p: Profile, side: 1 | -1) {
  const s = p.sleeve;
  const a = (s.angle * Math.PI) / 180;
  const ring = torsoRing(p, 0.8);
  const root = new THREE.Vector3(side * ring.rx * 0.86, ring.y - 0.015, 0);
  const d = new THREE.Vector3(side * Math.cos(a), -Math.sin(a), 0).normalize();
  const n1 = new THREE.Vector3(0, 0, 1);
  const n2 = new THREE.Vector3().crossVectors(n1, d).multiplyScalar(side).normalize(); // points up and out
  const start = root.clone().addScaledVector(d, -0.02);
  return surface(
    48,
    24,
    (u, t) => {
      const phi = Math.PI + u * Math.PI * 2 * side; // seam under the arm
      const taper = 1 - (1 - s.taper) * t;
      const flare = 1 + 0.1 * (1 - smooth(0, 0.3, t)); // a little wider at the armhole
      const c = start.clone().addScaledVector(d, t * s.length);
      const pt = c
        .addScaledVector(n2, Math.cos(phi) * s.rootY * taper * flare)
        .addScaledVector(n1, Math.sin(phi) * s.rootZ * taper * flare);
      return { p: pt, uv: [u, 1 - t] };
    },
  );
}

export type GarmentGeometry = Record<PartId, THREE.BufferGeometry>;

export function buildGarment(type: BodyType): GarmentGeometry {
  const p = PROFILES[type];
  const NV = 72;

  const front = surface(56, NV, (s, v) => {
    const e = frontEdge(v);
    const th = -e + s * 2 * e;
    return { p: torsoPoint(p, th, v), uv: [(th + Math.PI / 2) / Math.PI, v] };
  });

  const back = surface(56, NV, (s, v) => {
    const e = backEdge(v);
    const th = e + s * (2 * Math.PI - 2 * e);
    return { p: torsoPoint(p, th, v), uv: [(th - Math.PI / 2) / Math.PI, v] };
  });

  const sideRight = surface(10, 48, (s, t) => {
    const v = t * 0.8;
    const a = frontEdge(v), b = backEdge(v);
    const th = a + s * (b - a);
    return { p: torsoPoint(p, th, v), uv: [(th - 1.05) / 0.8, t] };
  });

  const sideLeft = surface(10, 48, (s, t) => {
    const v = t * 0.8;
    const a = 2 * Math.PI - backEdge(v), b = 2 * Math.PI - frontEdge(v);
    const th = a + s * (b - a);
    return { p: torsoPoint(p, th, v), uv: [(th - (2 * Math.PI - 1.85)) / 0.8, t] };
  });

  const collar = surface(72, 4, (s, t) => {
    const th = s * Math.PI * 2;
    const top = torsoRing(p, 1);
    const k = 1 - 0.07 * t;
    const dip = 0.02 * Math.max(0, Math.cos(th)) ** 3; // a round neck sits lower at the front
    return {
      p: new THREE.Vector3(top.rx * k * Math.sin(th), top.y - dip + t * 0.036, top.rz * k * Math.cos(th)),
      uv: [s, t],
    };
  });

  const geos: GarmentGeometry = {
    front,
    back,
    sideLeft,
    sideRight,
    sleeveRight: sleeve(p, 1),
    sleeveLeft: sleeve(p, -1),
    collar,
  };
  // centre vertically around the origin for the camera
  Object.values(geos).forEach((g) => g.translate(0, -p.height / 2, 0));
  return geos;
}

/**
 * Outline of each part in its own panel (0..1 UV space, y down), i.e. the cut piece shape.
 * Drawn in the 2D editor so people see exactly which area of the canvas shows on the jersey.
 */
export function partOutline(part: PartId): [number, number][] {
  const pts: [number, number][] = [];
  const N = 40;
  if (part === "front" || part === "back") {
    const edge = part === "front" ? frontEdge : backEdge;
    const toU = (th: number) => (part === "front" ? (th + Math.PI / 2) / Math.PI : (th - Math.PI / 2) / Math.PI);
    for (let i = 0; i <= N; i++) {
      const v = i / N;
      const e = edge(v);
      pts.push([toU(part === "front" ? e : 2 * Math.PI - e), 1 - v]);
    }
    for (let i = N; i >= 0; i--) {
      const v = i / N;
      const e = edge(v);
      pts.push([toU(part === "front" ? -e : e), 1 - v]);
    }
    return pts;
  }
  if (part === "sideLeft" || part === "sideRight") {
    for (let i = 0; i <= N; i++) {
      const t = i / N, v = t * 0.8;
      const th = part === "sideRight" ? frontEdge(v) : 2 * Math.PI - backEdge(v);
      pts.push([(th - (part === "sideRight" ? 1.05 : 2 * Math.PI - 1.85)) / 0.8, 1 - t]);
    }
    for (let i = N; i >= 0; i--) {
      const t = i / N, v = t * 0.8;
      const th = part === "sideRight" ? backEdge(v) : 2 * Math.PI - frontEdge(v);
      pts.push([(th - (part === "sideRight" ? 1.05 : 2 * Math.PI - 1.85)) / 0.8, 1 - t]);
    }
    return pts;
  }
  return [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ];
}

import * as THREE from "three";
import type { BodyType, PartId } from "./design";

/**
 * Parametric garment that follows a natural athletic body shape (male or female)
 * with realistic cloth drape, underarm tension folds, subtle asymmetry, and baked
 * vertex ambient occlusion. Every printable part is its own surface with its own UVs
 * so it can be selected, coloured, and printed independently.
 * Units are metres; the jersey stands on y = 0 at the hem.
 */

type Profile = {
  height: number;
  /** [v, rx (half width), rz (half depth)] from hem (v = 0) to armpit (v = ARMPIT) */
  keys: [number, number, number][];
  neck: [number, number];
  chest: number; // forward bulge at the chest (bust for female)
  sleeve: { length: number; rootY: number; rootZ: number; taper: number; angle: number };
};

export type NeckStyle = "round" | "v";

const ARMPIT = 0.78;

const PROFILES: Record<BodyType, Profile> = {
  male: {
    height: 0.75,
    keys: [
      [0, 0.244, 0.126],
      [0.28, 0.234, 0.122],
      [0.52, 0.246, 0.134],
      [0.7, 0.262, 0.144],
      [ARMPIT, 0.264, 0.14],
    ],
    neck: [0.088, 0.072],
    chest: 0.014,
    sleeve: { length: 0.245, rootY: 0.084, rootZ: 0.088, taper: 0.84, angle: 69 },
  },
  female: {
    height: 0.69,
    keys: [
      [0, 0.236, 0.128],
      [0.32, 0.198, 0.118],
      [0.54, 0.214, 0.132],
      [0.68, 0.222, 0.138],
      [ARMPIT, 0.214, 0.132],
    ],
    neck: [0.082, 0.068],
    chest: 0.036,
    sleeve: { length: 0.205, rootY: 0.074, rootZ: 0.08, taper: 0.86, angle: 70 },
  },
};

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Normalize angle to [-PI, PI]. */
function wrapAngle(a: number) {
  let r = (a + Math.PI) % (Math.PI * 2);
  if (r < 0) r += Math.PI * 2;
  return r - Math.PI;
}

/** Neckline vertical dip: crisp V-neck or classic round crew-neck. */
function neckDip(theta: number, style: NeckStyle) {
  const th = Math.abs(wrapAngle(theta));
  const back = Math.max(0, -Math.cos(theta));
  if (style === "v") {
    const vFront = Math.max(0, 1 - th / 0.85);
    return 0.068 * Math.pow(vFront, 1.35) - 0.01 * back ** 2;
  }
  const front = Math.max(0, Math.cos(theta));
  return 0.032 * front ** 2.4 - 0.008 * back ** 2;
}

/** Torso radii and height at v (0 = hem, 1 = neck). */
function torsoRing(p: Profile, v: number) {
  const yA = p.height * 0.85;
  if (v <= ARMPIT) {
    let i = 0;
    while (i < p.keys.length - 2 && v > p.keys[i + 1][0]) i++;
    const [v0, x0, z0] = p.keys[i];
    const [v1, x1, z1] = p.keys[i + 1];
    const t = smooth(v0, v1, v);
    return { rx: x0 + (x1 - x0) * t, rz: z0 + (z1 - z0) * t, y: (v / ARMPIT) * yA };
  }
  // shoulders: natural rounded deltoid curve sloping smoothly up to the collar
  const t = (v - ARMPIT) / (1 - ARMPIT);
  const [, xA, zA] = p.keys[p.keys.length - 1];
  const k = Math.pow(t, 1.18);
  const rise = 0.58 * smooth(0, 0.42, t) + 0.42 * t;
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

/**
 * Natural vertical gravity drapery folds + underarm hanging folds + cavity AO.
 * Modeled after real hung athletic jerseys: long vertical drapery columns from armpit to hem
 * instead of bumpy horizontal sine ripples.
 */
function torsoCloth(theta: number, v: number): { disp: number; ao: number } {
  const th = wrapAngle(theta);
  let disp = 0;
  let ao = 1.0;

  // 1. Long vertical-diagonal drapery columns falling from each armpit toward the hem
  for (const side of [-1, 1] as const) {
    const shift = side === 1 ? 0.0 : 0.7;
    // Slight inward diagonal drift as fabric hangs down from the armpit
    const driftTh = th - side * (1.12 - (0.72 - v) * 0.32);
    const colEnv = Math.exp(-((driftTh / 0.36) ** 2)) * (1 - smooth(0.68, 0.84, v));
    // Soft broad vertical flute (2 primary hanging folds near each side)
    const flute = Math.sin(driftTh * 11.5 + v * 2.2 + shift) * 0.7 + Math.cos(driftTh * 6.0 - v * 1.4) * 0.3;
    disp += 0.0052 * colEnv * flute;

    // Deep soft ambient occlusion tucked right under the armhole
    const pitEnv = Math.exp(-(((v - 0.74) / 0.1) ** 2) - (((th - side * Math.PI * 0.5) / 0.32) ** 2));
    ao -= 0.17 * pitEnv;
  }

  // 2. Soft vertical hanging flutes along the lower half down to the loose hem
  const hemEnv = 1 - smooth(0.05, 0.58, v);
  const drape =
    Math.sin(th * 4.0 + 0.35) * 0.5 +
    Math.sin(th * 7.0 - 0.9 + v * 1.2) * 0.3 +
    Math.cos(th * 2.0 + 0.2) * 0.2;
  disp += 0.0044 * hemEnv * drape;

  // Cavity AO in fold valleys so drapery reads cleanly with soft depth
  if (disp < 0) {
    ao -= Math.min(0.15, -disp * 22);
  }
  const neckGroove = smooth(0.955, 1.0, v);
  ao -= 0.06 * neckGroove;

  return { disp, ao: Math.max(0.72, Math.min(1.0, ao)) };
}

function torsoPoint(p: Profile, theta: number, v: number, neckStyle: NeckStyle = "round", withFolds = true) {
  const r = torsoRing(p, v);
  const c = Math.cos(theta);
  const s = Math.sin(theta);

  // Stronger superellipse flattening so front chest & back hang naturally flat like real fabric
  const broad = 1 + 0.06 * Math.cos(2 * theta) * (1 - smooth(0.78, 1.0, v));
  let x = r.rx * s * broad;
  let z = r.rz * c * (1 - 0.04 * Math.sin(theta) ** 2);
  let y = r.y;

  // Natural athletic posture: subtle forward lean at chest/neck, gentle lumbar curve at lower back
  z += 0.008 * smooth(0.45, 0.92, v);
  if (c > 0) {
    const g = Math.exp(-(((v - 0.66) / 0.1) ** 2));
    const pec = Math.exp(-(((wrapAngle(theta) - 0.42) / 0.36) ** 2)) + Math.exp(-(((wrapAngle(theta) + 0.42) / 0.36) ** 2));
    z += p.chest * g * pec * c;
  } else {
    const scap = Math.exp(-(((v - 0.72) / 0.1) ** 2));
    const spineGroove = Math.exp(-(((Math.abs(wrapAngle(theta)) - Math.PI) / 0.22) ** 2));
    z += (-0.007 * scap + 0.005 * spineGroove * scap) * -c;
    const lumbar = Math.exp(-(((v - 0.3) / 0.14) ** 2));
    z += 0.009 * lumbar * -c;
  }

  // Smooth crew-neck or V-neck dip at the top of the torso
  const neckBlend = smooth(0.82, 1.0, v);
  y -= neckDip(theta, neckStyle) * neckBlend;

  // Gentle organic bottom hem drape wave
  const hemBlend = 1 - smooth(0.0, 0.16, v);
  y -= (0.006 * c * c + 0.0035 * Math.sin(theta * 4 + 0.6)) * hemBlend;

  let ao = 1.0;
  if (withFolds) {
    const cloth = torsoCloth(theta, v);
    const radialLen = Math.hypot(x, z) || 1;
    x += (x / radialLen) * cloth.disp;
    z += (z / radialLen) * cloth.disp;
    ao = cloth.ao;
  }

  return { p: new THREE.Vector3(x, y, z), ao };
}

/** Builds an indexed surface with vertex AO colors from a parametric function over s,t in [0,1]. */
function surface(
  ns: number,
  nt: number,
  at: (s: number, t: number) => { p: THREE.Vector3; uv: [number, number]; ao?: number },
  flip = false,
) {
  const pos: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= nt; j++)
    for (let i = 0; i <= ns; i++) {
      const r = at(i / ns, j / nt);
      pos.push(r.p.x, r.p.y, r.p.z);
      uv.push(r.uv[0], r.uv[1]);
      const shade = r.ao ?? 1.0;
      col.push(shade, shade, shade);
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
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Sleeve that grows smoothly out of the torso with natural downward hang,
 * rounded shoulder cap, underarm compression folds, and soft cuff drape.
 */
function sleeve(p: Profile, side: 1 | -1, neckStyle: NeckStyle) {
  const s = p.sleeve;
  const a = (s.angle * Math.PI) / 180;
  const VC = 0.81; // armhole centre height on the torso (v)
  const AV = 0.115; // armhole half-height (v)
  const AT = 0.48; // armhole half-width around the body (radians)
  const sideTheta = side === 1 ? Math.PI / 2 : -Math.PI / 2;
  const asym = side === 1 ? 0 : 0.9;

  // armhole point on the torso, nudged slightly outwards so it never sinks into the body
  const armhole = (phi: number) => {
    const th = sideTheta - side * AT * Math.sin(phi); // sin > 0 = towards the front
    const v = Math.min(0.985, VC + AV * Math.cos(phi)); // cos > 0 = up towards the shoulder
    const pt = torsoPoint(p, th, v, neckStyle, false).p;
    return pt.multiplyScalar(1.006);
  };

  const centre = torsoPoint(p, sideTheta, VC, neckStyle, false).p;
  centre.z = 0.006;
  // Natural downward hang closely framing the torso with a gentle forward arm pitch
  const d = new THREE.Vector3(side * Math.cos(a), -Math.sin(a), 0.08).normalize();
  const front = new THREE.Vector3(0, 0, 1);
  const up = new THREE.Vector3().crossVectors(front, d).multiplyScalar(side).normalize();
  const orthoFront = new THREE.Vector3().crossVectors(d, up).multiplyScalar(side).normalize();
  const start = centre.clone().addScaledVector(d, 0.028);

  return surface(
    56,
    36,
    (u, t) => {
      const phi = Math.PI + u * Math.PI * 2; // seam under the arm (cos(phi) = -1 at u=0,1)
      const taper = 1 - (1 - s.taper) * Math.pow(t, 0.85);
      const deltoid = 1 + 0.08 * Math.max(0, Math.cos(phi)) * Math.exp(-(((t - 0.18) / 0.18) ** 2));

      // Long vertical hanging drapery folds down the sleeve (like real hung fabric)
      const underarm = Math.max(0, -Math.cos(phi));
      const hangEnv = smooth(0.08, 0.45, t);
      const longFolds =
        (Math.sin(phi * 4 + t * 2.2 + asym) * 0.55 + Math.sin(phi * 7 - t * 1.5 + asym) * 0.35) * 0.0036 * hangEnv;
      const pitFold = Math.sin(t * 16 + Math.sin(phi) * 2 + asym) * 0.0028 * underarm * Math.exp(-(((t - 0.24) / 0.18) ** 2));
      const radOffset = longFolds + pitFold;

      // Subtle downward gravity droop near the cuff
      const droop = -0.005 * t * t;

      const rx = s.rootY * taper * deltoid + radOffset;
      const rz = s.rootZ * taper + radOffset;

      const tube = start
        .clone()
        .addScaledVector(d, t * s.length)
        .addScaledVector(up, Math.cos(phi) * rx)
        .addScaledVector(orthoFront, Math.sin(phi) * rz);
      tube.y += droop;

      const w = smooth(0, 0.46, t); // smoother shoulder-to-sleeve blend
      const pt = armhole(phi).lerp(tube, w);

      // Vertex AO: natural shadow under the armpit, fold valleys, and subtle cuff stitch line
      let ao = 1.0;
      ao -= 0.18 * underarm * (1 - smooth(0.05, 0.58, t));
      if (radOffset < 0) ao -= Math.min(0.12, -radOffset * 24);
      // Subtle double-stitched cuff hem indentation shadow near t ≈ 0.90
      const cuffStitch = Math.exp(-(((t - 0.9) / 0.018) ** 2));
      ao -= 0.07 * cuffStitch;

      return { p: pt, uv: [u, 1 - t], ao: Math.max(0.72, Math.min(1.0, ao)) };
    },
    side === -1,
  );
}

export type GarmentGeometry = Record<PartId, THREE.BufferGeometry>;

export function buildGarment(type: BodyType, neckStyle: NeckStyle = "round"): GarmentGeometry {
  const p = PROFILES[type];
  const NV = 96;

  const front = surface(72, NV, (s, v) => {
    const e = frontEdge(v);
    const th = -e + s * 2 * e;
    const { p: pt, ao } = torsoPoint(p, th, v, neckStyle);
    return { p: pt, uv: [(th + Math.PI / 2) / Math.PI, v], ao };
  });

  const back = surface(72, NV, (s, v) => {
    const e = backEdge(v);
    const th = e + s * (2 * Math.PI - 2 * e);
    const { p: pt, ao } = torsoPoint(p, th, v, neckStyle);
    return { p: pt, uv: [(th - Math.PI / 2) / Math.PI, v], ao };
  });

  const sideRight = surface(16, 64, (s, t) => {
    const v = t * 0.8;
    const a = frontEdge(v), b = backEdge(v);
    const th = a + s * (b - a);
    const { p: pt, ao } = torsoPoint(p, th, v, neckStyle);
    return { p: pt, uv: [(th - 1.05) / 0.8, t], ao };
  });

  const sideLeft = surface(16, 64, (s, t) => {
    const v = t * 0.8;
    const a = 2 * Math.PI - backEdge(v), b = 2 * Math.PI - frontEdge(v);
    const th = a + s * (b - a);
    const { p: pt, ao } = torsoPoint(p, th, v, neckStyle);
    return { p: pt, uv: [(th - (2 * Math.PI - 1.85)) / 0.8, t], ao };
  });

  const collar = surface(80, 8, (s, t) => {
    const th = s * Math.PI * 2;
    const base = torsoPoint(p, th, 1, neckStyle, false).p;
    const bulge = 1 + 0.025 * Math.sin(t * Math.PI) - 0.05 * t;
    const rise = t * (neckStyle === "v" ? 0.026 : 0.03);
    const ao = 0.91 + 0.09 * smooth(0, 0.35, t);
    return {
      p: new THREE.Vector3(base.x * bulge, base.y + rise, base.z * bulge),
      uv: [s, t],
      ao,
    };
  });

  const geos: GarmentGeometry = {
    front,
    back,
    sideLeft,
    sideRight,
    sleeveRight: sleeve(p, 1, neckStyle),
    sleeveLeft: sleeve(p, -1, neckStyle),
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

/**
 * Jersey silhouette in a 240 x 240 "pattern space" (y grows downward),
 * shared by the 3D geometry and the 2D texture painter.
 *
 * The texture is 2:1. The left half is the FRONT panel, the right half the BACK.
 * Each half maps the bounding box below to the full half.
 */
export const BOX = { x: 16, y: 8, w: 208, h: 224 };

export const OUTLINE: [number, number][] = [
  [60, 20],
  [100, 8],
  [110, 18],
  [120, 22],
  [130, 18],
  [140, 8],
  [180, 20],
  [224, 62],
  [192, 92],
  [176, 80],
  [176, 232],
  [64, 232],
  [64, 80],
  [48, 92],
  [16, 62],
];

/** Torso area (everything that is not a sleeve). */
export const BODY: [number, number][] = [
  [62, 22],
  [100, 8],
  [140, 8],
  [178, 22],
  [176, 80],
  [176, 232],
  [64, 232],
  [64, 80],
];

export const SIDE_LEFT: [number, number][] = [
  [64, 96],
  [76, 96],
  [76, 232],
  [64, 232],
];
export const SIDE_RIGHT: [number, number][] = [
  [164, 96],
  [176, 96],
  [176, 232],
  [164, 232],
];

/** Collar band, front (deep) and back (shallow) */
export const COLLAR_FRONT = { cx: 120, cy: 6, r: 22 };
export const COLLAR_BACK = { cx: 120, cy: 2, r: 20 };

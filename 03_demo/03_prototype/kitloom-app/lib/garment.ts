"use client";

import * as THREE from "three";
import { NDSLoader } from "./nds";
import type { BodyType, CollarType, PartId, SleeveType } from "./design";

/**
 * The app's only source of jersey geometry: encrypted .nds models built by `npm run models`
 * (scripts/build-models.ts), loaded with NDSLoader. The model generator itself is never bundled.
 */
export type GarmentGeometry = Record<PartId, THREE.BufferGeometry>;

const MODEL_KEY = process.env.NEXT_PUBLIC_KITLOOM_MODEL_KEY ?? "kitloom-dev-key";
const MODEL_PATH = "/models/";

const loader = new NDSLoader().setPath(MODEL_PATH).setKey(MODEL_KEY);
const cache = new Map<string, Promise<GarmentGeometry>>();

/** Loads (once) and returns the jersey for a fit and collar. Geometries are shared: don't dispose them. */
export function loadGarment(type: BodyType, collar: CollarType, sleeve: SleeveType = "short"): Promise<GarmentGeometry> {
  const key = `${type}-${collar}-${sleeve}`;
  let p = cache.get(key);
  if (!p) {
    p = loader.loadAsync(`${key}.nds`).then(({ parts }) => parts as GarmentGeometry);
    p.catch(() => cache.delete(key)); // allow a retry after a network error
    cache.set(key, p);
  }
  return p;
}

/**
 * Box around the jersey; width and depth both set to the larger of the two, so a camera framed
 * on it keeps the jersey in view when it turns to the back or side.
 */
export function garmentBox(geos: GarmentGeometry) {
  const box = new THREE.Box3();
  for (const g of Object.values(geos)) {
    if (!g.boundingBox) g.computeBoundingBox();
    box.union(g.boundingBox!);
  }
  const r = Math.max(box.max.x, -box.min.x, box.max.z, -box.min.z);
  box.min.x = box.min.z = -r;
  box.max.x = box.max.z = r;
  return box;
}

export { armpitV, partOutline } from "./garment-data";

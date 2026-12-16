import data from "./generated/garment-data.json";
import type { BodyType, PartId, SleeveType } from "./design";

/** Cut-piece data generated with the models (npm run models): small, no 3D code. */
type FitData = { armpitV: number; outlines: Record<PartId, [number, number][]> };
const FITS = data as unknown as Record<BodyType, Record<SleeveType, FitData>>;

/** Cut-piece outline of a part in its own panel (0..1, y down). */
export function partOutline(part: PartId, type: BodyType = "male", sleeve: SleeveType = "short"): [number, number][] {
  return FITS[type][sleeve].outlines[part];
}

/** Height of the armpit as a fraction of the body: side panels run from the hem up to here. */
export function armpitV(type: BodyType, sleeve: SleeveType = "short") {
  return FITS[type][sleeve].armpitV;
}

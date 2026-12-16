import { z } from "zod";

/**
 * The DesignSpec is the single source of truth for a jersey.
 * The same spec drives the 3D preview texture AND the print files,
 * so what the captain approves is exactly what the factory prints.
 */

export const PATTERN_IDS = [
  "solid",
  "stripes",
  "hoops",
  "chevron",
  "topo",
  "halftone",
  "kolam",
  "custom",
  "gradient",
] as const;
export type PatternId = (typeof PATTERN_IDS)[number];

/** Every printable part of the garment. Each is its own mesh in 3D and its own panel in print. */
export const PART_IDS = ["front", "back", "sideLeft", "sideRight", "sleeveLeft", "sleeveRight", "collar"] as const;
export type PartId = (typeof PART_IDS)[number];

export const PART_LABEL: Record<PartId, string> = {
  front: "Front",
  back: "Back",
  sideLeft: "Left side panel",
  sideRight: "Right side panel",
  sleeveLeft: "Left sleeve",
  sleeveRight: "Right sleeve",
  collar: "Collar",
};

/** Pairs that usually match; editing one can mirror to the other. */
export const PART_PAIR: Partial<Record<PartId, PartId>> = {
  sideLeft: "sideRight",
  sideRight: "sideLeft",
  sleeveLeft: "sleeveRight",
  sleeveRight: "sleeveLeft",
};

export const BODY_TYPES = ["male", "female"] as const;
export type BodyType = (typeof BODY_TYPES)[number];

export const SIZES = ["XS", "S", "M", "L", "XL", "XXL", "3XL"] as const;
export type Size = (typeof SIZES)[number];

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const PartSchema = z.object({
  base: hex,
  accent: hex,
  pattern: z.enum(PATTERN_IDS),
  scale: z.number().min(0.5).max(5),
  angle: z.number().min(0).max(180),
  /** Gradient: optional middle colour, linear or radial, and whether it flows across the whole kit. */
  mid: hex.optional(),
  gradientType: z.enum(["linear", "radial"]).optional(),
  gradientSpan: z.enum(["part", "kit"]).optional(),
  /** Custom pattern: the uploaded tile image (data URL), repeated with scale and angle. */
  tile: z.string().max(3_000_000).optional(),
  /** Fabric.js objects (images, logos, text) placed on this part, as Fabric JSON. */
  objects: z.array(z.any()),
});
export type PartSpec = z.infer<typeof PartSchema>;
/** Kept for the pattern painter, which only needs the fill fields. */
export type ZoneFill = Omit<PartSpec, "objects">;

export const TextStyleSchema = z.object({
  font: z.enum(["Sora", "Inter", "Impact"]),
  color: hex,
  outline: hex,
});

export const RosterEntrySchema = z.object({
  id: z.string(),
  name: z.string().max(14),
  number: z.string().max(3),
  size: z.enum(SIZES).or(z.literal("")),
  phone: z.string(),
  paid: z.boolean(),
});
export type RosterEntry = z.infer<typeof RosterEntrySchema>;

export const DesignSpecSchema = z.object({
  id: z.string(),
  teamName: z.string().max(24),
  kitName: z.string(),
  productId: z.string(),
  bodyType: z.enum(BODY_TYPES),
  parts: z.record(z.enum(PART_IDS), PartSchema),
  chestText: z.string().max(18),
  frontNumber: z.boolean(),
  /** Collar style; when missing, the product's own cut (V-neck for football, round otherwise). */
  collar: z.enum(["round", "v", "polo", "mandarin"]).optional(),
  /** Sleeve style; when missing, the product's own cut (sleeveless for kabaddi, short otherwise). */
  sleeve: z.enum(["short", "cap", "sleeveless"]).optional(),
  previewName: z.string().max(14),
  previewNumber: z.string().max(3),
  text: TextStyleSchema,
  roster: z.array(RosterEntrySchema),
  status: z.enum(["draft", "shared", "approved", "ordered"]),
  version: z.number(),
});
export type DesignSpec = z.infer<typeof DesignSpecSchema>;
export type CollarType = NonNullable<DesignSpec["collar"]>;

export const COLLAR_TYPES: { id: CollarType; label: string }[] = [
  { id: "round", label: "Round" },
  { id: "v", label: "V-neck" },
  { id: "polo", label: "Polo" },
  { id: "mandarin", label: "Mandarin" },
];

export type SleeveType = NonNullable<DesignSpec["sleeve"]>;

export const SLEEVE_TYPES: { id: SleeveType; label: string }[] = [
  { id: "short", label: "Short" },
  { id: "cap", label: "Cap" },
  { id: "sleeveless", label: "Sleeveless" },
];

/** The sleeves a design is shown and printed with. */
export function sleeveOf(spec: Pick<DesignSpec, "sleeve" | "productId">): SleeveType {
  if (spec.sleeve) return spec.sleeve;
  const p = PRODUCTS.find((x) => x.id === spec.productId);
  return p?.cut === "Sleeveless" ? "sleeveless" : "short";
}

/** The collar a design is shown and printed with. */
export function collarOf(spec: Pick<DesignSpec, "collar" | "productId">): CollarType {
  return spec.collar ?? (spec.productId === "football-v" ? "v" : "round");
}

export const PRODUCTS = [
  { id: "cricket-round", sport: "Cricket", cut: "Round-neck", basePriceInr: 0 },
  { id: "football-v", sport: "Football", cut: "V-neck", basePriceInr: 0 },
  { id: "kabaddi-sleeveless", sport: "Kabaddi", cut: "Sleeveless", basePriceInr: 0 },
  { id: "esports-round", sport: "Esports", cut: "Round-neck", basePriceInr: 0 },
  { id: "volleyball-round", sport: "Volleyball", cut: "Round-neck", basePriceInr: 0 },
  { id: "corporate-round", sport: "Corporate", cut: "Round-neck", basePriceInr: 0 },
] as const;

export type SportName = (typeof PRODUCTS)[number]["sport"];

/** Parts a design actually has: sleeveless designs have no sleeves. Accepts a design, or a product id (its default sleeves). */
export function partsFor(spec: string | Pick<DesignSpec, "sleeve" | "productId">): PartId[] {
  const s = typeof spec === "string" ? sleeveOf({ productId: spec }) : sleeveOf(spec);
  return s === "sleeveless" ? PART_IDS.filter((id) => id !== "sleeveLeft" && id !== "sleeveRight") : [...PART_IDS];
}

export function sportOf(productId: string): SportName {
  return (PRODUCTS.find((p) => p.id === productId) ?? PRODUCTS[0]).sport;
}

/** Fixed printable palette. Each factory can replace this with its own. */
export const PALETTE: { name: string; hex: string }[] = [
  { name: "Loom teal", hex: "#0E7C7B" },
  { name: "Ink", hex: "#111827" },
  { name: "White", hex: "#FAFAF7" },
  { name: "Royal blue", hex: "#1D4ED8" },
  { name: "Red", hex: "#DC2626" },
  { name: "Green", hex: "#15803D" },
  { name: "Yellow", hex: "#FACC15" },
  { name: "Thread orange", hex: "#FF6B2C" },
  { name: "Maroon", hex: "#7F1D1D" },
  { name: "Sky", hex: "#38BDF8" },
  { name: "Purple", hex: "#6D28D9" },
  { name: "Grey", hex: "#6B7280" },
  { name: "Lime", hex: "#C6F432" },
  { name: "Gold", hex: "#D4A017" },
  { name: "Navy", hex: "#1E3A8A" },
  { name: "Pink", hex: "#EC4899" },
];

export function uid() {
  return Math.random().toString(36).slice(2, 10);
}

/** Builds all parts from four fills: body (front+back), sleeves, side panels, collar. */
export function kitParts(body: ZoneFill, sleeves: ZoneFill, sides: ZoneFill, collar: ZoneFill): Record<PartId, PartSpec> {
  const p = (f: ZoneFill): PartSpec => ({ ...f, objects: [] });
  return {
    front: p(body),
    back: p(body),
    sideLeft: p(sides),
    sideRight: p(sides),
    sleeveLeft: p(sleeves),
    sleeveRight: p(sleeves),
    collar: p(collar),
  };
}

export function defaultDesign(): DesignSpec {
  return {
    id: uid(),
    teamName: "Chromepet Strikers",
    kitName: "Home kit",
    productId: "cricket-round",
    bodyType: "male",
    parts: kitParts(
      { base: "#0E7C7B", accent: "#111827", pattern: "stripes", scale: 2, angle: 30 },
      { base: "#FF6B2C", accent: "#111827", pattern: "solid", scale: 2, angle: 0 },
      { base: "#111827", accent: "#C6F432", pattern: "solid", scale: 1, angle: 0 },
      { base: "#111827", accent: "#111827", pattern: "solid", scale: 1, angle: 0 },
    ),
    chestText: "STRIKERS",
    frontNumber: true,
    previewName: "ARJUN",
    previewNumber: "7",
    text: { font: "Sora", color: "#FAFAF7", outline: "#111827" },
    roster: [
      { id: uid(), name: "ARJUN", number: "7", size: "L", phone: "", paid: true },
      { id: uid(), name: "KARTHIK", number: "10", size: "M", phone: "", paid: true },
      { id: uid(), name: "PRAVEEN", number: "18", size: "XL", phone: "", paid: false },
    ],
    status: "draft",
    version: 1,
  };
}


export function rosterProblems(roster: RosterEntry[]) {
  const problems: string[] = [];
  const seen = new Map<string, number>();
  roster.forEach((r) => {
    if (!r.size) problems.push(`${r.name || "A player"} has no size`);
    if (r.number) seen.set(r.number, (seen.get(r.number) ?? 0) + 1);
  });
  seen.forEach((count, num) => {
    if (count > 1) problems.push(`Number ${num} is used ${count} times`);
  });
  return problems;
}

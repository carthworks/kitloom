import { kitParts, type DesignSpec, type PartId, type PatternId, type ZoneFill } from "./design";

/**
 * "Describe your kit" — a rule-based first version.
 * Turns a sentence like "teal and orange with bold chest stripes" into design changes.
 * Swap this for an LLM call that returns DesignSpec JSON (validated with DesignSpecSchema) later.
 */

const COLOURS: Record<string, string> = {
  teal: "#0E7C7B",
  black: "#111827",
  ink: "#111827",
  white: "#FAFAF7",
  blue: "#1D4ED8",
  royal: "#1D4ED8",
  navy: "#1E3A8A",
  sky: "#38BDF8",
  red: "#DC2626",
  maroon: "#7F1D1D",
  green: "#15803D",
  yellow: "#FACC15",
  gold: "#D4A017",
  orange: "#FF6B2C",
  saffron: "#FF6B2C",
  purple: "#6D28D9",
  violet: "#6D28D9",
  pink: "#EC4899",
  grey: "#6B7280",
  gray: "#6B7280",
  lime: "#C6F432",
};

const PATTERNS: [RegExp, PatternId][] = [
  [/hoop|horizontal/, "hoops"],
  [/stripe|pinstripe/, "stripes"],
  [/chevron|zig/, "chevron"],
  [/topo|contour|map/, "topo"],
  [/dot|halftone/, "halftone"],
  [/kolam|rangoli|traditional/, "kolam"],
  [/gradient|fade|ombre/, "gradient"],
  [/plain|solid|clean/, "solid"],
];

export function applyDescription(spec: DesignSpec, text: string): { spec: DesignSpec; summary: string } {
  const lower = text.toLowerCase();
  const found = Object.keys(COLOURS)
    .map((k) => ({ k, i: lower.search(new RegExp(`\\b${k}\\b`)) }))
    .filter((x) => x.i >= 0)
    .sort((a, b) => a.i - b.i)
    .map((x) => COLOURS[x.k])
    .filter((c, i, arr) => arr.indexOf(c) === i);

  const pattern = PATTERNS.find(([re]) => re.test(lower))?.[1];
  const next: DesignSpec = structuredClone(spec);
  const changes: string[] = [];

  const set = (ids: PartId[], patch: Partial<ZoneFill>) => ids.forEach((id) => Object.assign(next.parts[id], patch));
  const BODY: PartId[] = ["front", "back"];
  if (found[0]) {
    set(BODY, { base: found[0] });
    changes.push("body colour");
  }
  if (found[1]) {
    set(["sleeveLeft", "sleeveRight"], { base: found[1] });
    set(BODY, { accent: found[1] });
    changes.push("sleeve and accent colour");
  }
  if (found[2]) {
    set(["collar", "sideLeft", "sideRight"], { base: found[2] });
    changes.push("collar and side panels");
  }
  if (pattern) {
    set(BODY, { pattern });
    changes.push(`${pattern} pattern`);
  }
  if (/bold|big|thick/.test(lower)) set(BODY, { scale: 3.5 });
  if (/thin|fine|subtle/.test(lower)) set(BODY, { scale: 1 });
  if (/diagonal|slant/.test(lower)) set(BODY, { angle: 35 });

  return {
    spec: next,
    summary: changes.length ? `Updated ${changes.join(", ")}.` : "Try naming colours and a pattern, like “maroon and gold hoops”.",
  };
}

/** Templates change colours and patterns but keep any artwork already placed on each part. */
function withFills(s: DesignSpec, body: ZoneFill, sleeves: ZoneFill, sides: ZoneFill, collar: ZoneFill): DesignSpec {
  const fresh = kitParts(body, sleeves, sides, collar);
  const parts = { ...fresh };
  (Object.keys(fresh) as PartId[]).forEach((id) => (parts[id] = { ...fresh[id], objects: s.parts[id]?.objects ?? [] }));
  return { ...s, parts };
}

const f = (base: string, accent: string, pattern: PatternId = "solid", scale = 2, angle = 0): ZoneFill => ({ base, accent, pattern, scale, angle });

export type KitTemplate = {
  id: string;
  name: string;
  preview: {
    body: string;
    accent: string;
    sleeves: string;
    collar: string;
    motif: "sash" | "solid" | "hoops" | "stripe" | "split" | "stripes" | "pinstripes" | "chevron" | "kolam";
  };
  apply: (s: DesignSpec) => DesignSpec;
};

export const TEMPLATES: KitTemplate[] = [
  {
    id: "cross",
    name: "Cross",
    preview: { body: "#0E7C7B", accent: "#0F172A", sleeves: "#FF6B2C", collar: "#0F172A", motif: "sash" },
    apply: (s) => withFills(s, f("#0E7C7B", "#111827", "stripes", 2, 35), f("#FF6B2C", "#111827"), f("#111827", "#C6F432"), f("#111827", "#111827")),
  },
  {
    id: "city",
    name: "City",
    preview: { body: "#1D4ED8", accent: "#38BDF8", sleeves: "#1D4ED8", collar: "#FAFAF7", motif: "solid" },
    apply: (s) => withFills(s, f("#1D4ED8", "#38BDF8", "solid", 2, 0), f("#1D4ED8", "#FAFAF7"), f("#1E3A8A", "#38BDF8"), f("#FAFAF7", "#1D4ED8")),
  },
  {
    id: "tackle",
    name: "Tackle",
    preview: { body: "#1E3A8A", accent: "#FAFAF7", sleeves: "#1E3A8A", collar: "#FAFAF7", motif: "hoops" },
    apply: (s) => withFills(s, f("#1E3A8A", "#FAFAF7", "hoops", 2.4, 0), f("#1E3A8A", "#FAFAF7"), f("#FAFAF7", "#1E3A8A"), f("#FAFAF7", "#1E3A8A")),
  },
  {
    id: "pool",
    name: "Pool",
    preview: { body: "#0284C7", accent: "#0F172A", sleeves: "#0284C7", collar: "#0F172A", motif: "stripe" },
    apply: (s) => withFills(s, f("#38BDF8", "#1E3A8A", "stripes", 1.4, 0), f("#1D4ED8", "#38BDF8"), f("#1E3A8A", "#38BDF8"), f("#111827", "#38BDF8")),
  },
  {
    id: "style",
    name: "Style",
    preview: { body: "#FF6B2C", accent: "#1E3A8A", sleeves: "#FF6B2C", collar: "#94A3B8", motif: "split" },
    apply: (s) => withFills(s, f("#FF6B2C", "#1E3A8A", "gradient", 1.8, 165), f("#FF6B2C", "#1E3A8A"), f("#1E3A8A", "#FAFAF7"), f("#6B7280", "#111827")),
  },
  {
    id: "nou-camp",
    name: "Nou Camp",
    preview: { body: "#1D4ED8", accent: "#7F1D1D", sleeves: "#1E3A8A", collar: "#FACC15", motif: "stripes" },
    apply: (s) => withFills(s, f("#1D4ED8", "#7F1D1D", "stripes", 2.6, 0), f("#1E3A8A", "#7F1D1D"), f("#7F1D1D", "#FACC15"), f("#FACC15", "#1E3A8A")),
  },
  {
    id: "steps",
    name: "Steps",
    preview: { body: "#15803D", accent: "#C6F432", sleeves: "#111827", collar: "#C6F432", motif: "pinstripes" },
    apply: (s) => withFills(s, f("#15803D", "#C6F432", "hoops", 1.2, 0), f("#111827", "#C6F432"), f("#111827", "#C6F432"), f("#C6F432", "#111827")),
  },
  {
    id: "gladiator",
    name: "Gladiator",
    preview: { body: "#111827", accent: "#C6F432", sleeves: "#111827", collar: "#C6F432", motif: "chevron" },
    apply: (s) => withFills(s, f("#111827", "#C6F432", "chevron", 2.0, 0), f("#111827", "#6D28D9", "topo", 1.4), f("#6D28D9", "#C6F432"), f("#C6F432", "#111827")),
  },
  {
    id: "fight",
    name: "Fight",
    preview: { body: "#7F1D1D", accent: "#D4A017", sleeves: "#111827", collar: "#D4A017", motif: "kolam" },
    apply: (s) => withFills(s, f("#7F1D1D", "#D4A017", "kolam", 1.6, 0), f("#111827", "#D4A017"), f("#111827", "#D4A017"), f("#D4A017", "#111827")),
  },
];

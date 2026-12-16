import type { DesignSpec, PatternId } from "./design";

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

  if (found[0]) {
    next.zones.body.base = found[0];
    changes.push("body colour");
  }
  if (found[1]) {
    next.zones.sleeves.base = found[1];
    next.zones.body.accent = found[1];
    changes.push("sleeve and accent colour");
  }
  if (found[2]) {
    next.zones.collar.base = found[2];
    next.zones.sidePanels.base = found[2];
    changes.push("collar and side panels");
  }
  if (pattern) {
    next.zones.body.pattern = pattern;
    changes.push(`${pattern} pattern`);
  }
  if (/bold|big|thick/.test(lower)) next.zones.body.scale = 3.5;
  if (/thin|fine|subtle/.test(lower)) next.zones.body.scale = 1;
  if (/diagonal|slant/.test(lower)) next.zones.body.angle = 35;

  return {
    spec: next,
    summary: changes.length ? `Updated ${changes.join(", ")}.` : "Try naming colours and a pattern, like “maroon and gold hoops”.",
  };
}

export const TEMPLATES: { name: string; apply: (s: DesignSpec) => DesignSpec }[] = [
  {
    name: "Strikers",
    apply: (s) => ({
      ...s,
      zones: {
        body: { base: "#0E7C7B", accent: "#111827", pattern: "stripes", scale: 2, angle: 30 },
        sleeves: { base: "#FF6B2C", accent: "#111827", pattern: "solid", scale: 2, angle: 0 },
        collar: { base: "#111827", accent: "#111827", pattern: "solid", scale: 1, angle: 0 },
        sidePanels: { base: "#111827", accent: "#C6F432", pattern: "solid", scale: 1, angle: 0 },
      },
    }),
  },
  {
    name: "Royal hoops",
    apply: (s) => ({
      ...s,
      zones: {
        body: { base: "#1E3A8A", accent: "#FAFAF7", pattern: "hoops", scale: 2.5, angle: 0 },
        sleeves: { base: "#1E3A8A", accent: "#FAFAF7", pattern: "solid", scale: 2, angle: 0 },
        collar: { base: "#FAFAF7", accent: "#FAFAF7", pattern: "solid", scale: 1, angle: 0 },
        sidePanels: { base: "#FAFAF7", accent: "#FAFAF7", pattern: "solid", scale: 1, angle: 0 },
      },
    }),
  },
  {
    name: "Kolam heritage",
    apply: (s) => ({
      ...s,
      zones: {
        body: { base: "#7F1D1D", accent: "#D4A017", pattern: "kolam", scale: 1.6, angle: 0 },
        sleeves: { base: "#D4A017", accent: "#7F1D1D", pattern: "solid", scale: 2, angle: 0 },
        collar: { base: "#D4A017", accent: "#D4A017", pattern: "solid", scale: 1, angle: 0 },
        sidePanels: { base: "#D4A017", accent: "#D4A017", pattern: "solid", scale: 1, angle: 0 },
      },
    }),
  },
  {
    name: "Esports fade",
    apply: (s) => ({
      ...s,
      zones: {
        body: { base: "#111827", accent: "#6D28D9", pattern: "gradient", scale: 2, angle: 0 },
        sleeves: { base: "#111827", accent: "#6D28D9", pattern: "topo", scale: 1.2, angle: 0 },
        collar: { base: "#C6F432", accent: "#C6F432", pattern: "solid", scale: 1, angle: 0 },
        sidePanels: { base: "#C6F432", accent: "#C6F432", pattern: "solid", scale: 1, angle: 0 },
      },
    }),
  },
];

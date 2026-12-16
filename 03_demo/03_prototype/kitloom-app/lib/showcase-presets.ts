import { defaultDesign, kitParts, type DesignSpec, type ZoneFill } from "@/lib/design";

export type ShowcaseKit = {
  id: string;
  label: string;
  sport: "Cricket" | "Kabaddi" | "Football" | "Esports" | "Volleyball" | "Corporate";
  city: string;
  cut: string;
  patternLabel: string;
  fabric: string;
  spec: DesignSpec;
};

type ZonesInput = { body: ZoneFill; sleeves: ZoneFill; collar: ZoneFill; sidePanels: ZoneFill };

/** Presets are written per zone (body, sleeves, collar, side panels) and expanded to every garment part. */
function makePreset(overrides: Partial<Omit<DesignSpec, "parts">> & { zones: ZonesInput }): DesignSpec {
  const base = defaultDesign();
  const { zones, ...rest } = overrides;
  return {
    ...base,
    ...rest,
    parts: kitParts(zones.body, zones.sleeves, zones.sidePanels, zones.collar),
    text: {
      ...base.text,
      ...(overrides.text ?? {}),
    },
  };
}

export const SHOWCASE_KITS: ShowcaseKit[] = [
  {
    id: "chromepet-strikers",
    label: "Chromepet Strikers",
    sport: "Cricket",
    city: "Chennai",
    cut: "Round-neck",
    patternLabel: "Diagonal Stripes",
    fabric: "160 GSM Dot-Knit",
    spec: makePreset({
      id: "preset-cricket-teal",
      teamName: "Chromepet Strikers",
      kitName: "2027 Home Kit",
      productId: "cricket-round",
      chestText: "STRIKERS",
      previewName: "ARJUN",
      previewNumber: "7",
      zones: {
        body: { base: "#0E7C7B", accent: "#0F172A", pattern: "stripes", scale: 2, angle: 30 },
        sleeves: { base: "#FF6B2C", accent: "#0F172A", pattern: "solid", scale: 2, angle: 0 },
        collar: { base: "#0F172A", accent: "#C6F432", pattern: "solid", scale: 1, angle: 0 },
        sidePanels: { base: "#0F172A", accent: "#C6F432", pattern: "solid", scale: 1, angle: 0 },
      },
      text: { font: "Sora", color: "#FAFAF7", outline: "#0F172A" },
    }),
  },
  {
    id: "madurai-bulls",
    label: "Madurai Bulls",
    sport: "Kabaddi",
    city: "Madurai",
    cut: "Sleeveless",
    patternLabel: "Kolam Weave",
    fabric: "180 GSM Interlock",
    spec: makePreset({
      id: "preset-kabaddi-kolam",
      teamName: "Madurai Bulls",
      kitName: "Pro Raid Edition",
      productId: "kabaddi-sleeveless",
      chestText: "BULLS",
      previewName: "VIKRAM",
      previewNumber: "9",
      zones: {
        body: { base: "#7F1D1D", accent: "#D4A017", pattern: "kolam", scale: 1.8, angle: 0 },
        sleeves: { base: "#111827", accent: "#D4A017", pattern: "solid", scale: 1, angle: 0 },
        collar: { base: "#D4A017", accent: "#111827", pattern: "solid", scale: 1, angle: 0 },
        sidePanels: { base: "#111827", accent: "#D4A017", pattern: "solid", scale: 1, angle: 0 },
      },
      text: { font: "Impact", color: "#FACC15", outline: "#111827" },
    }),
  },
  {
    id: "kochi-united",
    label: "Kochi United FC",
    sport: "Football",
    city: "Kochi",
    cut: "V-neck",
    patternLabel: "Chevron Pulse",
    fabric: "150 GSM Micro-Mesh",
    spec: makePreset({
      id: "preset-football-chevron",
      teamName: "Kochi United FC",
      kitName: "Matchday Away",
      productId: "football-v",
      chestText: "KOCHI FC",
      previewName: "RAHUL",
      previewNumber: "10",
      zones: {
        body: { base: "#1E3A8A", accent: "#38BDF8", pattern: "chevron", scale: 2.2, angle: 0 },
        sleeves: { base: "#1D4ED8", accent: "#38BDF8", pattern: "solid", scale: 1, angle: 0 },
        collar: { base: "#FAFAF7", accent: "#1E3A8A", pattern: "solid", scale: 1, angle: 0 },
        sidePanels: { base: "#38BDF8", accent: "#1E3A8A", pattern: "solid", scale: 1, angle: 0 },
      },
      text: { font: "Sora", color: "#FAFAF7", outline: "#1E3A8A" },
    }),
  },
  {
    id: "bengaluru-apex",
    label: "Bengaluru Apex",
    sport: "Esports",
    city: "Bengaluru",
    cut: "Round-neck",
    patternLabel: "Topo Contours",
    fabric: "165 GSM Dry-Fit",
    spec: makePreset({
      id: "preset-esports-topo",
      teamName: "Bengaluru Apex",
      kitName: "LAN Stage Jersey",
      productId: "esports-round",
      chestText: "APEX.GG",
      previewName: "KAIRO",
      previewNumber: "99",
      zones: {
        body: { base: "#111827", accent: "#C6F432", pattern: "topo", scale: 1.6, angle: 15 },
        sleeves: { base: "#111827", accent: "#6D28D9", pattern: "halftone", scale: 2, angle: 0 },
        collar: { base: "#C6F432", accent: "#111827", pattern: "solid", scale: 1, angle: 0 },
        sidePanels: { base: "#6D28D9", accent: "#C6F432", pattern: "solid", scale: 1, angle: 0 },
      },
      text: { font: "Sora", color: "#C6F432", outline: "#111827" },
    }),
  },
  {
    id: "coimbatore-spikers",
    label: "Coimbatore Spikers",
    sport: "Volleyball",
    city: "Coimbatore",
    cut: "Round-neck",
    patternLabel: "Halftone Fade",
    fabric: "155 GSM Jacquard",
    spec: makePreset({
      id: "preset-volley-halftone",
      teamName: "Coimbatore Spikers",
      kitName: "District Cup Kit",
      productId: "volleyball-round",
      chestText: "SPIKERS",
      previewName: "DEEPAK",
      previewNumber: "4",
      zones: {
        body: { base: "#FAFAF7", accent: "#DC2626", pattern: "halftone", scale: 2.2, angle: 0 },
        sleeves: { base: "#DC2626", accent: "#111827", pattern: "solid", scale: 1, angle: 0 },
        collar: { base: "#111827", accent: "#DC2626", pattern: "solid", scale: 1, angle: 0 },
        sidePanels: { base: "#111827", accent: "#DC2626", pattern: "solid", scale: 1, angle: 0 },
      },
      text: { font: "Sora", color: "#111827", outline: "#FAFAF7" },
    }),
  },
  {
    id: "omr-titans",
    label: "OMR Titans",
    sport: "Corporate",
    city: "Chennai",
    cut: "Round-neck",
    patternLabel: "Sunset Gradient",
    fabric: "160 GSM Honeycomb",
    spec: makePreset({
      id: "preset-corporate-gradient",
      teamName: "OMR Titans",
      kitName: "Tech Park League",
      productId: "corporate-round",
      chestText: "TITANS",
      previewName: "ROHAN",
      previewNumber: "18",
      zones: {
        body: { base: "#15803D", accent: "#C6F432", pattern: "gradient", scale: 1.5, angle: 135 },
        sleeves: { base: "#111827", accent: "#15803D", pattern: "solid", scale: 1, angle: 0 },
        collar: { base: "#C6F432", accent: "#111827", pattern: "solid", scale: 1, angle: 0 },
        sidePanels: { base: "#111827", accent: "#C6F432", pattern: "solid", scale: 1, angle: 0 },
      },
      text: { font: "Sora", color: "#FAFAF7", outline: "#111827" },
    }),
  },
];

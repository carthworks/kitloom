"use client";

import * as THREE from "three";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { ZoneFill } from "./design";
import { NDSLoader } from "./nds";
import { fillPart } from "./painter";

/** Headwear: a 6-panel cap. Parts match lib/cap-model.ts (the build-time generator). */
export const CAP_PART_IDS = ["front", "sides", "back", "brim", "under", "button", "strap"] as const;
export type CapPartId = (typeof CAP_PART_IDS)[number];
export type CapClosure = "snapback" | "closed";

export const CAP_PART_LABEL: Record<CapPartId, string> = {
  front: "Front panels",
  sides: "Side panels",
  back: "Back panels",
  brim: "Brim",
  under: "Under brim",
  button: "Top button",
  strap: "Snapback strap",
};

export type CapSpec = {
  id: string;
  name: string;
  closure: CapClosure;
  parts: Record<CapPartId, ZoneFill>;
  /** Front logo (data URL), its width as a share of the front panels, and height (0 rim .. 1 top). */
  logo?: string;
  logoScale: number;
  logoY: number;
  frontText: string;
  frontTextColor: string;
  backText: string;
  backTextColor: string;
  /** Thread colour for stitching and eyelets. */
  stitch: string;
};

const fill = (base: string, accent = "#111827"): ZoneFill => ({ base, accent, pattern: "solid", scale: 1.5, angle: 0 });

export function defaultCap(): CapSpec {
  return {
    id: Math.random().toString(36).slice(2, 10),
    name: "Strikers cap",
    closure: "snapback",
    parts: {
      front: fill("#0E7C7B"),
      sides: fill("#111827"),
      back: fill("#111827"),
      brim: fill("#FF6B2C"),
      under: fill("#111827"),
      button: fill("#FF6B2C"),
      strap: fill("#111827"),
    },
    logoScale: 0.42,
    logoY: 0.45,
    frontText: "STRIKERS",
    frontTextColor: "#FAFAF7",
    backText: "CHROMEPET",
    backTextColor: "#FAFAF7",
    stitch: "#FAFAF7",
  };
}

type CapStore = {
  cap: CapSpec;
  update: (patch: Partial<CapSpec>) => void;
  updatePart: (part: CapPartId, patch: Partial<ZoneFill>) => void;
  reset: () => void;
};

export const useCapStore = create<CapStore>()(
  persist(
    (set, get) => ({
      cap: defaultCap(),
      update: (patch) => set({ cap: { ...get().cap, ...patch } }),
      updatePart: (part, patch) => set({ cap: { ...get().cap, parts: { ...get().cap.parts, [part]: { ...get().cap.parts[part], ...patch } } } }),
      reset: () => set({ cap: defaultCap() }),
    }),
    { name: "kitloom-cap", version: 1, storage: createJSONStorage(() => localStorage) },
  ),
);

/* ---------------- model ---------------- */

const loader = new NDSLoader().setPath("/models/").setKey(process.env.NEXT_PUBLIC_KITLOOM_MODEL_KEY ?? "kitloom-dev-key");
const cache = new Map<CapClosure, Promise<Partial<Record<CapPartId, THREE.BufferGeometry>>>>();

/** Loads (once) the cap model. Geometries are shared: don't dispose them. */
export function loadCap(closure: CapClosure) {
  let p = cache.get(closure);
  if (!p) {
    p = loader.loadAsync(`cap-${closure}.nds`).then(({ parts }) => parts as Partial<Record<CapPartId, THREE.BufferGeometry>>);
    p.catch(() => cache.delete(closure));
    cache.set(closure, p);
  }
  return p;
}

/* ---------------- artwork ---------------- */

export const CAP_PART_SIZE: Record<CapPartId, { w: number; h: number }> = {
  front: { w: 1024, h: 640 },
  sides: { w: 512, h: 512 },
  back: { w: 1024, h: 640 },
  brim: { w: 1024, h: 512 },
  under: { w: 1024, h: 512 },
  button: { w: 128, h: 128 },
  strap: { w: 256, h: 64 },
};

const images = new Map<string, HTMLImageElement>();
function logoImage(url: string) {
  let im = images.get(url);
  if (!im) {
    im = new Image();
    im.onload = () => window.dispatchEvent(new Event("kitloom:assets"));
    im.src = url;
    images.set(url, im);
  }
  return im.complete && im.naturalWidth ? im : null;
}

/** Text with a raised, embroidered look. */
function embroidered(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, maxW: number) {
  if (!text) return;
  ctx.save();
  ctx.font = `800 ${size}px Sora, Inter, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = size * 0.08;
  ctx.shadowOffsetY = size * 0.05;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y, maxW);
  ctx.shadowColor = "transparent";
  // thread texture: fine diagonal satin lines
  ctx.globalCompositeOperation = "source-atop";
  ctx.strokeStyle = "rgba(0,0,0,0.12)";
  ctx.lineWidth = Math.max(1, size * 0.02);
  for (let i = -size * 6; i < size * 6; i += size * 0.07) {
    ctx.beginPath();
    ctx.moveTo(x + i - size, y - size);
    ctx.lineTo(x + i + size, y + size);
    ctx.stroke();
  }
  ctx.restore();
}

function stitchLine(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color: string, unit: number) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 2.4 * unit;
  ctx.setLineDash([9 * unit, 6 * unit]);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.restore();
}

function eyelet(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = r * 0.45;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.1, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** Paints one cap part. Canvas y = 0 is the top (v = 1): crown top, or the outer edge of the brim. */
export function composeCapPart(canvas: HTMLCanvasElement, cap: CapSpec, part: CapPartId) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.width, h = canvas.height;
  const unit = Math.max(w, h) / 1024;
  ctx.clearRect(0, 0, w, h);
  fillPart(ctx, cap.parts[part], w, h);
  const yOf = (v: number) => (1 - v) * h;

  if (part === "front" || part === "sides" || part === "back") {
    // panel seams with top-stitching (front and back have a centre seam)
    const seams = part === "sides" ? [0, 1] : [0, 0.5, 1];
    for (const u of seams) {
      for (const off of u === 0 ? [10] : u === 1 ? [-10] : [-9, 9]) stitchLine(ctx, u * w + off * unit, yOf(0.02), u * w + off * unit, yOf(0.97), cap.stitch, unit);
    }
    // eyelets near the top of each panel
    const eu = part === "sides" ? [0.5] : [0.25, 0.75];
    for (const u of eu) eyelet(ctx, u * w, yOf(0.74), 9 * unit, cap.stitch);
  }

  if (part === "front") {
    const logo = cap.logo ? logoImage(cap.logo) : null;
    if (logo) {
      const lw = w * cap.logoScale * 0.5; // the visible front is about half the canvas width
      const lh = (lw * logo.naturalHeight) / logo.naturalWidth;
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.4)";
      ctx.shadowBlur = 6 * unit;
      ctx.shadowOffsetY = 3 * unit;
      ctx.drawImage(logo, w / 2 - lw / 2, yOf(cap.logoY) - lh / 2, lw, lh);
      ctx.restore();
      embroidered(ctx, cap.frontText, w / 2, yOf(Math.max(0.1, cap.logoY - 0.26)), h * 0.075, cap.frontTextColor, w * 0.5);
    } else {
      // text only: sized by the logo size slider, kept on the front two panels
      embroidered(ctx, cap.frontText, w / 2, yOf(cap.logoY), h * 0.1 * Math.min(1.5, cap.logoScale * 2.4), cap.frontTextColor, w * 0.4);
    }
  }

  if (part === "back") embroidered(ctx, cap.backText, w / 2, yOf(0.46), h * 0.085, cap.backTextColor, w * 0.42);

  if (part === "brim") {
    // rows of stitching following the outer edge
    for (let k = 1; k <= 6; k++) stitchLine(ctx, 0, yOf(1 - 0.055 * k), w, yOf(1 - 0.055 * k), cap.stitch, unit);
  }
}

"use client";

import { useEffect, useSyncExternalStore } from "react";
import { PART_IDS, type DesignSpec, type PartId } from "./design";
import { PART_SIZE } from "./painter";

/**
 * Artwork overlays: one transparent canvas per part holding the Fabric.js objects
 * (images, logos, text) placed on that part. The 3D textures read from here.
 */

const overlays = new Map<PartId, HTMLCanvasElement | null>();
const lastJson = new Map<PartId, string>();
const listeners = new Set<() => void>();
let version = 0;

function emit() {
  version++;
  listeners.forEach((l) => l());
}

export function getOverlay(part: PartId) {
  return overlays.get(part) ?? null;
}

export function setOverlay(part: PartId, canvas: HTMLCanvasElement | null, json?: string) {
  overlays.set(part, canvas);
  if (json !== undefined) lastJson.set(part, json);
  emit();
}

/** Re-render React when any overlay changes. */
export function useOverlayVersion() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => version,
    () => 0,
  );
}

/** Renders a part's Fabric objects to a transparent canvas at PART_SIZE × multiplier. */
export async function renderOverlay(part: PartId, objects: unknown[], multiplier = 1) {
  if (!objects.length) return null;
  const { StaticCanvas } = await import("fabric");
  const { w, h } = PART_SIZE[part];
  const el = document.createElement("canvas");
  const sc = new StaticCanvas(el, { width: w, height: h, enableRetinaScaling: false, renderOnAddRemove: false });
  await sc.loadFromJSON({ objects });
  sc.renderAll();
  const out = sc.toCanvasElement(multiplier);
  sc.dispose();
  return out;
}

/** Keeps the overlays of every part (except the one open in the editor) in step with the spec. */
export function useOverlaySync(spec: DesignSpec, activePart: PartId | null) {
  useEffect(() => {
    let cancelled = false;
    PART_IDS.forEach(async (part) => {
      if (part === activePart) return;
      const objects = spec.parts[part]?.objects ?? [];
      const json = JSON.stringify(objects);
      if (lastJson.get(part) === json) return;
      const canvas = await renderOverlay(part, objects);
      if (!cancelled) setOverlay(part, canvas, json);
    });
    return () => {
      cancelled = true;
    };
  }, [spec, activePart]);
}

/** Composes a part at any resolution, rendering its overlay fresh (used for previews and print). */
export async function renderPart(
  spec: DesignSpec,
  part: PartId,
  player: { name: string; number: string },
  multiplier = 1,
) {
  const { composePart, preloadTiles } = await import("./painter");
  await preloadTiles(spec);
  const { w, h } = PART_SIZE[part];
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * multiplier);
  canvas.height = Math.round(h * multiplier);
  const overlay = await renderOverlay(part, spec.parts[part].objects, multiplier);
  composePart(canvas, spec, part, overlay, player);
  return canvas;
}

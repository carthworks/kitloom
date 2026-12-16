"use client";

import { useEffect, useRef } from "react";
import type { DesignSpec, PartId } from "@/lib/design";
import { renderPart } from "@/lib/overlays";
import { PART_SIZE, type PlayerText } from "@/lib/painter";

/** Flat render of one part (the cut piece), from the same code the 3D view and print files use. */
export function PanelPreview({
  spec,
  part,
  player,
  width = 240,
  label,
}: {
  spec: DesignSpec;
  part: PartId;
  player: PlayerText;
  width?: number;
  label: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { w, h } = PART_SIZE[part];
  const height = Math.round((width * h) / w);

  useEffect(() => {
    let cancelled = false;
    const paint = async () => {
      const src = await renderPart(spec, part, player, 0.5);
      const c = ref.current;
      if (cancelled || !c) return;
      c.width = src.width;
      c.height = src.height;
      c.getContext("2d")!.drawImage(src, 0, 0);
    };
    paint();
    document.fonts?.ready.then(paint);
    return () => {
      cancelled = true;
    };
  }, [spec, part, player]);

  return <canvas ref={ref} role="img" aria-label={label} className="rounded-md" style={{ width, height }} />;
}

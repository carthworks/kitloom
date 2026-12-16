"use client";

import { useEffect, useRef } from "react";
import type { DesignSpec } from "@/lib/design";
import { BOX } from "@/lib/jersey-shape";
import { drawPanel, type PlayerText, type Side } from "@/lib/painter";

/** Flat 2D render of one panel, from the same painter the 3D view and print files use. */
export function PanelPreview({
  spec,
  side,
  player,
  width = 240,
  label,
}: {
  spec: DesignSpec;
  side: Side;
  player: PlayerText;
  width?: number;
  label: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const height = Math.round((width * BOX.h) / BOX.w);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = width * dpr;
    c.height = height * dpr;
    const ctx = c.getContext("2d")!;
    const paint = () => {
      ctx.clearRect(0, 0, c.width, c.height);
      drawPanel(ctx, spec, side, 0, 0, c.width, c.height, player, paint);
    };
    paint();
    document.fonts?.ready.then(paint);
  }, [spec, side, player, width, height]);

  return <canvas ref={ref} role="img" aria-label={label} style={{ width, height }} />;
}

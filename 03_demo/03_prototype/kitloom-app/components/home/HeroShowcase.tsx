"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { View } from "@/components/designer/JerseyViewer";
import { SHOWCASE_KITS } from "@/lib/showcase-presets";
import { useKitStore } from "@/lib/store";

const JerseyViewer = dynamic(() => import("@/components/designer/JerseyViewer"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3 text-slate-500">
      <div className="h-9 w-9 animate-spin rounded-full border-2 border-teal/30 border-t-teal" />
      <span className="font-mono text-xs tracking-wider uppercase">Loading 3D studio…</span>
    </div>
  ),
});

const HERO_PRESETS = SHOWCASE_KITS.slice(0, 3);

export function HeroShowcase() {
  const router = useRouter();
  const update = useKitStore((s) => s.update);
  const [presetIdx, setPresetIdx] = useState(0);
  const [view, setView] = useState<View>("front");
  const [bodyType, setBodyType] = useState<"male" | "female">("male");
  const [venue, setVenue] = useState(true);

  const active = HERO_PRESETS[presetIdx];
  const previewSpec = useMemo(() => ({ ...active.spec, bodyType }), [active.spec, bodyType]);
  const player = useMemo(
    () => ({ name: active.spec.previewName, number: active.spec.previewNumber }),
    [active.spec.previewName, active.spec.previewNumber],
  );

  const openInDesigner = () => {
    update({
      teamName: active.spec.teamName,
      kitName: active.spec.kitName,
      productId: active.spec.productId,
      parts: active.spec.parts,
      bodyType,
      collar: active.spec.collar,
      sleeve: active.spec.sleeve,
      chestText: active.spec.chestText,
      previewName: active.spec.previewName,
      previewNumber: active.spec.previewNumber,
      text: active.spec.text,
    });
    router.push("/design");
  };

  return (
    <div className="relative flex flex-col overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_24px_60px_-20px_rgba(15,23,42,0.16)]">
      {/* Top Studio Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/80 bg-white/90 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal opacity-60" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-teal" />
          </span>
          <span className="font-mono text-[11px] font-semibold tracking-wider text-slate-600 uppercase">
            Live 3D · Drag to spin
          </span>
        </div>
        <div className="flex items-center gap-1 rounded-full bg-slate-100 p-0.5" role="group" aria-label="Camera angle">
          {(["front", "side", "back"] as View[]).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize transition-all ${
                view === v ? "bg-white text-ink shadow-xs" : "text-slate-500 hover:text-ink"
              }`}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive 3D Viewport */}
      <div className="relative h-[370px] w-full bg-[#ECEFF2] sm:h-[420px]">
        <JerseyViewer spec={previewSpec} player={player} view={view} background="#ECEFF2" autoRotate venue={venue} />

        {/* Quick viewer toggles: Men/Women fit & Venue/Studio lighting */}
        <div className="absolute left-3 right-3 top-3 z-10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-0.5 rounded-full border border-white/60 bg-white/85 p-0.5 shadow-xs backdrop-blur-sm" role="group" aria-label="Fit">
            {(["male", "female"] as const).map((fit) => (
              <button
                key={fit}
                type="button"
                aria-pressed={bodyType === fit}
                onClick={() => setBodyType(fit)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all ${
                  bodyType === fit ? "bg-ink text-white shadow-xs" : "text-slate-600 hover:text-ink"
                }`}
              >
                {fit === "male" ? "Men" : "Women"}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-0.5 rounded-full border border-white/60 bg-white/85 p-0.5 shadow-xs backdrop-blur-sm" role="group" aria-label="Backdrop lighting">
            {(
              [
                { id: "venue", label: "Venue", value: true },
                { id: "studio", label: "Studio", value: false },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                aria-pressed={venue === mode.value}
                onClick={() => setVenue(mode.value)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all ${
                  venue === mode.value ? "bg-teal text-white shadow-xs" : "text-slate-600 hover:text-ink"
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>

        {/* Subtle bottom-left technical spec badge */}
        <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-white/90 px-2.5 py-1 font-mono text-[11px] font-medium text-slate-700 shadow-xs backdrop-blur-sm">
            {active.sport} · {active.cut}
          </span>
          <span className="rounded-full bg-ink/85 px-2.5 py-1 font-mono text-[11px] font-medium text-lime backdrop-blur-sm">
            {venue ? "Stadium lighting" : "Studio reflections"}
          </span>
        </div>
      </div>

      {/* Bottom Preset Switcher + Quick Customize */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line/80 bg-white px-4 py-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {HERO_PRESETS.map((kit, idx) => {
            const isSelected = idx === presetIdx;
            return (
              <button
                key={kit.id}
                type="button"
                onClick={() => setPresetIdx(idx)}
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all ${
                  isSelected
                    ? "border-ink bg-ink text-white shadow-xs"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white"
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full ring-1 ring-black/15"
                  style={{ backgroundColor: kit.spec.parts.front.base }}
                />
                {kit.sport}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={openInDesigner}
          className="inline-flex items-center gap-1 text-xs font-bold text-teal-dark transition-colors hover:text-thread"
        >
          Edit this kit
          <span aria-hidden="true">→</span>
        </button>
      </div>
    </div>
  );
}

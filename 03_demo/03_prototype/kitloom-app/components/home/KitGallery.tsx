"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PanelPreview } from "@/components/PanelPreview";
import { SHOWCASE_KITS, type ShowcaseKit } from "@/lib/showcase-presets";
import { useKitStore } from "@/lib/store";

const FILTERS = ["All", "Cricket", "Kabaddi", "Football", "Esports", "Volleyball", "Corporate"] as const;
type Filter = (typeof FILTERS)[number];

function KitCard({ kit, onCustomize }: { kit: ShowcaseKit; onCustomize: (kit: ShowcaseKit) => void }) {
  const [side, setSide] = useState<"front" | "back">("front");
  const player = { name: kit.spec.previewName, number: kit.spec.previewNumber };
  const swatches = [
    kit.spec.parts.front.base,
    kit.spec.parts.front.accent,
    kit.spec.parts.sleeveLeft.base,
    kit.spec.parts.collar.base,
  ];

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white transition-all duration-200 hover:-translate-y-1 hover:border-slate-300 hover:shadow-[0_20px_40px_-20px_rgba(15,23,42,0.16)]">
      {/* Preview stage */}
      <div className="relative flex items-center justify-center bg-gradient-to-b from-slate-100/90 to-slate-200/50 px-6 pb-6 pt-10">
        <span className="absolute left-3.5 top-3.5 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-xs backdrop-blur-xs">
          {kit.sport}
        </span>

        <button
          type="button"
          onClick={() => setSide((s) => (s === "front" ? "back" : "front"))}
          className="absolute right-3.5 top-3.5 rounded-full border border-slate-200 bg-white/90 px-2.5 py-1 font-mono text-[11px] font-medium text-slate-600 transition-colors hover:border-ink hover:text-ink"
          aria-label={`Show ${side === "front" ? "back" : "front"} of ${kit.label}`}
        >
          {side === "front" ? "Flip → Back" : "Flip → Front"}
        </button>

        <div className="transition-transform duration-300 group-hover:scale-[1.03]">
          <PanelPreview
            spec={kit.spec}
            part={side}
            player={player}
            width={190}
            label={`${kit.label} ${side} jersey preview`}
          />
        </div>
      </div>

      {/* Metadata & CTA */}
      <div className="flex flex-1 flex-col justify-between gap-4 p-5">
        <div>
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="m-0 text-lg font-bold tracking-tight text-ink">{kit.label}</h3>
              <p className="mt-0.5 text-xs font-medium text-slate-500">
                {kit.city} · {kit.cut} · {kit.patternLabel}
              </p>
            </div>
            <div className="flex items-center -space-x-1 pt-0.5" aria-label="Kit colors">
              {swatches.map((hex, i) => (
                <span
                  key={`${kit.id}-swatch-${i}`}
                  className="h-4 w-4 rounded-full border border-white shadow-xs ring-1 ring-black/10"
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>
          <p className="mt-2.5 inline-block rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600">
            {kit.fabric}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onCustomize(kit)}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-all hover:bg-teal-dark active:scale-[0.99]"
        >
          Customize in 3D
          <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">
            →
          </span>
        </button>
      </div>
    </article>
  );
}

export function KitGallery() {
  const router = useRouter();
  const update = useKitStore((s) => s.update);
  const [filter, setFilter] = useState<Filter>("All");

  const visibleKits = filter === "All" ? SHOWCASE_KITS : SHOWCASE_KITS.filter((k) => k.sport === filter);

  const handleCustomize = (kit: ShowcaseKit) => {
    update({
      teamName: kit.spec.teamName,
      kitName: kit.spec.kitName,
      productId: kit.spec.productId,
      parts: kit.spec.parts,
      bodyType: kit.spec.bodyType,
      collar: kit.spec.collar,
      sleeve: kit.spec.sleeve,
      chestText: kit.spec.chestText,
      previewName: kit.spec.previewName,
      previewNumber: kit.spec.previewNumber,
      text: kit.spec.text,
    });
    router.push("/design");
  };

  return (
    <section id="gallery" className="mx-auto max-w-[1280px] px-6 py-20 sm:px-8">
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div className="max-w-2xl">
          <span className="font-mono text-xs font-semibold tracking-widest text-teal uppercase">
            Kit Gallery
          </span>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Start from a proven template. Make it yours in seconds.
          </h2>
          <p className="mt-3 text-base leading-relaxed text-slate-600">
            Every design below is rendered live by our sublimation engine—flip front to back, or open any kit in the 3D
            studio to swap colours, patterns, logos, and player numbers.
          </p>
        </div>

        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter kits by sport">
          {FILTERS.map((sport) => {
            const active = filter === sport;
            return (
              <button
                key={sport}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(sport)}
                className={`rounded-full px-4 py-2 text-xs font-semibold transition-all ${
                  active
                    ? "bg-ink text-white shadow-xs"
                    : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-ink"
                }`}
              >
                {sport}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {visibleKits.map((kit) => (
          <KitCard key={kit.id} kit={kit} onCustomize={handleCustomize} />
        ))}
      </div>
    </section>
  );
}

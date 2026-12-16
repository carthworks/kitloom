"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { KitLoomLogo } from "@/components/Brand";
import { TOOLS, ToolPanel, type ToolId } from "@/components/designer/ToolPanels";
import type { View } from "@/components/designer/JerseyViewer";
import { PART_LABEL, PRODUCTS, type PartId } from "@/lib/design";
import { deliveryRange, factoryPrice, useFactory } from "@/lib/factory";
import { useOverlaySync } from "@/lib/overlays";
import { useKitStore } from "@/lib/store";
import { useHydrated } from "@/lib/useHydrated";

const JerseyViewer = dynamic(() => import("@/components/designer/JerseyViewer"), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center text-sm text-gray-600">Loading 3D preview…</div>,
});

export default function DesignPage() {
  const hydrated = useHydrated();
  const { design, undo, redo, history, update, savedAt, markSaved } = useKitStore();
  const factory = useFactory((s) => s.settings);
  const [tool, setTool] = useState<ToolId>("colour");
  const [view, setView] = useState<View>("front");
  const [part, setPart] = useState<PartId>("front");

  const player = useMemo(
    () => ({ name: design.previewName, number: design.previewNumber }),
    [design.previewName, design.previewNumber],
  );

  // keep artwork of parts not open in the editor rendered for the 3D view
  useOverlaySync(design, tool === "artwork" ? part : null);

  // Autosave note: the store persists on every change; this marks the time.
  useEffect(() => {
    const t = setTimeout(markSaved, 600);
    return () => clearTimeout(t);
  }, [design, markSaved]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea")) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  if (!hydrated) return null;

  const product = PRODUCTS.find((p) => p.id === design.productId) ?? PRODUCTS[0];
  const qty = Math.max(design.roster.length, 1);
  const price = factoryPrice(factory, qty);

  return (
    <div className="flex min-h-screen flex-col bg-chalk">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-white px-5 py-3">
        <div className="flex items-center gap-3.5">
          <Link href="/" aria-label={`${factory.name} home`} className="flex items-center gap-2.5">
            {factory.logoDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={factory.logoDataUrl} alt={factory.name} className="h-8 w-auto" />
            ) : (
              <KitLoomLogo />
            )}
            {factory.logoDataUrl && <span className="font-display text-[17px] font-bold">{factory.name}</span>}
          </Link>
          <span className="h-6 w-px bg-line" />
          <div className="flex flex-col">
            <input
              aria-label="Design name"
              value={`${design.teamName}`}
              onChange={(e) => update({ teamName: e.target.value })}
              className="w-56 rounded px-1 text-[15px] font-semibold hover:bg-gray-50"
            />
            <span className="px-1 text-xs text-gray-600">
              <select
                aria-label="Jersey cut"
                value={design.productId}
                onChange={(e) => update({ productId: e.target.value })}
                className="bg-transparent"
              >
                {PRODUCTS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.sport} · {p.cut}
                  </option>
                ))}
              </select>{" "}
              · <span className={savedAt ? "kl-stitch" : ""} key={savedAt ?? 0}>Saved</span>
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" aria-label="Undo" onClick={undo} disabled={!history.past.length} className="flex h-11 w-11 items-center justify-center rounded-lg border border-line bg-white disabled:opacity-40">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#111827" strokeWidth="2" aria-hidden="true"><path d="M9 14 4 9l5-5" /><path d="M4 9h11a5 5 0 0 1 0 10h-3" /></svg>
          </button>
          <button type="button" aria-label="Redo" onClick={redo} disabled={!history.future.length} className="flex h-11 w-11 items-center justify-center rounded-lg border border-line bg-white disabled:opacity-40">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#111827" strokeWidth="2" aria-hidden="true"><path d="m15 14 5-5-5-5" /><path d="M20 9H9a5 5 0 0 0 0 10h3" /></svg>
          </button>
          <button type="button" onClick={() => setView(view === "back" ? "front" : "back")} className="h-11 rounded-lg border border-line bg-white px-4 text-sm font-medium">
            Preview names &amp; numbers
          </button>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(`Check our new ${product.sport} kit and add your name, number and size: ${typeof window !== "undefined" ? window.location.origin : ""}/roster`)}`}
            target="_blank"
            rel="noreferrer"
            className="flex h-11 items-center gap-2 rounded-lg border border-line bg-white px-4 text-sm font-medium"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#111827" strokeWidth="2" aria-hidden="true"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></svg>
            Share on WhatsApp
          </a>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-wrap">
        <nav aria-label="Design tools" className="flex w-[88px] flex-col border-r border-line bg-white py-2 max-md:w-full max-md:flex-row max-md:overflow-x-auto">
          {TOOLS.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={tool === t.id}
              onClick={() => setTool(t.id)}
              className={`flex h-[72px] shrink-0 flex-col items-center justify-center gap-1 text-xs font-medium max-md:w-[72px] ${
                tool === t.id ? "bg-teal-soft text-teal-dark shadow-[inset_3px_0_0_#0E7C7B]" : "text-gray-700 hover:bg-gray-50"
              }`}
            >
              <span className="font-display text-lg font-bold">{t.glyph}</span>
              {t.label}
            </button>
          ))}
        </nav>

        <aside className="w-[340px] min-w-[280px] overflow-y-auto border-r border-line bg-white p-5 max-md:w-full max-md:border-r-0">
          <ToolPanel tool={tool} part={part} setPart={setPart} player={player} />
        </aside>

        <main className="flex min-w-0 flex-[999_1_520px] flex-col bg-stage">
          <div className="relative min-h-[560px] flex-1">
            <JerseyViewer
              spec={design}
              player={player}
              view={view}
              selected={part}
              onSelect={(p) => {
                if (!p) return;
                setPart(p);
                if (tool === "design" || tool === "names" || tool === "text") setTool("colour");
              }}
            />
            <div className="absolute left-5 top-5 flex flex-col gap-2">
              <div role="group" aria-label="Body type" className="flex rounded-lg border border-gray-300 bg-white p-1">
                {(["male", "female"] as const).map((b) => (
                  <button
                    key={b}
                    type="button"
                    aria-pressed={design.bodyType === b}
                    onClick={() => update({ bodyType: b })}
                    className={`h-9 rounded-md px-3.5 text-[13px] font-medium capitalize ${design.bodyType === b ? "bg-ink text-white" : "text-ink hover:bg-gray-50"}`}
                  >
                    {b === "male" ? "Men's fit" : "Women's fit"}
                  </button>
                ))}
              </div>
              <span className="rounded-lg bg-white/90 px-3 py-2 text-[13px] font-medium shadow-sm">
                Selected: <strong>{PART_LABEL[part]}</strong>
              </span>
            </div>
            <div className="absolute right-5 top-5 flex flex-col gap-2">
              {(["front", "back", "side"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={view === v}
                  onClick={() => setView(v)}
                  className={`h-11 rounded-lg px-3.5 text-[13px] capitalize ${view === v ? "bg-ink font-semibold text-white" : "border border-gray-300 bg-white font-medium"}`}
                >
                  {v}
                </button>
              ))}
            </div>
            <p className="pointer-events-none absolute bottom-4 left-0 right-0 m-0 text-center text-[13px] text-gray-600">
              Click a part to select it · drag to rotate · scroll to zoom · Ctrl+Z to undo
            </p>
          </div>

          <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-line bg-white px-6 py-4">
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-sm text-gray-600">Price per piece for {qty} pcs:</span>
                <span className="font-display text-[22px] font-extrabold">{price ? `₹${price}` : "₹[set price]"}</span>
              </div>
              <span className="text-[13px] text-gray-600">
                {factory.name}, {factory.city} · estimated delivery {deliveryRange(factory)}
                {factory.poweredBy && <> · Powered by KitLoom</>}
              </span>
            </div>
            <Link href="/roster" className="rounded-full bg-thread px-8 py-3.5 text-base font-semibold text-ink hover:brightness-95">
              Continue to team roster
            </Link>
          </footer>
        </main>
      </div>
    </div>
  );
}

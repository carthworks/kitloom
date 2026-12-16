"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { KitLoomLogo } from "@/components/Brand";
import { ExportSvg, SaveOpen } from "@/components/designer/DesignActions";
import { PRIMARY_TOOLS, SECONDARY_TOOLS, ToolPanel, type ToolId } from "@/components/designer/ToolPanels";
import type { View } from "@/components/designer/JerseyViewer";
import { COLLAR_TYPES, PART_LABEL, PRODUCTS, collarOf, partsFor, type PartId } from "@/lib/design";
import { deliveryRange, factoryPrice, useFactory } from "@/lib/factory";
import { useOverlaySync } from "@/lib/overlays";
import { fetchDesign } from "@/lib/designs-api";
import { usePrefs } from "@/lib/prefs";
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
  const [tool, setTool] = useState<ToolId>("design");
  const [view, setView] = useState<View>("front");
  const [part, setPart] = useState<PartId>("front");
  const { prefs, setPrefs } = usePrefs();
  const venue = prefs.venueBackground;
  // Viewer mode: only the 3D jersey, no configurator. Also opened by /design?mode=viewer (&embed=1 hides the exit).
  const [viewer, setViewer] = useState(false);
  const [embed, setEmbed] = useState(false);
  const [linkMsg, setLinkMsg] = useState("");
  const setVenue = (v: boolean) => setPrefs({ venueBackground: v });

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

  // links: ?design=<id> opens a saved design from the server; ?mode=viewer starts in viewer mode
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get("mode") === "viewer") setViewer(true);
    if (q.get("embed") === "1") setEmbed(true);
    const id = q.get("design");
    if (id)
      fetchDesign(id).then(
        ({ design: d }) => update(d),
        (e) => setLinkMsg(`Could not open the linked design: ${e instanceof Error ? e.message : "error"}`),
      );
  }, [update]);

  useEffect(() => {
    if (!viewer || embed) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setViewer(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [viewer, embed]);

  // a sleeveless cut has no sleeves to select
  useEffect(() => {
    if (!partsFor(design.productId).includes(part)) setPart("front");
  }, [design.productId, part]);

  if (!hydrated) return null;

  const product = PRODUCTS.find((p) => p.id === design.productId) ?? PRODUCTS[0];

  if (viewer)
    return (
      <div className="relative h-dvh w-full overflow-hidden bg-stage">
        <JerseyViewer spec={design} player={player} view={view} venue={venue} />
        <div className="absolute left-3 top-3 z-10 flex max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-2">
          <span className="truncate rounded-lg bg-white/90 px-3 py-2 text-sm font-semibold shadow-sm">
            {design.teamName} <span className="font-normal text-gray-600">· {design.kitName}</span>
          </span>
          {!embed && (
            <button type="button" onClick={() => setViewer(false)} className="h-10 rounded-lg bg-ink px-4 text-sm font-semibold text-white shadow-sm">
              Exit viewer
            </button>
          )}
        </div>
        <div role="group" aria-label="View" className="absolute bottom-3 right-3 z-10 flex rounded-lg border border-gray-300 bg-white/95 p-0.5 shadow-sm">
          {(["front", "back", "side"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={`h-9 rounded-md px-3.5 text-[13px] capitalize ${view === v ? "bg-ink font-semibold text-white" : "font-medium text-ink hover:bg-gray-50"}`}
            >
              {v}
            </button>
          ))}
        </div>
      </div>
    );
  const qty = Math.max(design.roster.length, 1);
  const price = factoryPrice(factory, qty);

  return (
    // Desktop: the page is exactly one screen tall; the sidebar and the stage scroll or scale inside it.
    // Phones: the 3D stage comes first at a fixed share of the screen, the tools follow and the page scrolls.
    <div className="flex min-h-dvh flex-col bg-chalk md:h-dvh md:overflow-hidden">
      <header className="relative z-20 flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-line bg-white px-3 py-2.5 sm:px-5">
        <div className="flex min-w-[min(100%,15rem)] flex-1 items-center gap-3">
          <Link href="/" aria-label={`${factory.name} home`} className="flex shrink-0 items-center gap-2.5">
            {factory.logoDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={factory.logoDataUrl} alt={factory.name} className="h-8 w-auto" />
            ) : (
              <KitLoomLogo />
            )}
            {factory.logoDataUrl && <span className="font-display text-[17px] font-bold">{factory.name}</span>}
          </Link>
          <span className="h-6 w-px shrink-0 bg-line max-sm:hidden" />
          <div className="flex min-w-0 flex-col">
            <input
              aria-label="Design name"
              value={`${design.teamName}`}
              onChange={(e) => update({ teamName: e.target.value })}
              className="w-full min-w-0 max-w-56 truncate rounded px-1 text-[15px] font-semibold hover:bg-gray-50"
            />
            <span className="truncate px-1 text-xs text-gray-600">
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
        <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:gap-2">
          <Link href="/how-to" className="flex h-10 items-center rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 max-sm:hidden">
            How to
          </Link>
          <Link href="/settings" aria-label="Settings" title="Settings" className="flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-white hover:bg-slate-50">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#111827" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>
          </Link>
          <span className="h-6 w-px bg-line max-sm:hidden" />
          <button type="button" aria-label="Undo" onClick={undo} disabled={!history.past.length} className="flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-white disabled:opacity-40">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#111827" strokeWidth="2" aria-hidden="true"><path d="M9 14 4 9l5-5" /><path d="M4 9h11a5 5 0 0 1 0 10h-3" /></svg>
          </button>
          <button type="button" aria-label="Redo" onClick={redo} disabled={!history.future.length} className="flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-white disabled:opacity-40">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#111827" strokeWidth="2" aria-hidden="true"><path d="m15 14 5-5-5-5" /><path d="M20 9H9a5 5 0 0 0 0 10h3" /></svg>
          </button>
          <SaveOpen design={design} onLoad={(d) => update(d)} />
          <button
            type="button"
            onClick={() => setViewer(true)}
            title="Viewer mode: show only the 3D jersey (Esc to exit)"
            className="flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm font-medium hover:bg-slate-50 sm:px-4"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#111827" strokeWidth="2" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>
            <span className="max-xl:hidden">Viewer mode</span>
            <span className="sr-only xl:hidden">Viewer mode</span>
          </button>
          <button type="button" onClick={() => setView(view === "back" ? "front" : "back")} className="h-10 rounded-lg border border-line bg-white px-3 text-sm font-medium sm:px-4">
            Preview<span className="max-2xl:hidden"> names &amp; numbers</span>
          </button>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(`Check our new ${product.sport} kit and add your name, number and size: ${typeof window !== "undefined" ? window.location.origin : ""}/roster`)}`}
            target="_blank"
            rel="noreferrer"
            aria-label="Share on WhatsApp"
            className="flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm font-medium sm:px-4"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#111827" strokeWidth="2" aria-hidden="true"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></svg>
            <span className="max-md:hidden">Share on WhatsApp</span>
          </a>
        </div>
      </header>
      {linkMsg && (
        <p role="alert" className="m-0 border-b border-line bg-red-50 px-5 py-2 text-sm text-red-800">
          {linkMsg}
        </p>
      )}

      <div className="flex min-h-0 flex-1 flex-col md:grid md:grid-cols-[minmax(340px,400px)_minmax(0,1fr)]">
        {/* 3D stage: second column on desktop, first on phones */}
        <main className="flex min-h-0 min-w-0 flex-col bg-stage md:order-2">
          <div role="toolbar" aria-label="Preview options" className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line bg-white px-3 py-2 sm:px-4">
            <div role="group" aria-label="Body type" className="flex rounded-lg border border-gray-300 bg-white p-0.5">
              {(["male", "female"] as const).map((b) => (
                <button
                  key={b}
                  type="button"
                  aria-pressed={design.bodyType === b}
                  onClick={() => update({ bodyType: b })}
                  className={`h-8 rounded-md px-3 text-[13px] font-medium ${design.bodyType === b ? "bg-ink text-white" : "text-ink hover:bg-gray-50"}`}
                >
                  {b === "male" ? "Men's fit" : "Women's fit"}
                </button>
              ))}
            </div>
            <div role="group" aria-label="Collar type" className="flex items-center rounded-lg border border-gray-300 bg-white p-0.5">
              <span className="px-2 text-[12px] font-semibold text-gray-600 max-sm:hidden">Collar</span>
              {COLLAR_TYPES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={collarOf(design) === c.id}
                  onClick={() => update({ collar: c.id })}
                  className={`h-8 rounded-md px-2.5 text-[12.5px] font-medium ${collarOf(design) === c.id ? "bg-ink text-white" : "text-ink hover:bg-gray-50"}`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-[13px] font-medium">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={venue} onChange={(e) => setVenue(e.target.checked)} className="h-4 w-4 accent-teal" />
                Venue background
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={prefs.placementGuides} onChange={(e) => setPrefs({ placementGuides: e.target.checked })} className="h-4 w-4 accent-teal" />
                Placement guides
              </label>
            </div>
            <span className="ml-auto rounded-md bg-slate-100 px-2.5 py-1 text-[12.5px] text-slate-700">
              Selected: <strong className="text-ink">{PART_LABEL[part]}</strong>
            </span>
          </div>

          {/* The canvas fills whatever space is left; the camera frames the jersey to fit it. */}
          <div className="relative isolate min-h-0 flex-1 overflow-hidden max-md:h-[62svh] max-md:min-h-[340px] max-md:flex-none">
            <JerseyViewer
              spec={design}
              player={player}
              view={view}
              selected={part}
              venue={venue}
              guides={prefs.placementGuides}
              onSelect={(p) => {
                if (!p) return;
                setPart(p);
                if (tool === "design" || tool === "names" || tool === "text") setTool("colour");
              }}
            />
            {prefs.showTips && (
              <p className="pointer-events-none absolute bottom-3 left-3 z-10 m-0 max-w-[calc(100%-15rem)] truncate rounded-full bg-white/85 px-3 py-1 text-[12.5px] text-gray-700 max-sm:hidden">
                Click a part to select it · drag to rotate · scroll to zoom · Ctrl+Z to undo
              </p>
            )}
            <div role="group" aria-label="View" className="absolute bottom-3 right-3 z-10 flex rounded-lg border border-gray-300 bg-white/95 p-0.5 shadow-sm">
              {(["front", "back", "side"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={view === v}
                  onClick={() => setView(v)}
                  className={`h-9 rounded-md px-3.5 text-[13px] capitalize ${view === v ? "bg-ink font-semibold text-white" : "font-medium text-ink hover:bg-gray-50"}`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>

          <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-line bg-white px-4 py-3 sm:px-6">
            <div className="flex min-w-0 flex-col gap-0.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-sm text-gray-600">Price per piece for {qty} pcs:</span>
                <span className="font-display text-[22px] font-extrabold">{price ? `₹${price}` : "₹[set price]"}</span>
              </div>
              <span className="text-[13px] text-gray-600">
                {factory.name}, {factory.city} · estimated delivery {deliveryRange(factory)}
                {factory.poweredBy && <> · Powered by KitLoom</>}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
            <ExportSvg design={design} rollWidthCm={factory.rollWidthCm} />
            <Link href="/roster" className="rounded-full bg-thread px-6 py-3 text-base font-semibold text-ink hover:brightness-95 max-sm:w-full max-sm:text-center">
              Continue to team roster
            </Link>
            </div>
          </footer>
        </main>

        {/* Tools: first column on desktop (scrolls on its own), below the stage on phones */}
        <aside className="flex min-h-0 min-w-0 flex-col border-line bg-white md:order-1 md:border-r max-md:border-t">
          <nav aria-label="Design tools" className="flex shrink-0 flex-col gap-2 border-b border-line px-4 py-3">
            <div className="grid grid-cols-4 gap-1.5">
              {PRIMARY_TOOLS.map((t) => {
                const active = tool === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTool(t.id)}
                    className={`min-w-0 truncate rounded-full px-2 py-2 text-[13px] font-semibold transition-all ${
                      active
                        ? "bg-ink text-white shadow-xs"
                        : "border border-slate-300 bg-white text-slate-700 hover:border-ink hover:text-ink"
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {SECONDARY_TOOLS.map((t) => {
                const active = tool === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTool(t.id)}
                    className={`rounded-full px-3 py-1 text-[12px] font-medium transition-all ${
                      active
                        ? "bg-teal-soft font-semibold text-teal-dark ring-1 ring-teal/40"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-ink"
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </nav>

          <div className="min-h-0 flex-1 overflow-x-hidden p-4 md:overflow-y-auto md:p-5">
            <ToolPanel tool={tool} part={part} setPart={setPart} player={player} />
          </div>
        </aside>
      </div>
    </div>
  );
}

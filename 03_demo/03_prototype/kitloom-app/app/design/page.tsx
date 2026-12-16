"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { TopBar, DesignTitle } from "@/components/app/TopBar";
import { ExportSvg, useDesignFiles } from "@/components/designer/DesignActions";
import { Icon } from "@/components/ui/Icon";
import { PRIMARY_TOOLS, SECONDARY_TOOLS, ToolPanel, type ToolId } from "@/components/designer/ToolPanels";
import type { View } from "@/components/designer/JerseyViewer";
import { COLLAR_TYPES, PART_LABEL, PRODUCTS, SLEEVE_TYPES, collarOf, partsFor, sleeveOf, type PartId } from "@/lib/design";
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
  const files = useDesignFiles(design, (d) => update(d));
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
    if (!partsFor(design).includes(part)) setPart("front");
  }, [design.productId, part]);

  if (!hydrated) return null;

  const product = PRODUCTS.find((p) => p.id === design.productId) ?? PRODUCTS[0];
  const shareUrl = `https://wa.me/?text=${encodeURIComponent(`Check our new ${product.sport} kit and add your name, number and size: ${window.location.origin}/roster`)}`;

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
      <TopBar
        product="jersey"
        title={
          <DesignTitle value={design.teamName} onChange={(v) => update({ teamName: v })} label="Design name">
            <select aria-label="Jersey cut" value={design.productId} onChange={(e) => update({ productId: e.target.value })} className="min-w-0 truncate bg-transparent hover:text-ink">
              {PRODUCTS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sport} · {p.cut}
                </option>
              ))}
            </select>
            <span aria-hidden="true">·</span>
            <span className={`flex shrink-0 items-center gap-1 ${savedAt ? "kl-stitch" : ""}`} key={savedAt ?? 0}>
              <span className="h-1.5 w-1.5 rounded-full bg-teal" aria-hidden="true" />
              Autosaved
            </span>
          </DesignTitle>
        }
        groups={[
          [
            { id: "undo", label: "Undo", icon: "undo", onClick: undo, disabled: !history.past.length, shortcut: "Ctrl+Z" },
            { id: "redo", label: "Redo", icon: "redo", onClick: redo, disabled: !history.future.length, shortcut: "Ctrl+Y" },
          ],
          [
            {
              id: "save",
              label: files.state === "saving" ? "Saving…" : files.state === "saved" ? "Saved" : "Save",
              icon: files.state === "saved" ? "saved" : "save",
              onClick: files.save,
              disabled: files.state === "saving",
              active: files.state === "saved",
              hint: files.state === "saved" ? files.msg : "Save to the server",
              labelFrom: "xl",
            },
            { id: "open", label: "Open", icon: "folder", onClick: files.open, hint: "Saved designs", fold: "md", labelFrom: "2xl" },
          ],
          [
            { id: "preview", label: "Preview names & numbers", icon: "shirtBack", onClick: () => setView(view === "back" ? "front" : "back"), active: view === "back", fold: "lg" },
            { id: "viewer", label: "Viewer mode", icon: "eye", onClick: () => setViewer(true), hint: "Only the 3D jersey · Esc to exit", fold: "lg" },
            { id: "share", label: "Share on WhatsApp", icon: "whatsapp", href: shareUrl, external: true, hint: "Send the roster link to the team", fold: "lg", labelFrom: "2xl" },
          ],
          [
            { id: "help", label: "How to", icon: "help", href: "/how-to", fold: "xl" },
            { id: "settings", label: "Settings", icon: "settings", href: "/settings", fold: "xl" },
          ],
        ]}
      />
      {files.dialog}
      {linkMsg && (
        <p role="alert" className="m-0 border-b border-line bg-red-50 px-5 py-2 text-sm text-red-800">
          {linkMsg}
        </p>
      )}

      <div className="flex min-h-0 flex-1 flex-col md:grid md:grid-cols-[minmax(340px,400px)_minmax(0,1fr)]">
        {/* 3D stage: second column on desktop, first on phones */}
        <main className="flex min-h-0 min-w-0 flex-col bg-stage md:order-2">
          <div role="toolbar" aria-label="Preview options" className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line bg-white px-3 py-2 sm:px-4">
            <div role="group" aria-label="Body type" className="flex rounded-lg bg-slate-100 p-0.5">
              {(["male", "female"] as const).map((b) => (
                <button
                  key={b}
                  type="button"
                  aria-pressed={design.bodyType === b}
                  onClick={() => update({ bodyType: b })}
                  className={`h-8 rounded-md px-3 text-[13px] font-semibold transition-all ${design.bodyType === b ? "bg-white text-ink shadow-sm" : "text-slate-600 hover:text-ink"}`}
                >
                  {b === "male" ? "Men" : "Women"}
                </button>
              ))}
            </div>
            <label className="flex h-9 items-center gap-1 rounded-lg border border-gray-300 bg-white pl-2.5 text-[13px] hover:border-slate-400">
              <span className="text-slate-500">Collar</span>
              <select value={collarOf(design)} onChange={(e) => update({ collar: e.target.value as typeof COLLAR_TYPES[number]["id"] })} className="h-full rounded-lg bg-transparent pr-1.5 font-semibold text-ink focus:outline-none">
                {COLLAR_TYPES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex h-9 items-center gap-1 rounded-lg border border-gray-300 bg-white pl-2.5 text-[13px] hover:border-slate-400">
              <span className="text-slate-500">Sleeves</span>
              <select value={sleeveOf(design)} onChange={(e) => update({ sleeve: e.target.value as typeof SLEEVE_TYPES[number]["id"] })} className="h-full rounded-lg bg-transparent pr-1.5 font-semibold text-ink focus:outline-none">
                {SLEEVE_TYPES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            <span className="mx-0.5 h-6 w-px bg-line max-sm:hidden" />
            {(
              [
                { id: "venue", label: "Venue background", icon: "image", on: venue, set: () => setVenue(!venue) },
                { id: "guides", label: "Placement guides", icon: "grid", on: prefs.placementGuides, set: () => setPrefs({ placementGuides: !prefs.placementGuides }) },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={t.on}
                onClick={t.set}
                title={t.label}
                className={`flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-[13px] font-medium transition-colors ${t.on ? "border-teal/40 bg-teal-soft text-teal-dark" : "border-gray-300 bg-white text-slate-600 hover:text-ink"}`}
              >
                <Icon name={t.icon} size={17} />
                <span className="max-xl:sr-only">{t.label}</span>
              </button>
            ))}
            <span className="ml-auto truncate rounded-md bg-slate-100 px-2.5 py-1 text-[12.5px] text-slate-700 max-xl:hidden">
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

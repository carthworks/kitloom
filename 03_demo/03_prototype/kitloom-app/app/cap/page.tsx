"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { DesignTitle, TopBar } from "@/components/app/TopBar";
import type { CapView } from "@/components/cap/CapViewer";
import { CAP_PART_IDS, CAP_PART_LABEL, useCapStore, type CapPartId } from "@/lib/cap";
import { PALETTE, type PatternId } from "@/lib/design";
import { useFactory } from "@/lib/factory";
import { useHydrated } from "@/lib/useHydrated";

const CapViewer = dynamic(() => import("@/components/cap/CapViewer"), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center text-sm text-gray-600">Loading 3D preview…</div>,
});

const PATTERNS: { id: PatternId; label: string; swatch: string }[] = [
  { id: "solid", label: "Solid", swatch: "#111827" },
  { id: "stripes", label: "Stripes", swatch: "repeating-linear-gradient(135deg,#111827 0 6px,#fff 6px 12px)" },
  { id: "hoops", label: "Hoops", swatch: "repeating-linear-gradient(0deg,#111827 0 6px,#fff 6px 14px)" },
  { id: "chevron", label: "Chevron", swatch: "repeating-linear-gradient(60deg,#111827 0 5px,#fff 5px 14px)" },
  { id: "halftone", label: "Halftone", swatch: "radial-gradient(#111827 30%,transparent 32%) 0 0/9px 9px,#fff" },
  { id: "topo", label: "Topo", swatch: "repeating-radial-gradient(circle at 30% 40%,#111827 0 1px,#fff 1px 7px)" },
  { id: "kolam", label: "Kolam", swatch: "radial-gradient(circle,#111827 2px,transparent 3px) 0 0/12px 12px,#fff" },
  { id: "gradient", label: "Gradient", swatch: "linear-gradient(180deg,#0E7C7B,#111827)" },
];

const VIEWS: { id: CapView; label: string }[] = [
  { id: "front", label: "Front" },
  { id: "three-quarter", label: "3/4" },
  { id: "side", label: "Side" },
  { id: "back", label: "Back" },
  { id: "top", label: "Top" },
];

function Colours({ label, value, onPick }: { label: string; value: string; onPick: (hex: string) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[13px] font-semibold">{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {PALETTE.map((c) => (
          <button
            key={c.hex}
            type="button"
            title={c.name}
            aria-label={c.name}
            aria-pressed={value.toLowerCase() === c.hex.toLowerCase()}
            onClick={() => onPick(c.hex)}
            className={`h-8 w-8 rounded-full border border-black/10 ${value.toLowerCase() === c.hex.toLowerCase() ? "ring-2 ring-ink ring-offset-2" : ""}`}
            style={{ background: c.hex }}
          />
        ))}
        <label className="flex h-8 items-center gap-1.5 rounded-full border border-line px-2 text-[12px]">
          Custom
          <input type="color" value={value} onChange={(e) => onPick(e.target.value)} className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0" />
        </label>
      </div>
    </div>
  );
}

async function readLogo(file: File) {
  const url = await new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = () => rej(r.error);
    r.readAsDataURL(file);
  });
  const img = new Image();
  img.src = url;
  await img.decode();
  const k = Math.min(1, 640 / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * k);
  c.height = Math.round(img.naturalHeight * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/png");
}

type Tab = "colours" | "logo" | "pattern";

export default function CapPage() {
  const hydrated = useHydrated();
  const factory = useFactory((s) => s.settings);
  const { cap, update, updatePart, reset } = useCapStore();
  const [part, setPart] = useState<CapPartId>("front");
  const [view, setView] = useState<CapView>("three-quarter");
  const [tab, setTab] = useState<Tab>("colours");
  const [msg, setMsg] = useState("");
  if (!hydrated) return null;

  const parts = CAP_PART_IDS.filter((p) => p !== "strap" || cap.closure === "snapback");
  const z = cap.parts[part];

  const download = () => {
    const canvas = document.querySelector<HTMLCanvasElement>("#cap-stage canvas");
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `${cap.name.replace(/[^A-Za-z0-9_-]+/g, "-") || "cap"}.png`;
    a.click();
  };

  return (
    <div className="flex min-h-dvh flex-col bg-chalk md:h-dvh md:overflow-hidden">
      <TopBar
        product="cap"
        title={
          <DesignTitle value={cap.name} onChange={(v) => update({ name: v })} label="Cap design name">
            <span className="truncate">6-panel cap · {cap.closure === "snapback" ? "Snapback" : "Closed back"}</span>
            <span aria-hidden="true">·</span>
            <span className="flex shrink-0 items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-teal" aria-hidden="true" />
              Autosaved
            </span>
          </DesignTitle>
        }
        groups={[
          [
            { id: "download", label: "Download PNG", icon: "download", onClick: download, hint: "Picture of the cap as shown", labelFrom: "xl" },
            { id: "new", label: "New cap", icon: "plus", onClick: () => window.confirm("Start a new cap design? The current one will be cleared.") && reset(), fold: "md" },
          ],
          [
            { id: "help", label: "How to", icon: "help", href: "/how-to", fold: "lg" },
            { id: "settings", label: "Settings", icon: "settings", href: "/settings", fold: "lg" },
          ],
        ]}
      />

      <div className="flex min-h-0 flex-1 flex-col md:grid md:grid-cols-[minmax(340px,400px)_minmax(0,1fr)]">
        <main className="flex min-h-0 min-w-0 flex-col bg-stage md:order-2">
          <div role="toolbar" aria-label="Cap options" className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line bg-white px-3 py-2 sm:px-4">
            <div role="group" aria-label="Back closure" className="flex items-center rounded-lg bg-slate-100 p-0.5">
              <span className="px-2 text-[12px] font-semibold text-slate-500 max-sm:hidden">Back</span>
              {(["snapback", "closed"] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={cap.closure === c}
                  onClick={() => {
                    update({ closure: c });
                    if (c === "closed" && part === "strap") setPart("back");
                  }}
                  className={`h-8 rounded-md px-3 text-[13px] font-semibold transition-all ${cap.closure === c ? "bg-white text-ink shadow-sm" : "text-slate-600 hover:text-ink"}`}
                >
                  {c === "snapback" ? "Snapback" : "Closed"}
                </button>
              ))}
            </div>
            <span className="ml-auto rounded-md bg-slate-100 px-2.5 py-1 text-[12.5px] text-slate-700">
              Selected: <strong className="text-ink">{CAP_PART_LABEL[part]}</strong>
            </span>
          </div>
          <div id="cap-stage" className="relative isolate min-h-0 flex-1 overflow-hidden max-md:h-[56svh] max-md:min-h-[320px] max-md:flex-none">
            <CapViewer
              cap={cap}
              view={view}
              selected={part}
              onSelect={(p) => {
                setPart(p);
                if (tab === "logo") setTab("colours");
              }}
            />
            <div role="group" aria-label="View" className="absolute bottom-3 right-3 z-10 flex rounded-lg border border-gray-300 bg-white/95 p-0.5 shadow-sm">
              {VIEWS.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  aria-pressed={view === v.id}
                  onClick={() => setView(v.id)}
                  className={`h-9 rounded-md px-3 text-[13px] ${view === v.id ? "bg-ink font-semibold text-white" : "font-medium text-ink hover:bg-gray-50"}`}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>
          <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-line bg-white px-4 py-3 sm:px-6">
            <span className="text-[13px] text-gray-600">
              {factory.name}, {factory.city} · caps are embroidered or sublimated by the factory
            </span>
          </footer>
        </main>

        <aside className="flex min-h-0 min-w-0 flex-col border-line bg-white md:order-1 md:border-r max-md:border-t">
          <nav aria-label="Cap tools" className="grid shrink-0 grid-cols-3 gap-1.5 border-b border-line px-4 py-3">
            {(
              [
                ["colours", "Colours"],
                ["pattern", "Pattern"],
                ["logo", "Logo & text"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={tab === id}
                onClick={() => setTab(id)}
                className={`min-w-0 truncate rounded-full px-2 py-2 text-[13px] font-semibold ${tab === id ? "bg-ink text-white" : "border border-slate-300 bg-white text-slate-700 hover:border-ink"}`}
              >
                {label}
              </button>
            ))}
          </nav>
          <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-x-hidden p-4 md:overflow-y-auto md:p-5">
            {tab !== "logo" && (
              <div role="group" aria-label="Cap part" className="flex flex-wrap gap-1.5">
                {parts.map((p) => (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={part === p}
                    onClick={() => setPart(p)}
                    className={`rounded-full px-3 py-1.5 text-[12.5px] font-medium ${part === p ? "bg-ink text-white" : "border border-line bg-white hover:border-ink"}`}
                  >
                    {CAP_PART_LABEL[p]}
                  </button>
                ))}
              </div>
            )}

            {tab === "colours" && (
              <>
                <Colours label={`${CAP_PART_LABEL[part]} colour`} value={z.base} onPick={(hex) => updatePart(part, { base: hex })} />
                <button
                  type="button"
                  className="self-start rounded-lg border border-line px-3 py-2 text-[13px] font-medium hover:bg-slate-50"
                  onClick={() => (["front", "sides", "back"] as const).forEach((p) => updatePart(p, { base: z.base }))}
                >
                  Use this colour on the whole crown
                </button>
                <Colours label="Stitching and eyelets" value={cap.stitch} onPick={(hex) => update({ stitch: hex })} />
              </>
            )}

            {tab === "pattern" && (
              <>
                <div className="grid grid-cols-4 gap-2">
                  {PATTERNS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={z.pattern === p.id}
                      onClick={() => updatePart(part, { pattern: p.id })}
                      className={`flex flex-col gap-1 rounded-lg bg-white p-1 ${z.pattern === p.id ? "border-2 border-teal" : "border-2 border-line"}`}
                    >
                      <span className="block h-10 rounded-md" style={{ background: p.swatch }} />
                      <span className="text-[11px] text-gray-700">{p.label}</span>
                    </button>
                  ))}
                </div>
                {z.pattern !== "solid" && (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="flex flex-col gap-1.5 text-[13px] font-medium">
                        Scale: {z.scale.toFixed(1)}
                        <input type="range" min={0.5} max={5} step={0.1} value={z.scale} onChange={(e) => updatePart(part, { scale: +e.target.value })} />
                      </label>
                      <label className="flex flex-col gap-1.5 text-[13px] font-medium">
                        Angle: {z.angle}°
                        <input type="range" min={0} max={180} step={5} value={z.angle} onChange={(e) => updatePart(part, { angle: +e.target.value })} />
                      </label>
                    </div>
                    <Colours label={z.pattern === "gradient" ? "Blend to" : "Pattern colour"} value={z.accent} onPick={(hex) => updatePart(part, { accent: hex })} />
                  </>
                )}
              </>
            )}

            {tab === "logo" && (
              <>
                <div className="flex flex-col gap-2 rounded-lg border border-dashed border-gray-300 p-3">
                  <span className="text-[13px] font-semibold">Front logo</span>
                  <span className="text-[12.5px] text-gray-600">PNG with a transparent background works best. It sits on the front panels, above the front text.</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="text-[13px]"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (!f) return;
                      try {
                        update({ logo: await readLogo(f) });
                        setMsg("Logo added to the front.");
                      } catch {
                        setMsg("That image could not be read. Try a PNG or JPG.");
                      }
                    }}
                  />
                  {cap.logo && (
                    <button type="button" onClick={() => update({ logo: undefined })} className="self-start text-[12.5px] font-medium text-red-700 underline">
                      Remove logo
                    </button>
                  )}
                  {msg && <span role="status" className="text-[12.5px] text-gray-600">{msg}</span>}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1.5 text-[13px] font-medium">
                    Size: {Math.round(cap.logoScale * 100)}%
                    <input type="range" min={0.2} max={0.9} step={0.01} value={cap.logoScale} onChange={(e) => update({ logoScale: +e.target.value })} />
                  </label>
                  <label className="flex flex-col gap-1.5 text-[13px] font-medium">
                    Height on front
                    <input type="range" min={0.25} max={0.7} step={0.01} value={cap.logoY} onChange={(e) => update({ logoY: +e.target.value })} />
                  </label>
                </div>
                <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
                  Front text
                  <input value={cap.frontText} maxLength={16} onChange={(e) => update({ frontText: e.target.value })} className="h-10 rounded-lg border border-gray-300 px-3 text-sm font-normal" />
                </label>
                <Colours label="Front text colour" value={cap.frontTextColor} onPick={(hex) => update({ frontTextColor: hex })} />
                <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
                  Back text
                  <input value={cap.backText} maxLength={14} onChange={(e) => update({ backText: e.target.value })} className="h-10 rounded-lg border border-gray-300 px-3 text-sm font-normal" />
                </label>
                <Colours label="Back text colour" value={cap.backTextColor} onPick={(hex) => update({ backTextColor: hex })} />
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

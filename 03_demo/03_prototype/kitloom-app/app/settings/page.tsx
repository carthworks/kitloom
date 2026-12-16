"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { SiteHeader } from "@/components/Brand";
import { DesignSpecSchema, defaultDesign } from "@/lib/design";
import { DEFAULT_PREFS, usePrefs } from "@/lib/prefs";
import { downloadBlob } from "@/lib/print-zip";
import { useKitStore } from "@/lib/store";
import { useHydrated } from "@/lib/useHydrated";

function Row({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line py-4 first:border-t-0">
      <div className="min-w-0 flex-[1_1_320px]">
        <p className="m-0 text-[15px] font-semibold">{title}</p>
        <p className="mt-0.5 text-[13px] text-slate-600">{hint}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative h-8 w-14 rounded-full transition-colors ${on ? "bg-teal" : "bg-slate-300"}`}
    >
      <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? "left-7" : "left-1"}`} />
    </button>
  );
}

function Segmented<T extends string | number>({ value, options, onChange, label }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex rounded-lg border border-slate-300 bg-white p-1">
      {options.map((o) => (
        <button
          key={String(o.v)}
          type="button"
          aria-pressed={value === o.v}
          onClick={() => onChange(o.v)}
          className={`h-9 rounded-md px-3.5 text-[13px] font-medium ${value === o.v ? "bg-ink text-white" : "text-ink hover:bg-slate-50"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export default function SettingsPage() {
  const hydrated = useHydrated();
  const { prefs, setPrefs, resetPrefs } = usePrefs();
  const { design, orders, update, reset } = useKitStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");
  if (!hydrated) return null;

  const storageKb = Math.round(
    ["kitloom", "kitloom-factory", "kitloom-prefs"].reduce((n, k) => n + (localStorage.getItem(k)?.length ?? 0), 0) / 1024,
  );

  return (
    <div className="min-h-screen bg-chalk">
      <SiteHeader />
      <main className="mx-auto flex max-w-[820px] flex-col gap-6 px-5 py-10">
        <div>
          <h1 className="m-0 text-[30px] font-bold tracking-tight">Settings</h1>
          <p className="mt-1.5 text-[15px] text-slate-600">
            Your designer preferences and saved data. Factories set prices, branding and colours in{" "}
            <Link href="/factory/settings" className="font-semibold text-teal-dark underline-offset-2 hover:underline">factory settings</Link>.
          </p>
        </div>

        <section className="rounded-xl border border-line bg-white px-5 py-2">
          <h2 className="mb-1 mt-3 text-lg font-bold">Designer</h2>
          <Row title="Default fit" hint="The body shape a new design starts with.">
            <Segmented label="Default fit" value={prefs.defaultFit} onChange={(v) => setPrefs({ defaultFit: v })} options={[{ v: "male", label: "Men's" }, { v: "female", label: "Women's" }]} />
          </Row>
          <Row title="Venue background" hint="Show a blurred stadium, ground or arena for the kit's sport behind the 3D jersey.">
            <Toggle label="Venue background" on={prefs.venueBackground} onChange={(v) => setPrefs({ venueBackground: v })} />
          </Row>
          <Row title="Match sleeves and side panels" hint="When you change one sleeve or side panel, change the other one too.">
            <Toggle label="Match sleeves and side panels" on={prefs.mirrorPairs} onChange={(v) => setPrefs({ mirrorPairs: v })} />
          </Row>
          <Row title="Show tips" hint="Short hints in the designer, like “click a part to select it”.">
            <Toggle label="Show tips" on={prefs.showTips} onChange={(v) => setPrefs({ showTips: v })} />
          </Row>
          <Row title="Print file quality" hint="Size of the PNGs in the print ZIP. Higher is sharper but slower and larger.">
            <Segmented
              label="Print file quality"
              value={prefs.printQuality}
              onChange={(v) => setPrefs({ printQuality: v })}
              options={[{ v: 1, label: "Draft" }, { v: 2, label: "Standard" }, { v: 3, label: "High" }]}
            />
          </Row>
        </section>

        <section className="rounded-xl border border-line bg-white px-5 py-2">
          <h2 className="mb-1 mt-3 text-lg font-bold">Your data</h2>
          <Row title="Download this design" hint={`Save “${design.teamName}” as a file you can keep, email or load later.`}>
            <button
              type="button"
              onClick={() => downloadBlob(new Blob([JSON.stringify(design, null, 2)], { type: "application/json" }), `${design.teamName.replace(/\W+/g, "-")}.kitloom.json`)}
              className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold hover:bg-slate-50"
            >
              Download
            </button>
          </Row>
          <Row title="Open a saved design" hint="Load a .kitloom.json file. It replaces the design you are working on.">
            <>
              <button type="button" onClick={() => fileRef.current?.click()} className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold hover:bg-slate-50">
                Open file
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".json,application/json"
                className="sr-only"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (!f) return;
                  try {
                    const parsed = DesignSpecSchema.parse(JSON.parse(await f.text()));
                    update(parsed);
                    setMsg(`Opened “${parsed.teamName}”.`);
                  } catch {
                    setMsg("That file isn't a KitLoom design, or it's from an older version.");
                  }
                }}
              />
            </>
          </Row>
          <Row title="Start a new design" hint="Clears colours, artwork and roster. Download the current design first if you want to keep it.">
            <button
              type="button"
              onClick={() => {
                if (!confirm("Start a new design? The current design and roster will be cleared.")) return;
                reset();
                update({ ...defaultDesign(), bodyType: prefs.defaultFit });
                setMsg("Started a new design.");
              }}
              className="min-h-11 rounded-lg border border-red-200 bg-white px-4 text-sm font-semibold text-red-700 hover:bg-red-50"
            >
              New design
            </button>
          </Row>
          <Row title="Storage used in this browser" hint={`${orders.length} orders saved. Large images use the most space; browsers allow about 5 MB.`}>
            <span className="font-mono text-sm">{storageKb} KB</span>
          </Row>
          {msg && <p role="status" className="mb-3 mt-1 rounded-lg bg-teal-soft px-3 py-2 text-sm text-teal-dark">{msg}</p>}
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={resetPrefs} className="min-h-11 rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-100">
            Reset preferences to defaults
          </button>
          <div className="flex gap-2">
            <Link href="/how-to" className="rounded-full border border-slate-300 bg-white px-5 py-3 text-sm font-semibold">How to use KitLoom</Link>
            <Link href="/design" className="rounded-full bg-thread px-5 py-3 text-sm font-semibold text-ink">Back to designer</Link>
          </div>
        </div>
        <p className="m-0 text-xs text-slate-500">Defaults: {DEFAULT_PREFS.defaultFit === "male" ? "men's" : "women's"} fit, venue background on, standard print quality.</p>
      </main>
    </div>
  );
}

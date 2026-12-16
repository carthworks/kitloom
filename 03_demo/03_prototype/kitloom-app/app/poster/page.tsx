"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { KitLoomLogo } from "@/components/Brand";
import { useFactory } from "@/lib/factory";
import { POSTER_FORMATS, POSTER_THEMES, renderPoster, type PosterFormat, type PosterOptions, type PosterTheme } from "@/lib/poster";
import { downloadBlob } from "@/lib/print-zip";
import { useKitStore } from "@/lib/store";
import { useHydrated } from "@/lib/useHydrated";

const field = "rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm";

export default function PosterPage() {
  const hydrated = useHydrated();
  const design = useKitStore((s) => s.design);
  const factory = useFactory((s) => s.settings);
  const [opts, setOpts] = useState<PosterOptions | null>(null);
  const [img, setImg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (!hydrated || opts) return;
    setOpts({
      format: "portrait",
      theme: "venue",
      title: design.teamName,
      subtitle: `${design.kitName} · ${new Date().getFullYear() + (new Date().getMonth() >= 10 ? 1 : 0)} squad`,
      footer: `Kit by ${factory.name}, ${factory.city}`,
      showHero: true,
    });
  }, [hydrated, opts, design.teamName, design.kitName, factory.name, factory.city]);

  useEffect(() => {
    if (!opts) return;
    clearTimeout(timer.current);
    setBusy(true);
    timer.current = setTimeout(async () => {
      try {
        const c = await renderPoster(design, opts);
        canvasRef.current = c;
        setImg(c.toDataURL("image/jpeg", 0.9));
      } finally {
        setBusy(false);
      }
    }, 300);
    return () => clearTimeout(timer.current);
  }, [opts, design]);

  if (!hydrated || !opts) return null;
  const set = <K extends keyof PosterOptions>(k: K, v: PosterOptions[K]) => setOpts({ ...opts, [k]: v });
  const fmt = POSTER_FORMATS[opts.format];
  const filename = `${design.teamName.replace(/\W+/g, "-")}_lineup_${opts.format}.png`;

  const getBlob = () => new Promise<Blob>((res) => canvasRef.current!.toBlob((b) => res(b!), "image/png"));

  return (
    <div className="min-h-screen bg-chalk">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-white px-5 py-3">
        <Link href="/" aria-label="KitLoom home"><KitLoomLogo /></Link>
        <div className="flex gap-2">
          <Link href="/roster" className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium">Roster</Link>
          <Link href="/design" className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium">Designer</Link>
        </div>
      </header>

      <main className="mx-auto flex max-w-[1200px] flex-wrap gap-8 px-5 py-8">
        <section className="flex flex-[1_1_320px] flex-col gap-4 self-start lg:max-w-[380px]" aria-label="Poster options">
          <div>
            <h1 className="m-0 text-[28px] font-bold tracking-tight">Team lineup poster</h1>
            <p className="mt-1.5 text-[15px] text-gray-600">
              Every player in the new kit with their own name and number. Share it on Instagram or as your WhatsApp status.
            </p>
          </div>

          <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
            Size
            <select className={field} value={opts.format} onChange={(e) => set("format", e.target.value as PosterFormat)}>
              {Object.entries(POSTER_FORMATS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </label>
          <div className="flex flex-col gap-1.5 text-[13px] font-semibold">
            Background
            <div role="group" aria-label="Background" className="flex rounded-lg border border-gray-300 bg-white p-1">
              {(Object.keys(POSTER_THEMES) as PosterTheme[]).map((t) => (
                <button key={t} type="button" aria-pressed={opts.theme === t} onClick={() => set("theme", t)} className={`h-9 flex-1 rounded-md text-[13px] font-medium ${opts.theme === t ? "bg-ink text-white" : "text-ink hover:bg-gray-50"}`}>
                  {POSTER_THEMES[t].label}
                </button>
              ))}
            </div>
          </div>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
            Title
            <input className={field} value={opts.title} maxLength={40} onChange={(e) => set("title", e.target.value)} />
          </label>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
            Line above the title
            <input className={field} value={opts.subtitle} maxLength={60} onChange={(e) => set("subtitle", e.target.value)} />
          </label>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
            Footer
            <input className={field} value={opts.footer} maxLength={60} onChange={(e) => set("footer", e.target.value)} />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-teal" checked={opts.showHero} onChange={(e) => set("showHero", e.target.checked)} />
            Show the front of the kit above the squad
          </label>

          <div className="flex flex-col gap-2 pt-2">
            <button
              type="button"
              disabled={busy || !img}
              onClick={async () => downloadBlob(await getBlob(), filename)}
              className="min-h-12 rounded-full bg-thread font-semibold text-ink hover:brightness-95 disabled:opacity-50"
            >
              Download PNG
            </button>
            <button
              type="button"
              disabled={busy || !img}
              onClick={async () => {
                const file = new File([await getBlob()], filename, { type: "image/png" });
                if (navigator.canShare?.({ files: [file] })) {
                  try {
                    await navigator.share({ files: [file], title: opts.title, text: `${opts.title} — new kit!` });
                  } catch {
                    /* cancelled */
                  }
                } else {
                  downloadBlob(file, filename);
                  setMsg("Sharing isn't available in this browser, so the poster was downloaded. Attach it in WhatsApp or Instagram.");
                }
              }}
              className="min-h-12 rounded-full border border-gray-300 bg-white font-semibold hover:bg-gray-50 disabled:opacity-50"
            >
              Share to WhatsApp / Instagram
            </button>
            {msg && <p role="status" className="m-0 text-[13px] text-gray-600">{msg}</p>}
          </div>
          <p className="m-0 text-[12px] text-gray-600">
            Uses the roster ({design.roster.length} players). Change names or numbers on the <Link href="/roster" className="font-semibold text-teal-dark">roster</Link>.
          </p>
        </section>

        <section className="flex min-w-0 flex-[999_1_520px] justify-center" aria-label="Poster preview">
          <div className="relative w-full max-w-[560px]" style={{ aspectRatio: `${fmt.w} / ${fmt.h}` }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {img && <img src={img} alt={`Lineup poster for ${design.teamName}`} className="h-full w-full rounded-2xl shadow-[0_24px_60px_-20px_rgba(15,23,42,0.35)]" />}
            {busy && (
              <span className="absolute left-1/2 top-4 -translate-x-1/2 rounded-full bg-white/90 px-3 py-1.5 text-[13px] font-medium shadow">
                Rendering {design.roster.length} jerseys…
              </span>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}

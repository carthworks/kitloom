"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { KitLoomLogo } from "@/components/Brand";
import { PART_LABEL, SIZES, type PartId } from "@/lib/design";
import { useFactory } from "@/lib/factory";
import { DEFAULT_MARKER, buildMarker, buildMarkerZip, renderSheet, type MarkerOptions } from "@/lib/marker";
import { downloadBlob } from "@/lib/print-zip";
import { SIZE_CHART } from "@/lib/sizing";
import { useKitStore } from "@/lib/store";
import { useHydrated } from "@/lib/useHydrated";

const PART_TINT: Record<PartId, string> = {
  front: "#0E7C7B",
  back: "#1D4ED8",
  sideLeft: "#6B7280",
  sideRight: "#6B7280",
  sleeveLeft: "#FF6B2C",
  sleeveRight: "#FF6B2C",
  collar: "#111827",
};

const field = "rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm";

export default function NestPage() {
  const hydrated = useHydrated();
  const { orders, design } = useKitStore();
  const factory = useFactory((s) => s.settings);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [opts, setOpts] = useState<MarkerOptions>(DEFAULT_MARKER);
  const [busy, setBusy] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const previewTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    setOrderId(new URLSearchParams(window.location.search).get("order"));
  }, []);
  useEffect(() => {
    if (hydrated) setOpts((o) => ({ ...o, rollWidth: factory.rollWidthCm || o.rollWidth }));
  }, [hydrated, factory.rollWidthCm]);

  const order = orders.find((o) => o.id === orderId) ?? null;
  const spec = order?.design ?? design;
  const code = order?.code ?? "DRAFT";
  const marker = useMemo(() => buildMarker(spec, opts), [spec, opts]);
  const r = marker.result;
  const metres = r.totalLength / 100;

  // low-resolution preview of sheet 1 with the real artwork
  useEffect(() => {
    if (!hydrated) return;
    clearTimeout(previewTimer.current);
    previewTimer.current = setTimeout(async () => {
      const small = { ...marker, options: { ...marker.options, dpi: 18, labels: false, cutLines: true } };
      const blob = await renderSheet(spec, small, 0);
      setPreview((old) => {
        if (old) URL.revokeObjectURL(old);
        return URL.createObjectURL(blob);
      });
    }, 350);
    return () => clearTimeout(previewTimer.current);
  }, [hydrated, marker, spec]);

  if (!hydrated) return null;

  const sizeCounts = SIZES.map((s) => ({ s, n: spec.roster.filter((p) => (p.size || "M") === s).length })).filter((x) => x.n);
  const set = <K extends keyof MarkerOptions>(k: K, v: MarkerOptions[K]) => setOpts((o) => ({ ...o, [k]: v }));
  const scale = 640 / opts.rollWidth; // px per cm in the layout view

  return (
    <div className="min-h-screen bg-chalk">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-white px-5 py-3">
        <Link href="/" aria-label="KitLoom home"><KitLoomLogo /></Link>
        <Link href="/factory" className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium">Back to orders</Link>
      </header>

      <main className="mx-auto flex max-w-[1280px] flex-col gap-6 px-5 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="m-0 text-[28px] font-bold tracking-tight">Cutting plan · {spec.teamName}</h1>
            <p className="mt-1.5 text-[15px] text-gray-600">
              {code} · {spec.bodyType === "male" ? "Men's" : "Women's"} fit · every piece at each player&apos;s size, packed on your roll.
            </p>
          </div>
          <button
            type="button"
            disabled={!!busy || r.placements.length === 0}
            onClick={async () => {
              setBusy("Preparing…");
              const blob = await buildMarkerZip(spec, marker, code, factory.fabricPerMetre, (d, t) => setBusy(`Rendering piece ${d} of ${t}…`));
              downloadBlob(blob, `${code}_${spec.teamName.replace(/\W+/g, "-")}_cutting-plan.zip`);
              setBusy("");
            }}
            className="min-h-12 rounded-full bg-thread px-6 font-semibold text-ink hover:brightness-95 disabled:opacity-60"
          >
            {busy || "Download print sheets ZIP"}
          </button>
        </div>

        <div className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-3.5">
          {[
            ["Fabric needed", `${metres.toFixed(2)} m`],
            ["Fabric used well", `${Math.round(r.utilisation * 100)}%`],
            ["Fabric cost", factory.fabricPerMetre ? `₹${Math.round(metres * factory.fabricPerMetre).toLocaleString("en-IN")}` : "Set ₹/m"],
            ["Pieces", String(marker.pieces.length)],
            ["Print sheets", String(r.sheets.length)],
          ].map(([k, v]) => (
            <div key={k} className="flex flex-col gap-1 rounded-xl border border-line bg-white p-4">
              <span className="text-[13px] text-gray-600">{k}</span>
              <span className="font-display text-[26px] font-extrabold">{v}</span>
            </div>
          ))}
        </div>
        {r.unplaced.length > 0 && (
          <p role="alert" className="m-0 rounded-xl bg-red-50 p-3 text-sm text-red-800">
            {r.unplaced.length} pieces are wider than the roll. Use a wider roll or allow rotation.
          </p>
        )}

        <div className="flex flex-wrap gap-6">
          <section className="flex flex-[1_1_300px] flex-col gap-4 self-start rounded-xl border border-line bg-white p-5 lg:max-w-[340px]" aria-label="Nesting settings">
            <h2 className="m-0 text-lg font-bold">Roll and print</h2>
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              Roll width (cm)
              <select className={field} value={opts.rollWidth} onChange={(e) => set("rollWidth", +e.target.value)}>
                {[...new Set([111, 152, 160, 180, 190, factory.rollWidthCm])].sort((a, b) => a - b).map((w) => (
                  <option key={w} value={w}>{w} cm</option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
                Gap (cm)
                <input type="number" min={0} max={5} step={0.5} className={field} value={opts.gap} onChange={(e) => set("gap", +e.target.value)} />
              </label>
              <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
                Bleed (cm)
                <input type="number" min={0} max={3} step={0.5} className={field} value={opts.bleed} onChange={(e) => set("bleed", +e.target.value)} />
              </label>
              <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
                Sheet length
                <select className={field} value={opts.sheetLength} onChange={(e) => set("sheetLength", +e.target.value)}>
                  <option value={150}>150 cm</option>
                  <option value={300}>300 cm</option>
                  <option value={500}>500 cm</option>
                  <option value={0}>One roll</option>
                </select>
              </label>
              <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
                Resolution
                <select className={field} value={opts.dpi} onChange={(e) => set("dpi", +e.target.value)}>
                  <option value={72}>72 DPI (proof)</option>
                  <option value={100}>100 DPI</option>
                  <option value={150}>150 DPI</option>
                </select>
              </label>
            </div>
            {[
              ["allowRotate", "Allow 90° rotation", "Saves fabric, but turns the stretch direction. Check with your fabric."],
              ["cutLines", "Print cut lines", "A thin dashed line around each piece for cutting."],
              ["labels", "Print piece labels", "Part, size and player beside each piece."],
            ].map(([k, label, hint]) => (
              <label key={k} className="flex items-start gap-2.5 text-sm">
                <input type="checkbox" className="mt-0.5 h-4 w-4 accent-teal" checked={opts[k as "allowRotate"]} onChange={(e) => set(k as "allowRotate", e.target.checked)} />
                <span>
                  <span className="font-semibold">{label}</span>
                  <span className="block text-[12.5px] text-gray-600">{hint}</span>
                </span>
              </label>
            ))}
            <p className="m-0 text-[12px] text-gray-600">The ZIP has a PNG per sheet, a cutting map (SVG, opens in CorelDRAW), a cut list (CSV) and a summary.</p>
          </section>

          <section className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
            <div className="rounded-xl border border-line bg-white p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="m-0 text-lg font-bold">Layout on the roll</h2>
                <div className="flex flex-wrap gap-3 text-xs text-gray-700">
                  {(["front", "back", "sideLeft", "sleeveLeft", "collar"] as PartId[]).map((p) => (
                    <span key={p} className="flex items-center gap-1.5">
                      <span className="h-3 w-3 rounded-sm" style={{ background: PART_TINT[p] }} />
                      {p === "sideLeft" ? "Side panels" : p === "sleeveLeft" ? "Sleeves" : PART_LABEL[p]}
                    </span>
                  ))}
                </div>
              </div>
              <div className="mt-4 flex flex-col gap-4 overflow-x-auto">
                {r.sheets.map((s) => (
                  <figure key={s.index} className="m-0">
                    <figcaption className="mb-1.5 text-xs font-semibold text-gray-600">
                      Sheet {s.index + 1} · {opts.rollWidth} × {s.length.toFixed(0)} cm
                    </figcaption>
                    <svg width={opts.rollWidth * scale} height={s.length * scale} viewBox={`0 0 ${opts.rollWidth} ${s.length}`} className="rounded border border-gray-300 bg-[repeating-linear-gradient(45deg,#f8fafc_0_6px,#eef2f7_6px_12px)]" role="img" aria-label={`Sheet ${s.index + 1} layout`}>
                      {r.placements.filter((p) => p.sheet === s.index).map((pl) => {
                        const pc = marker.pieces.find((x) => x.id === pl.id)!;
                        const pts = pc.outline
                          .map(([x, y]) => {
                            const lx = x + opts.bleed, ly = y + opts.bleed;
                            return pl.rotated ? `${pl.x + (pc.bh - ly)},${pl.y + lx}` : `${pl.x + lx},${pl.y + ly}`;
                          })
                          .join(" ");
                        return (
                          <g key={pl.id}>
                            <title>{`${PART_LABEL[pc.part]} · ${pc.size} · ${pc.player ? pc.playerLabel : "all players"}`}</title>
                            <polygon points={pts} fill={PART_TINT[pc.part]} fillOpacity={0.75} stroke="#111827" strokeWidth={0.15} />
                            {pc.bw > 12 && pc.bh > 8 && (
                              <text x={pl.x + (pl.rotated ? pc.bh : pc.bw) / 2} y={pl.y + (pl.rotated ? pc.bw : pc.bh) / 2} fontSize={3} textAnchor="middle" fill="#fff" fontWeight={700}>
                                {pc.size}
                              </text>
                            )}
                          </g>
                        );
                      })}
                    </svg>
                  </figure>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-4">
              <div className="flex-[1_1_300px] rounded-xl border border-line bg-white p-5">
                <h2 className="m-0 text-lg font-bold">Sheet 1 with artwork</h2>
                <p className="mt-1 text-[13px] text-gray-600">Low-resolution preview of what prints.</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {preview ? <img src={preview} alt="Preview of print sheet 1" className="mt-3 w-full rounded border border-gray-200" /> : <p className="text-sm text-gray-600">Rendering…</p>}
              </div>
              <div className="flex-[1_1_260px] self-start rounded-xl border border-line bg-white p-5">
                <h2 className="m-0 text-lg font-bold">Sizes in this order</h2>
                <table className="mt-3 w-full border-separate border-spacing-0 text-sm">
                  <thead>
                    <tr className="text-left text-xs uppercase tracking-wide text-gray-600">
                      <th scope="col" className="w-[22%] pb-2">Size</th>
                      <th scope="col" className="w-[22%] pb-2">Players</th>
                      <th scope="col" className="w-[28%] pb-2">Chest (cm)</th>
                      <th scope="col" className="w-[28%] pb-2">Length (cm)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sizeCounts.map(({ s, n }) => (
                      <tr key={s}>
                        <th scope="row" className="border-t border-line py-2 text-left font-semibold">{s}</th>
                        <td className="border-t border-line py-2">{n}</td>
                        <td className="border-t border-line py-2">{SIZE_CHART[spec.bodyType][s].chest}</td>
                        <td className="border-t border-line py-2">{SIZE_CHART[spec.bodyType][s].length}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mb-0 mt-3 text-[12px] text-gray-600">Players with no size are cut as M. The size chart lives in lib/sizing.ts.</p>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

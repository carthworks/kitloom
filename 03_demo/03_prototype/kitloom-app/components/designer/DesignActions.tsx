"use client";

import { useEffect, useRef, useState } from "react";
import { PRODUCTS, SIZES, type DesignSpec, type Size } from "@/lib/design";
import { fetchDesign, listDesigns, removeDesign, saveDesign, type DesignSummary } from "@/lib/designs-api";
import { downloadBlob } from "@/lib/print-zip";

const btn = "flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm font-medium hover:bg-slate-50 disabled:opacity-50 sm:px-4";

function when(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/** Save to the backend, and Open a saved design from it. */
export function SaveOpen({ design, onLoad }: { design: DesignSpec; onLoad: (d: DesignSpec) => void }) {
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [msg, setMsg] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const [list, setList] = useState<DesignSummary[] | null>(null);
  const [listErr, setListErr] = useState("");

  // a change after saving means there is something new to save
  useEffect(() => {
    setState((s) => (s === "saved" ? "idle" : s));
  }, [design]);

  const save = async () => {
    setState("saving");
    try {
      const r = await saveDesign(design);
      setState("saved");
      setMsg(`Saved to server at ${when(r.savedAt)}`);
    } catch (e) {
      setState("error");
      setMsg(e instanceof Error ? e.message : "Could not save");
    }
  };

  const open = async () => {
    dialog.current?.showModal();
    setList(null);
    setListErr("");
    try {
      setList(await listDesigns());
    } catch (e) {
      setListErr(e instanceof Error ? e.message : "Could not load the list");
    }
  };

  return (
    <>
      <button type="button" onClick={save} disabled={state === "saving"} className={btn} title={msg || "Save this design to the server"}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#111827" strokeWidth="2" aria-hidden="true"><path d="M5 3h11l3 3v15H5z" /><path d="M8 3v5h8V3M8 21v-7h8v7" /></svg>
        <span className="max-md:hidden">{state === "saving" ? "Saving…" : state === "saved" ? "Saved ✓" : "Save"}</span>
        <span className="sr-only" role="status">{state === "error" ? `Save failed: ${msg}` : state === "saved" ? msg : ""}</span>
      </button>
      <button type="button" onClick={open} className={btn} title="Open a saved design">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#111827" strokeWidth="2" aria-hidden="true"><path d="M3 7h6l2 2h10v10H3z" /></svg>
        <span className="max-md:hidden">Open</span>
      </button>
      {state === "error" && (
        <p role="alert" className="m-0 w-full text-[12.5px] text-red-700">
          Save failed: {msg}
        </p>
      )}

      <dialog ref={dialog} className="m-auto w-[min(560px,calc(100vw-2rem))] rounded-xl border border-line p-0 shadow-xl backdrop:bg-black/40">
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 className="m-0 text-lg font-bold">Saved designs</h2>
          <button type="button" onClick={() => dialog.current?.close()} className="h-9 rounded-lg px-3 text-sm font-medium hover:bg-slate-100">
            Close
          </button>
        </div>
        <div className="max-h-[60vh] overflow-y-auto p-3">
          {listErr && <p role="alert" className="m-2 text-sm text-red-700">{listErr}</p>}
          {!list && !listErr && <p className="m-2 text-sm text-gray-600">Loading…</p>}
          {list?.length === 0 && <p className="m-2 text-sm text-gray-600">Nothing saved yet. Use Save to store the current design on the server.</p>}
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {list?.map((d) => {
              const product = PRODUCTS.find((p) => p.id === d.productId);
              return (
                <li key={d.id} className={`flex flex-wrap items-center gap-3 rounded-lg border px-3 py-2.5 ${d.id === design.id ? "border-teal bg-teal-soft/40" : "border-line"}`}>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold">{d.teamName || "Untitled"}</div>
                    <div className="text-[12.5px] text-gray-600">
                      {d.kitName} · {product ? `${product.sport} ${product.cut}` : d.productId} · {d.status} · saved {when(d.savedAt)}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="h-9 rounded-lg bg-ink px-3.5 text-sm font-semibold text-white"
                    onClick={async () => {
                      try {
                        const { design: loaded } = await fetchDesign(d.id);
                        onLoad(loaded);
                        dialog.current?.close();
                      } catch (e) {
                        setListErr(e instanceof Error ? e.message : "Could not open");
                      }
                    }}
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    className="h-9 rounded-lg border border-line px-3 text-sm font-medium text-red-700 hover:bg-red-50"
                    onClick={async () => {
                      if (!window.confirm(`Delete "${d.teamName}" from the server? This can't be undone.`)) return;
                      try {
                        await removeDesign(d.id);
                        setList((l) => l?.filter((x) => x.id !== d.id) ?? null);
                      } catch (e) {
                        setListErr(e instanceof Error ? e.message : "Could not delete");
                      }
                    }}
                  >
                    Delete
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </dialog>
    </>
  );
}

/** Export every cut piece of one size as a true-scale SVG, for a sample size or a roster player. */
export function ExportSvg({ design, rollWidthCm }: { design: DesignSpec; rollWidthCm: number }) {
  const [who, setWho] = useState("sample");
  const [size, setSize] = useState<Size>("M");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const player = design.roster.find((r) => r.id === who);

  const run = async () => {
    setBusy(true);
    setErr("");
    try {
      const { buildDesignSvg } = await import("@/lib/svg-export");
      const s = (player?.size as Size) || size;
      const p = player ? { name: player.name, number: player.number } : { name: design.previewName, number: design.previewNumber };
      const blob = await buildDesignSvg(design, { size: s, player: p, rollWidthCm });
      const slug = `${design.teamName}-${p.name || "sample"}-${s}`.replace(/[^A-Za-z0-9_-]+/g, "-").replace(/-+/g, "-");
      downloadBlob(blob, `${slug}.svg`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Export failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <details className="group relative">
      <summary className={`${btn} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
        Export SVG
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#111827" strokeWidth="2.5" aria-hidden="true" className="transition-transform group-open:rotate-180"><path d="m6 15 6-6 6 6" /></svg>
      </summary>
      <div className="absolute bottom-full right-0 z-30 mb-2 flex w-72 max-sm:left-0 max-sm:right-auto flex-col gap-2.5 rounded-xl border border-line bg-white p-3.5 shadow-lg">
      <p className="m-0 text-[12.5px] text-gray-600">Every cut piece at real size (1 unit = 1 cm), artwork clipped to each piece. Opens in CorelDRAW, Illustrator or Inkscape.</p>
      <label className="text-[12.5px] font-semibold" htmlFor="svg-who">Player</label>
      <select id="svg-who" value={who} onChange={(e) => setWho(e.target.value)} className="h-10 rounded-lg border border-line bg-white px-2 text-sm">
        <option value="sample">Sample ({design.previewName} {design.previewNumber})</option>
        {design.roster.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name || "Player"} {r.number} · {r.size || "no size"}
          </option>
        ))}
      </select>
      {!player && (
        <>
          <label className="text-[12.5px] font-semibold" htmlFor="svg-size">Size</label>
          <select id="svg-size" value={size} onChange={(e) => setSize(e.target.value as Size)} className="h-10 rounded-lg border border-line bg-white px-2 text-sm">
            {SIZES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </>
      )}
      <button type="button" onClick={run} disabled={busy || (!!player && !player.size)} className="h-10 rounded-lg bg-ink text-sm font-semibold text-white disabled:opacity-50">
        {busy ? "Exporting…" : `Download SVG${player?.size ? ` · size ${player.size}` : ""}`}
      </button>
      {err && <span role="alert" className="text-[12.5px] text-red-700">{err}</span>}
      </div>
    </details>
  );
}

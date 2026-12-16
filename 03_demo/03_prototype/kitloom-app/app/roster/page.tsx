"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { KitLoomLogo, Steps } from "@/components/Brand";
import { PanelPreview } from "@/components/PanelPreview";
import { SIZES, rosterProblems, uid, type RosterEntry, type Size } from "@/lib/design";
import { useKitStore } from "@/lib/store";
import { useHydrated } from "@/lib/useHydrated";

function parseCsv(text: string): RosterEntry[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return [];
  const first = lines[0].toLowerCase();
  const rows = first.includes("name") ? lines.slice(1) : lines;
  return rows.map((l) => {
    const [name = "", number = "", size = "", phone = ""] = l.split(",").map((c) => c.trim());
    const s = size.toUpperCase() as Size;
    return {
      id: uid(),
      name: name.toUpperCase().slice(0, 14),
      number: number.replace(/\D/g, "").slice(0, 3),
      size: (SIZES as readonly string[]).includes(s) ? s : "",
      phone,
      paid: false,
    };
  });
}

export default function RosterPage() {
  const hydrated = useHydrated();
  const { design, addPlayer, updatePlayer, removePlayer, importRoster } = useKitStore();
  const [selected, setSelected] = useState<string | null>(null);

  const current = design.roster.find((r) => r.id === selected) ?? design.roster[0];
  const player = useMemo(
    () => ({ name: current?.name || design.previewName, number: current?.number || design.previewNumber }),
    [current?.name, current?.number, design.previewName, design.previewNumber],
  );

  if (!hydrated) return null;

  const sizes = SIZES.map((s) => ({ s, n: design.roster.filter((r) => r.size === s).length }));
  const missing = design.roster.filter((r) => !r.size).length;
  const problems = rosterProblems(design.roster);
  const paid = design.roster.filter((r) => r.paid).length;
  const link = typeof window !== "undefined" ? `${window.location.origin}/roster` : "/roster";

  return (
    <div className="min-h-screen bg-chalk">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-white px-5 py-3">
        <Link href="/" aria-label="KitLoom home"><KitLoomLogo /></Link>
        <Steps current={2} />
      </header>

      <div className="mx-auto flex max-w-[1320px] flex-wrap gap-7 px-6 py-8">
        <aside className="flex max-w-[360px] flex-[1_1_300px] flex-col gap-4">
          <div className="flex flex-col items-center gap-2 rounded-2xl bg-stage p-6">
            <PanelPreview spec={design} part="back" player={player} width={200} label={`Back of jersey for ${player.name}`} />
            <span className="text-[13px] text-gray-600">
              Back preview · {player.name || "—"}, No. {player.number || "—"}
            </span>
          </div>
          <div className="flex flex-col gap-3 rounded-xl border border-line bg-white p-4">
            <h2 className="m-0 text-base font-bold">Size summary</h2>
            <div className="grid grid-cols-4 gap-1.5 text-center">
              {sizes.map(({ s, n }) => (
                <div key={s} className="flex flex-col gap-0.5 rounded-lg bg-gray-100 py-2">
                  <span className="text-xs text-gray-600">{s}</span>
                  <span className="font-bold">{n}</span>
                </div>
              ))}
              <div className="flex flex-col gap-0.5 rounded-lg bg-amber-100 py-2">
                <span className="text-xs text-gray-700">No size</span>
                <span className="font-bold">{missing}</span>
              </div>
            </div>
            <span className="text-[13px] text-gray-600">
              {design.roster.length} players · {paid} paid
            </span>
          </div>
        </aside>

        <main className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="m-0 text-[28px] font-bold tracking-tight">Team roster</h1>
              <p className="mt-1.5 text-[15px] text-gray-600">
                {design.teamName} · {design.kitName} · {design.roster.length} players
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="flex h-11 cursor-pointer items-center rounded-lg border border-gray-300 bg-white px-4 text-sm font-medium">
                Import CSV
                <input
                  type="file"
                  accept=".csv,text/csv"
                  className="sr-only"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) importRoster(parseCsv(await f.text()));
                    e.target.value = "";
                  }}
                />
              </label>
              <button type="button" onClick={addPlayer} className="h-11 rounded-lg border border-gray-300 bg-white px-4 text-sm font-medium">
                + Add player
              </button>
              <Link href="/poster" className="flex h-11 items-center rounded-lg border border-gray-300 bg-white px-4 text-sm font-medium">
                Lineup poster
              </Link>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`Add your name, number and size for our ${design.teamName} kit: ${link}`)}`}
                target="_blank"
                rel="noreferrer"
                className="flex h-11 items-center rounded-lg bg-teal px-4 text-sm font-semibold text-white hover:bg-teal-dark"
              >
                Send size link on WhatsApp
              </a>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-line bg-white">
            <table className="w-full min-w-[720px] border-separate border-spacing-0 text-sm">
              <thead>
                <tr className="bg-gray-100 text-left text-xs uppercase tracking-wide text-gray-700">
                  <th scope="col" className="w-[30%] px-3.5 py-3 font-semibold">Name on jersey</th>
                  <th scope="col" className="w-[12%] px-3.5 py-3 font-semibold">Number</th>
                  <th scope="col" className="w-[14%] px-3.5 py-3 font-semibold">Size</th>
                  <th scope="col" className="w-[24%] px-3.5 py-3 font-semibold">Phone</th>
                  <th scope="col" className="w-[12%] px-3.5 py-3 font-semibold">Paid</th>
                  <th scope="col" className="w-[8%] px-3.5 py-3"><span className="sr-only">Remove</span></th>
                </tr>
              </thead>
              <tbody>
                {design.roster.map((r) => (
                  <tr key={r.id} onClick={() => setSelected(r.id)} className={current?.id === r.id ? "bg-teal-soft/60" : ""}>
                    <td className="border-t border-line px-2 py-1.5">
                      <input aria-label="Name" value={r.name} maxLength={14} onFocus={() => setSelected(r.id)} onChange={(e) => updatePlayer(r.id, { name: e.target.value.toUpperCase() })} className="w-full rounded px-1.5 py-2 font-semibold" placeholder="NAME" />
                    </td>
                    <td className="border-t border-line px-2 py-1.5">
                      <input aria-label="Number" value={r.number} maxLength={3} inputMode="numeric" onFocus={() => setSelected(r.id)} onChange={(e) => updatePlayer(r.id, { number: e.target.value.replace(/\D/g, "") })} className="w-16 rounded px-1.5 py-2" placeholder="00" />
                    </td>
                    <td className="border-t border-line px-2 py-1.5">
                      <select aria-label="Size" value={r.size} onChange={(e) => updatePlayer(r.id, { size: e.target.value as Size | "" })} className="rounded px-1.5 py-2">
                        <option value="">—</option>
                        {SIZES.map((s) => <option key={s}>{s}</option>)}
                      </select>
                    </td>
                    <td className="border-t border-line px-2 py-1.5">
                      <input aria-label="Phone" value={r.phone} inputMode="tel" onChange={(e) => updatePlayer(r.id, { phone: e.target.value })} className="w-full rounded px-1.5 py-2" placeholder="+91" />
                    </td>
                    <td className="border-t border-line px-3.5 py-1.5">
                      <label className="flex items-center gap-2">
                        <input type="checkbox" checked={r.paid} onChange={(e) => updatePlayer(r.id, { paid: e.target.checked })} className="h-4 w-4 accent-teal" />
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${r.paid ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-900"}`}>
                          {r.paid ? "Paid" : "Pending"}
                        </span>
                      </label>
                    </td>
                    <td className="border-t border-line px-2 py-1.5 text-right">
                      <button type="button" aria-label={`Remove ${r.name || "player"}`} onClick={() => removePlayer(r.id)} className="h-9 w-9 rounded-lg text-gray-500 hover:bg-red-50 hover:text-red-700">✕</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="m-0 text-xs text-gray-600">CSV columns: name, number, size, phone</p>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white px-5 py-4">
            {problems.length ? (
              <ul className="m-0 list-disc pl-5 text-sm text-amber-900">
                {problems.map((p) => <li key={p}>{p}</li>)}
              </ul>
            ) : (
              <span className="text-sm text-gray-700">All players have a size and a unique number.</span>
            )}
            <Link href="/approve" className="rounded-full bg-thread px-7 py-3.5 text-base font-semibold text-ink hover:brightness-95">
              Send for captain approval
            </Link>
          </div>
        </main>
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";
import { KitLoomLogo } from "@/components/Brand";
import { PRODUCTS } from "@/lib/design";
import { useFactory } from "@/lib/factory";
import { usePrefs } from "@/lib/prefs";
import { buildPrintZip, downloadBlob } from "@/lib/print-zip";
import { useKitStore, type Order } from "@/lib/store";
import { useHydrated } from "@/lib/useHydrated";

const STATUS: Record<Order["status"], { label: string; cls: string }> = {
  ready: { label: "Ready to print", cls: "bg-green-100 text-green-800" },
  printing: { label: "Printing", cls: "bg-blue-100 text-blue-800" },
  dispatched: { label: "Dispatched", cls: "bg-gray-100 text-gray-700" },
  review: { label: "Needs review", cls: "bg-red-100 text-red-800" },
};

const MENU = [
  { label: "Orders", href: "/factory" },
  { label: "Cutting plan (current design)", href: "/factory/nest" },
  { label: "Prices, colours & branding", href: "/factory/settings" },
  { label: "Designer on my website", href: "/design" },
  { label: "How to", href: "/how-to#factory-setup" },
];

export default function FactoryPage() {
  const hydrated = useHydrated();
  const { orders, setOrderStatus } = useKitStore();
  const factory = useFactory((s) => s.settings);
  const quality = usePrefs((s) => s.prefs.printQuality);
  const [filter, setFilter] = useState<Order["status"] | "all">("all");
  const [busy, setBusy] = useState<Record<string, string>>({});

  if (!hydrated) return null;

  const shown = filter === "all" ? orders : orders.filter((o) => o.status === filter);
  const jerseys = orders.filter((o) => o.status !== "dispatched").reduce((n, o) => n + o.qty, 0);

  async function download(o: Order) {
    setBusy((b) => ({ ...b, [o.id]: "Preparing…" }));
    const blob = await buildPrintZip(o.design, o.code, quality, (d, t) => setBusy((b) => ({ ...b, [o.id]: `Rendering ${d}/${t}…` })));
    downloadBlob(blob, `${o.code}_${o.design.teamName.replace(/\W+/g, "-")}_print.zip`);
    setBusy((b) => {
      const n = { ...b };
      delete n[o.id];
      return n;
    });
  }

  return (
    <div className="flex min-h-screen flex-wrap bg-chalk">
      <nav aria-label="Factory menu" className="flex max-w-[248px] flex-[1_1_220px] flex-col gap-1 bg-ink px-3.5 py-5 text-white">
        <Link href="/" className="px-2 pb-4" aria-label="KitLoom home"><KitLoomLogo light /></Link>
        <span className="px-2.5 pb-1.5 text-[11.5px] uppercase tracking-wide text-gray-400">{factory.name}</span>
        {MENU.map((m, i) => (
          <Link
            key={m.label}
            href={m.href}
            aria-current={i === 0 ? "page" : undefined}
            className={`rounded-lg px-3 py-3 text-sm ${i === 0 ? "bg-gray-800 font-semibold shadow-[inset_3px_0_0_#FF6B2C]" : "text-gray-300 hover:bg-gray-800"}`}
          >
            {m.label}
          </Link>
        ))}
      </nav>

      <main className="flex min-w-0 flex-[999_1_640px] flex-col gap-6 px-7 py-7">
        <div>
          <h1 className="m-0 text-[28px] font-bold tracking-tight">Orders</h1>
          <p className="mt-1.5 text-[15px] text-gray-600">Approved designs arrive here with print files ready.</p>
        </div>

        <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3.5">
          {[
            ["New, awaiting print", orders.filter((o) => o.status === "ready").length],
            ["Jerseys in progress", jerseys],
            ["Needs review", orders.filter((o) => o.status === "review").length],
            ["Dispatched", orders.filter((o) => o.status === "dispatched").length],
          ].map(([k, v]) => (
            <div key={k} className="flex flex-col gap-1.5 rounded-xl border border-line bg-white p-4">
              <span className="text-[13px] text-gray-600">{k}</span>
              <span className="font-display text-[30px] font-extrabold">{v}</span>
            </div>
          ))}
        </div>

        <div role="group" aria-label="Filter orders" className="flex flex-wrap gap-2">
          {(["all", "ready", "printing", "review", "dispatched"] as const).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className={`min-h-9 rounded-full px-3.5 text-[13px] font-medium ${filter === f ? "border border-ink bg-ink text-white" : "border border-gray-300 bg-white"}`}
            >
              {f === "all" ? "All" : STATUS[f].label}
            </button>
          ))}
        </div>

        {orders.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center">
            <p className="m-0 font-semibold">No orders yet</p>
            <p className="mt-1 text-sm text-gray-600">Design a kit, fill the roster and approve it to see an order arrive here.</p>
            <Link href="/design" className="mt-4 inline-block rounded-full bg-thread px-6 py-3 font-semibold text-ink">Open the designer</Link>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-line bg-white">
            <table className="w-full min-w-[860px] border-separate border-spacing-0 text-sm">
              <thead>
                <tr className="bg-gray-100 text-left text-xs uppercase tracking-wide text-gray-700">
                  <th scope="col" className="w-[24%] px-3.5 py-3 font-semibold">Team / order</th>
                  <th scope="col" className="w-[11%] px-3.5 py-3 font-semibold">Cut</th>
                  <th scope="col" className="w-[7%] px-3.5 py-3 font-semibold">Qty</th>
                  <th scope="col" className="w-[11%] px-3.5 py-3 font-semibold">Approved</th>
                  <th scope="col" className="w-[15%] px-3.5 py-3 font-semibold">Status</th>
                  <th scope="col" className="w-[32%] px-3.5 py-3 font-semibold">Print files</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((o) => {
                  const p = PRODUCTS.find((x) => x.id === o.design.productId) ?? PRODUCTS[0];
                  return (
                    <tr key={o.id}>
                      <th scope="row" className="border-t border-line px-3.5 py-3 text-left font-normal">
                        <span className="flex flex-col gap-0.5">
                          <span className="font-semibold">{o.design.teamName}</span>
                          <span className="text-xs text-gray-600">{o.code} · {o.design.kitName}</span>
                          {o.note && <span className="text-xs text-gray-600">Note: {o.note}</span>}
                        </span>
                      </th>
                      <td className="border-t border-line px-3.5 py-3">{p.sport}</td>
                      <td className="border-t border-line px-3.5 py-3">{o.qty}</td>
                      <td className="border-t border-line px-3.5 py-3">
                        {new Date(o.approvedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                      </td>
                      <td className="border-t border-line px-3.5 py-3">
                        <label className="sr-only" htmlFor={`st-${o.id}`}>Status for {o.code}</label>
                        <select
                          id={`st-${o.id}`}
                          value={o.status}
                          onChange={(e) => setOrderStatus(o.id, e.target.value as Order["status"])}
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS[o.status].cls}`}
                        >
                          {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                        </select>
                      </td>
                      <td className="border-t border-line px-3.5 py-3">
                        <div className="flex flex-wrap gap-1.5">
                        <Link
                          href={`/factory/nest?order=${o.id}`}
                          className="inline-flex min-h-9 items-center rounded-lg bg-teal px-3 text-[13px] font-semibold text-white hover:bg-teal-dark"
                        >
                          Cutting plan
                        </Link>
                        <button
                          type="button"
                          disabled={!!busy[o.id]}
                          onClick={() => download(o)}
                          className="min-h-9 rounded-lg border border-teal bg-white px-3 text-[13px] font-semibold text-teal-dark hover:bg-teal-soft disabled:opacity-60"
                        >
                          {busy[o.id] ?? `Download print ZIP`}
                        </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}

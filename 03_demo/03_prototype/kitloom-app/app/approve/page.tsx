"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { KitLoomLogo, Steps } from "@/components/Brand";
import { PanelPreview } from "@/components/PanelPreview";
import { PRODUCTS, SIZES, rosterProblems } from "@/lib/design";
import { deliveryRange, factoryPrice, useFactory } from "@/lib/factory";
import { useKitStore, type Order } from "@/lib/store";
import { useHydrated } from "@/lib/useHydrated";

export default function ApprovePage() {
  const hydrated = useHydrated();
  const { design, approve } = useKitStore();
  const factory = useFactory((s) => s.settings);
  const [note, setNote] = useState("");
  const [done, setDone] = useState<Order | null>(null);

  const front = useMemo(() => ({ name: "", number: design.previewNumber }), [design.previewNumber]);
  const back = useMemo(() => ({ name: design.previewName, number: design.previewNumber }), [design.previewName, design.previewNumber]);

  if (!hydrated) return null;

  const product = PRODUCTS.find((p) => p.id === design.productId) ?? PRODUCTS[0];
  const qty = design.roster.length;
  const price = factoryPrice(factory, qty);
  const total = price * qty;
  const gst = Math.round((total * factory.gstPercent) / 100);
  const belowMin = qty < factory.minOrder;
  const problems = rosterProblems(design.roster);
  const sizeLine = SIZES.map((s) => [s, design.roster.filter((r) => r.size === s).length] as const)
    .filter(([, n]) => n)
    .map(([s, n]) => `${s}${n}`)
    .join(" · ");

  return (
    <div className="min-h-screen bg-chalk">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-white px-5 py-3">
        <Link href="/" aria-label="KitLoom home"><KitLoomLogo /></Link>
        <Steps current={3} />
      </header>

      <main className="mx-auto flex max-w-[560px] flex-col gap-5 px-5 py-8">
        {done ? (
          <div className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-6">
            <span className="self-start rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-800">Approved</span>
            <h1 className="m-0 text-2xl font-bold">Order {done.code} sent to the factory</h1>
            <p className="m-0 text-[15px] text-gray-600">
              The factory now has the print files for {done.qty} jerseys. You&apos;ll get a WhatsApp update when printing starts.
            </p>
            <div className="flex flex-wrap gap-2">
              <Link href="/poster" className="rounded-full bg-thread px-6 py-3 font-semibold text-ink">
                Make the team lineup poster
              </Link>
              <Link href="/factory" className="rounded-full border border-gray-300 bg-white px-6 py-3 font-semibold">
                See it in the factory dashboard
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div>
              <h1 className="m-0 text-[26px] font-bold tracking-tight">Approve your team kit</h1>
              <p className="mt-1 text-[15px] text-gray-600">
                {design.teamName} · {design.kitName} · {qty} jerseys
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col items-center gap-1 rounded-2xl bg-stage p-3">
                <PanelPreview spec={design} part="front" player={front} width={180} label="Jersey front" />
                <span className="text-xs text-gray-600">Front</span>
              </div>
              <div className="flex flex-col items-center gap-1 rounded-2xl bg-stage p-3">
                <PanelPreview spec={design} part="back" player={back} width={180} label="Jersey back" />
                <span className="text-xs text-gray-600">Back</span>
              </div>
            </div>
            <Link href="/design" className="self-center px-2 py-1.5 text-sm font-semibold text-teal-dark">
              Open in 3D
            </Link>

            <dl className="m-0 rounded-xl border border-line bg-white px-4 py-1 text-sm">
              {[
                ["Jersey", `${product.sport} · ${product.cut}`],
                ["Players", String(qty)],
                ["Sizes", sizeLine || "—"],
                ["Fit", design.bodyType === "male" ? "Men's" : "Women's"],
                ["Price per piece", price ? `₹${price}` : "₹[set price]"],
                ["Total with GST", price ? `₹${(total + gst).toLocaleString("en-IN")} (incl. ₹${gst.toLocaleString("en-IN")} GST)` : "—"],
                ["Delivery", deliveryRange(factory)],
                ["Factory", `${factory.name}, ${factory.city}`],
              ].map(([k, v], i, arr) => (
                <div key={k} className={`flex justify-between gap-4 py-2.5 ${i < arr.length - 1 ? "border-b border-gray-100" : ""}`}>
                  <dt className="text-gray-600">{k}</dt>
                  <dd className="m-0 text-right font-semibold">{v}</dd>
                </div>
              ))}
            </dl>

            {belowMin && (
              <p role="alert" className="m-0 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
                {factory.name} needs at least {factory.minOrder} pieces per order.
              </p>
            )}
            {problems.length > 0 && (
              <div role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
                <p className="m-0 font-semibold">Fix these before approving:</p>
                <ul className="mb-0 mt-1 list-disc pl-5">
                  {problems.map((p) => <li key={p}>{p}</li>)}
                </ul>
                <Link href="/roster" className="mt-2 inline-block font-semibold">Back to roster</Link>
              </div>
            )}

            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              Note for the factory (optional)
              <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. need delivery before 10 Jan" className="resize-none rounded-lg border border-gray-300 p-3 text-sm font-normal" />
            </label>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                disabled={problems.length > 0 || qty === 0 || belowMin}
                onClick={() => setDone(approve(note))}
                className="rounded-full bg-thread py-4 text-base font-bold text-ink hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Approve and send to factory
              </button>
              <p className="m-0 text-center text-xs text-gray-600">UPI payment per player (Razorpay) is the next build step.</p>
              <Link href="/design" className="rounded-full border border-gray-300 bg-white py-3 text-center text-[15px] font-semibold">
                Request changes
              </Link>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

"use client";

import Link from "next/link";
import { KitLoomLogo } from "@/components/Brand";
import { PALETTE } from "@/lib/design";
import { DEFAULT_FACTORY, deliveryRange, factoryPrice, useFactory } from "@/lib/factory";
import { useHydrated } from "@/lib/useHydrated";

const field = "rounded-lg border border-gray-300 px-3 py-2.5 text-sm font-normal";

export default function FactorySettingsPage() {
  const hydrated = useHydrated();
  const { settings: s, save, reset } = useFactory();
  if (!hydrated) return null;

  return (
    <div className="min-h-screen bg-chalk">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-white px-5 py-3">
        <Link href="/" aria-label="KitLoom home"><KitLoomLogo /></Link>
        <Link href="/factory" className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium">Back to orders</Link>
      </header>

      <main className="mx-auto flex max-w-[880px] flex-col gap-6 px-5 py-8">
        <div>
          <h1 className="m-0 text-[28px] font-bold tracking-tight">Factory settings</h1>
          <p className="mt-1.5 text-[15px] text-gray-600">
            Teams see the designer under your name, with your prices, delivery time and the colours you can print. Changes apply straight away.
          </p>
        </div>

        <section className="flex flex-col gap-4 rounded-xl border border-line bg-white p-5">
          <h2 className="m-0 text-lg font-bold">Your brand</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4">
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              Factory name
              <input className={field} value={s.name} onChange={(e) => save({ name: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              City
              <input className={field} value={s.city} onChange={(e) => save({ city: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              WhatsApp number for orders
              <input className={field} inputMode="tel" placeholder="+91" value={s.whatsapp} onChange={(e) => save({ whatsapp: e.target.value })} />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex min-h-11 cursor-pointer items-center rounded-lg border border-gray-300 bg-white px-4 text-sm font-medium">
              {s.logoDataUrl ? "Change logo" : "Upload your logo"}
              <input
                type="file"
                accept="image/png,image/jpeg,image/svg+xml"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const r = new FileReader();
                  r.onload = () => save({ logoDataUrl: r.result as string });
                  r.readAsDataURL(f);
                }}
              />
            </label>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {s.logoDataUrl && <img src={s.logoDataUrl} alt="Factory logo" className="h-11 w-auto" />}
            <label className="flex items-center gap-2 text-[13px]">
              <input type="checkbox" className="h-4 w-4 accent-teal" checked={s.poweredBy} onChange={(e) => save({ poweredBy: e.target.checked })} />
              Show “Powered by KitLoom”
            </label>
          </div>
        </section>

        <section className="flex flex-col gap-4 rounded-xl border border-line bg-white p-5">
          <h2 className="m-0 text-lg font-bold">Prices and delivery</h2>
          <table className="w-full max-w-[520px] border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-gray-600">
                <th scope="col" className="w-1/2 pb-2 font-semibold">From quantity</th>
                <th scope="col" className="w-1/2 pb-2 font-semibold">Price per piece (₹, before GST)</th>
              </tr>
            </thead>
            <tbody>
              {s.priceTiers.map((t, i) => (
                <tr key={i}>
                  <td className="py-1 pr-3">
                    <input
                      aria-label={`Tier ${i + 1} minimum quantity`}
                      type="number"
                      min={1}
                      className={`${field} w-full`}
                      value={t.minQty}
                      onChange={(e) => save({ priceTiers: s.priceTiers.map((x, j) => (j === i ? { ...x, minQty: +e.target.value } : x)) })}
                    />
                  </td>
                  <td className="py-1">
                    <input
                      aria-label={`Tier ${i + 1} price per piece`}
                      type="number"
                      min={0}
                      className={`${field} w-full`}
                      value={t.perPiece}
                      onChange={(e) => save({ priceTiers: s.priceTiers.map((x, j) => (j === i ? { ...x, perPiece: +e.target.value } : x)) })}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-4">
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              GST %
              <input type="number" min={0} className={field} value={s.gstPercent} onChange={(e) => save({ gstPercent: +e.target.value })} />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              Minimum order (pieces)
              <input type="number" min={1} className={field} value={s.minOrder} onChange={(e) => save({ minOrder: +e.target.value })} />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              Delivery from (days)
              <input type="number" min={1} className={field} value={s.deliveryDays[0]} onChange={(e) => save({ deliveryDays: [+e.target.value, s.deliveryDays[1]] })} />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              Delivery to (days)
              <input type="number" min={1} className={field} value={s.deliveryDays[1]} onChange={(e) => save({ deliveryDays: [s.deliveryDays[0], +e.target.value] })} />
            </label>
          </div>
          <p className="m-0 text-[13px] text-gray-600">
            Teams see: 15 pieces at {factoryPrice(s, 15) ? `₹${factoryPrice(s, 15)}` : "₹[set price]"} each, delivered {deliveryRange(s)}.
          </p>
        </section>

        <section className="flex flex-col gap-4 rounded-xl border border-line bg-white p-5">
          <h2 className="m-0 text-lg font-bold">Fabric and printing</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4">
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              Roll width (cm)
              <input type="number" min={40} max={330} className={field} value={s.rollWidthCm} onChange={(e) => save({ rollWidthCm: +e.target.value })} />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              Fabric cost (₹ per metre)
              <input type="number" min={0} className={field} value={s.fabricPerMetre} onChange={(e) => save({ fabricPerMetre: +e.target.value })} />
            </label>
          </div>
          <p className="m-0 text-[13px] text-gray-600">Used to nest every order&apos;s pieces on your roll and work out metres and fabric cost.</p>
        </section>

        <section className="flex flex-col gap-4 rounded-xl border border-line bg-white p-5">
          <h2 className="m-0 text-lg font-bold">Colours you can print</h2>
          <p className="m-0 text-[13px] text-gray-600">Teams pick from these. Untick any colour your printer and fabric can&apos;t match.</p>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2">
            {PALETTE.map((c) => {
              const on = s.palette.includes(c.hex);
              return (
                <label key={c.hex} className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-line px-3 text-sm">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-teal"
                    checked={on}
                    onChange={() => save({ palette: on ? s.palette.filter((h) => h !== c.hex) : [...s.palette, c.hex] })}
                  />
                  <span className="h-5 w-5 rounded-full border border-gray-300" style={{ background: c.hex }} />
                  {c.name}
                </label>
              );
            })}
          </div>
        </section>

        <div className="flex flex-wrap justify-between gap-3">
          <button type="button" onClick={reset} className="min-h-11 rounded-lg px-4 text-sm font-medium text-red-700 hover:bg-red-50">
            Reset to defaults
          </button>
          <Link href="/design" className="rounded-full bg-thread px-6 py-3 font-semibold text-ink">
            See the designer as teams see it
          </Link>
        </div>
        <p className="m-0 text-xs text-gray-500">Defaults: {DEFAULT_FACTORY.name}, {DEFAULT_FACTORY.city}. Settings are stored in this browser until the database is connected.</p>
      </main>
    </div>
  );
}

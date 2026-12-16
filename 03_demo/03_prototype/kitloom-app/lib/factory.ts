"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { PALETTE } from "./design";

/**
 * Factory (tenant) settings. KitLoom is sold to manufacturers, and each one shows the designer
 * under its own name, with its own prices, delivery time and printable colours.
 * In production this is a Tenant row in Postgres, picked by the custom domain.
 */
export type PriceTier = { minQty: number; perPiece: number };

export type FactorySettings = {
  name: string;
  city: string;
  whatsapp: string;
  logoDataUrl: string | null;
  accent: string;
  priceTiers: PriceTier[];
  gstPercent: number;
  deliveryDays: [number, number];
  minOrder: number;
  palette: string[]; // hex values the factory can print reliably
  poweredBy: boolean;
  rollWidthCm: number; // width of the fabric / transfer paper roll
  fabricPerMetre: number; // ₹ per running metre, for costing
};

export const DEFAULT_FACTORY: FactorySettings = {
  name: "Demo Sportswear",
  city: "Tiruppur",
  whatsapp: "",
  logoDataUrl: null,
  accent: "#0E7C7B",
  priceTiers: [
    { minQty: 1, perPiece: 0 },
    { minQty: 10, perPiece: 0 },
    { minQty: 25, perPiece: 0 },
  ],
  gstPercent: 5,
  deliveryDays: [7, 10],
  minOrder: 1,
  palette: PALETTE.map((p) => p.hex),
  poweredBy: true,
  rollWidthCm: 160,
  fabricPerMetre: 0,
};

type FactoryStore = {
  settings: FactorySettings;
  save: (patch: Partial<FactorySettings>) => void;
  reset: () => void;
};

export const useFactory = create<FactoryStore>()(
  persist(
    (set, get) => ({
      settings: DEFAULT_FACTORY,
      save: (patch) => set({ settings: { ...get().settings, ...patch } }),
      reset: () => set({ settings: DEFAULT_FACTORY }),
    }),
    {
      name: "kitloom-factory",
      version: 2,
      // add new fields to settings saved by older versions
      migrate: (state) => {
        const s = state as { settings?: Partial<FactorySettings> };
        return { settings: { ...DEFAULT_FACTORY, ...(s?.settings ?? {}) } } as FactoryStore;
      },
    },
  ),
);

export function factoryPrice(s: FactorySettings, qty: number) {
  const tiers = [...s.priceTiers].sort((a, b) => a.minQty - b.minQty);
  const tier = [...tiers].reverse().find((t) => qty >= t.minQty) ?? tiers[0];
  return tier?.perPiece ?? 0;
}

export function deliveryRange(s: FactorySettings, from = new Date()) {
  const fmt = (d: number) => {
    const x = new Date(from);
    x.setDate(x.getDate() + d);
    return x.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  };
  return `${fmt(s.deliveryDays[0])} – ${fmt(s.deliveryDays[1])}`;
}

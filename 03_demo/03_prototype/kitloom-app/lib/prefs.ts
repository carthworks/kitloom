"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { BodyType } from "./design";

/** Personal preferences for the designer, kept in this browser. */
export type Prefs = {
  defaultFit: BodyType;
  venueBackground: boolean;
  showTips: boolean;
  mirrorPairs: boolean;
  printQuality: 1 | 2 | 3; // multiplier on panel size for print ZIPs
};

export const DEFAULT_PREFS: Prefs = {
  defaultFit: "male",
  venueBackground: true,
  showTips: true,
  mirrorPairs: true,
  printQuality: 2,
};

type PrefsStore = { prefs: Prefs; setPrefs: (p: Partial<Prefs>) => void; resetPrefs: () => void };

export const usePrefs = create<PrefsStore>()(
  persist(
    (set, get) => ({
      prefs: DEFAULT_PREFS,
      setPrefs: (p) => set({ prefs: { ...get().prefs, ...p } }),
      resetPrefs: () => set({ prefs: DEFAULT_PREFS }),
    }),
    { name: "kitloom-prefs", version: 1 },
  ),
);

"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { BodyType } from "./design";

/** Personal preferences for the designer, kept in this browser. */
export type Prefs = {
  defaultFit: BodyType;
  venueBackground: boolean;
  /** Show the standard print zones (chest logo, numbers, name, sleeve patches) on the 3D shirt. */
  placementGuides: boolean;
  showTips: boolean;
  mirrorPairs: boolean;
  printQuality: 1 | 2 | 3; // multiplier on panel size for print ZIPs
};

export const DEFAULT_PREFS: Prefs = {
  defaultFit: "male",
  venueBackground: true,
  placementGuides: false,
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
    {
      name: "kitloom-prefs",
      version: 1,
      // add new preferences to settings saved by earlier versions
      merge: (saved, current) => ({ ...current, prefs: { ...DEFAULT_PREFS, ...((saved as { prefs?: Partial<Prefs> })?.prefs ?? {}) } }),
    },
  ),
);

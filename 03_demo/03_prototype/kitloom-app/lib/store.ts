"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { PART_PAIR, defaultDesign, uid, type DesignSpec, type PartId, type PartSpec, type RosterEntry } from "./design";

export type Order = {
  id: string;
  code: string;
  design: DesignSpec;
  qty: number;
  approvedAt: string;
  status: "ready" | "printing" | "dispatched" | "review";
  note: string;
};

type HistoryState = { past: DesignSpec[]; future: DesignSpec[] };

type Store = {
  design: DesignSpec;
  history: HistoryState;
  orders: Order[];
  savedAt: number | null;
  // design edits
  update: (patch: Partial<DesignSpec>) => void;
  /** Changes a part's fill; with mirror, the matching sleeve or side panel changes too. */
  updatePart: (part: PartId, patch: Partial<Omit<PartSpec, "objects">>, mirror?: boolean) => void;
  /** Saves a part's Fabric.js artwork. Skips history if nothing changed. */
  setPartObjects: (part: PartId, objects: unknown[]) => void;
  undo: () => void;
  redo: () => void;
  reset: () => void;
  markSaved: () => void;
  // roster
  addPlayer: () => void;
  updatePlayer: (id: string, patch: Partial<RosterEntry>) => void;
  removePlayer: (id: string) => void;
  importRoster: (rows: RosterEntry[]) => void;
  // orders
  approve: (note: string) => Order;
  setOrderStatus: (id: string, status: Order["status"]) => void;
};

const MAX_HISTORY = 50;

export const useKitStore = create<Store>()(
  persist(
    (set, get) => {
      const commit = (next: DesignSpec) => {
        const { design, history } = get();
        set({
          design: next,
          history: { past: [...history.past, design].slice(-MAX_HISTORY), future: [] },
        });
      };

      return {
        design: defaultDesign(),
        history: { past: [], future: [] },
        orders: [],
        savedAt: null,

        update: (patch) => commit({ ...get().design, ...patch }),
        updatePart: (part, patch, mirror = false) => {
          const d = get().design;
          const parts = { ...d.parts, [part]: { ...d.parts[part], ...patch } };
          const pair = PART_PAIR[part];
          if (mirror && pair) parts[pair] = { ...d.parts[pair], ...patch };
          commit({ ...d, parts });
        },
        setPartObjects: (part, objects) => {
          const d = get().design;
          if (JSON.stringify(d.parts[part].objects) === JSON.stringify(objects)) return;
          commit({ ...d, parts: { ...d.parts, [part]: { ...d.parts[part], objects } } });
        },
        undo: () => {
          const { design, history } = get();
          const prev = history.past.at(-1);
          if (!prev) return;
          set({ design: prev, history: { past: history.past.slice(0, -1), future: [design, ...history.future] } });
        },
        redo: () => {
          const { design, history } = get();
          const next = history.future[0];
          if (!next) return;
          set({ design: next, history: { past: [...history.past, design], future: history.future.slice(1) } });
        },
        reset: () => set({ design: defaultDesign(), history: { past: [], future: [] } }),
        markSaved: () => set({ savedAt: Date.now() }),

        addPlayer: () => {
          const d = get().design;
          commit({ ...d, roster: [...d.roster, { id: uid(), name: "", number: "", size: "", phone: "", paid: false }] });
        },
        updatePlayer: (id, patch) => {
          const d = get().design;
          commit({ ...d, roster: d.roster.map((r) => (r.id === id ? { ...r, ...patch } : r)) });
        },
        removePlayer: (id) => {
          const d = get().design;
          commit({ ...d, roster: d.roster.filter((r) => r.id !== id) });
        },
        importRoster: (rows) => {
          const d = get().design;
          commit({ ...d, roster: [...d.roster, ...rows] });
        },

        approve: (note) => {
          const d = { ...get().design, status: "approved" as const };
          const n = get().orders.length + 1042;
          const order: Order = {
            id: uid(),
            code: `KL-${n}`,
            design: d,
            qty: d.roster.length,
            approvedAt: new Date().toISOString(),
            status: "ready",
            note,
          };
          set({ design: d, orders: [order, ...get().orders] });
          return order;
        },
        setOrderStatus: (id, status) =>
          set({ orders: get().orders.map((o) => (o.id === id ? { ...o, status } : o)) }),
      };
    },
    {
      name: "kitloom",
      version: 2,
      // v1 designs had no body parts; start fresh rather than guess
      migrate: () => ({ design: defaultDesign(), orders: [] }),
      partialize: (s) => ({ design: s.design, orders: s.orders }),
      storage: createJSONStorage(() => ({
        getItem: (k) => localStorage.getItem(k),
        setItem: (k, v) => {
          try {
            localStorage.setItem(k, v);
          } catch {
            // Large images can exceed browser storage; the design still works in this session.
            console.warn("KitLoom: browser storage is full. Use smaller images, or connect the database.");
          }
        },
        removeItem: (k) => localStorage.removeItem(k),
      })),
    },
  ),
);

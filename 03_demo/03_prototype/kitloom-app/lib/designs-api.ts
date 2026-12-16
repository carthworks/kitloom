"use client";

import type { DesignSpec } from "./design";

/** Browser side of the design backend (app/api/designs). */
export type DesignSummary = { id: string; teamName: string; kitName: string; productId: string; status: string; savedAt: string };

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const msg = await res.json().then((b: { error?: string }) => b.error, () => null);
    throw new Error(msg ?? `Server error ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const saveDesign = (design: DesignSpec) =>
  fetch("/api/designs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(design) }).then((r) => json<{ id: string; savedAt: string }>(r));

export const listDesigns = () => fetch("/api/designs", { cache: "no-store" }).then((r) => json<{ designs: DesignSummary[] }>(r)).then((b) => b.designs);

export const fetchDesign = (id: string) =>
  fetch(`/api/designs/${encodeURIComponent(id)}`, { cache: "no-store" }).then((r) => json<{ design: DesignSpec; savedAt: string }>(r));

export const removeDesign = (id: string) =>
  fetch(`/api/designs/${encodeURIComponent(id)}`, { method: "DELETE" }).then((r) => {
    if (!r.ok && r.status !== 204) throw new Error(`Server error ${r.status}`);
  });

import { promises as fs } from "node:fs";
import path from "node:path";
import { DesignSpecSchema, type DesignSpec } from "@/lib/design";

/**
 * Design storage for the backend: one JSON file per design in KITLOOM_DATA_DIR (default ./.data/designs).
 * Simple and dependency-free for a single factory; swap these four functions for a database
 * (Postgres, Supabase, etc.) when several factories share one deployment.
 */
const DIR = path.join(process.env.KITLOOM_DATA_DIR ?? path.join(process.cwd(), ".data"), "designs");
const ID = /^[A-Za-z0-9_-]{1,64}$/;

export type SavedDesign = { design: DesignSpec; savedAt: string };
export type DesignSummary = { id: string; teamName: string; kitName: string; productId: string; status: string; savedAt: string };

export const validId = (id: string) => ID.test(id);
const file = (id: string) => path.join(DIR, `${id}.json`);

export async function listDesigns(): Promise<DesignSummary[]> {
  await fs.mkdir(DIR, { recursive: true });
  const names = (await fs.readdir(DIR)).filter((n) => n.endsWith(".json"));
  const out: DesignSummary[] = [];
  for (const n of names) {
    try {
      const { design, savedAt } = JSON.parse(await fs.readFile(path.join(DIR, n), "utf8")) as SavedDesign;
      out.push({ id: design.id, teamName: design.teamName, kitName: design.kitName, productId: design.productId, status: design.status, savedAt });
    } catch {
      // skip unreadable files
    }
  }
  return out.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

export async function readDesign(id: string): Promise<SavedDesign | null> {
  if (!validId(id)) return null;
  try {
    return JSON.parse(await fs.readFile(file(id), "utf8")) as SavedDesign;
  } catch {
    return null;
  }
}

/** Validates and saves a design; returns the stored copy. Throws with a readable message if invalid. */
export async function writeDesign(input: unknown): Promise<SavedDesign> {
  const parsed = DesignSpecSchema.safeParse(input);
  if (!parsed.success) throw new Error(`Invalid design: ${parsed.error.issues.slice(0, 3).map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`);
  const design = parsed.data;
  if (!validId(design.id)) throw new Error("Invalid design id");
  await fs.mkdir(DIR, { recursive: true });
  const saved: SavedDesign = { design, savedAt: new Date().toISOString() };
  const tmp = `${file(design.id)}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(saved));
  await fs.rename(tmp, file(design.id)); // atomic replace
  return saved;
}

export async function deleteDesign(id: string) {
  if (!validId(id)) return false;
  try {
    await fs.unlink(file(id));
    return true;
  } catch {
    return false;
  }
}

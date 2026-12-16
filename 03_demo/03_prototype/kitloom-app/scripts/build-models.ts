/**
 * Builds KitLoom's jersey models into encrypted .nds files (public/models) and the cut-piece
 * data the app needs (lib/generated/garment-data.json). The model generator (lib/body.ts) runs
 * only here, at build time; it is never shipped to the browser.
 *
 *   npm run models                       (uses NEXT_PUBLIC_KITLOOM_MODEL_KEY from .env.local, if set)
 *
 * Re-run after changing lib/body.ts or the model key.
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { armpitV, buildGarment, partOutline, type NeckStyle, type SleeveStyle } from "../lib/body";
import { BODY_TYPES, PART_IDS } from "../lib/design";
import { encodeNDS } from "../lib/nds";
import { buildCap, type CapClosure } from "../lib/cap-model";

const root = join(__dirname, "..");

function modelKey() {
  if (process.env.NEXT_PUBLIC_KITLOOM_MODEL_KEY) return process.env.NEXT_PUBLIC_KITLOOM_MODEL_KEY;
  for (const f of [".env.local", ".env"]) {
    const p = join(root, f);
    if (!existsSync(p)) continue;
    const m = readFileSync(p, "utf8").match(/^NEXT_PUBLIC_KITLOOM_MODEL_KEY\s*=\s*"?([^"\n]+)"?/m);
    if (m) return m[1].trim();
  }
  return "kitloom-dev-key";
}

async function main() {
  const key = modelKey();
  const outDir = join(root, "public", "models");
  mkdirSync(outDir, { recursive: true });
  const collars: NeckStyle[] = ["round", "v", "polo", "mandarin"];
  const sleeves: SleeveStyle[] = ["short", "cap", "sleeveless"];
  let total = 0;
  for (const type of BODY_TYPES) {
    for (const sleeve of sleeves) {
      for (const collar of collars) {
        const t0 = Date.now();
        const geos = buildGarment(type, collar, sleeve);
        // sleeveless models have no sleeve parts
        const indexed = Object.fromEntries(
          Object.entries(geos)
            .filter(([, g]) => g.attributes.position.count > 0)
            .map(([id, g]) => [id, mergeVertices(g, 1e-6)]),
        );
        const name = `${type}-${collar}-${sleeve}.nds`;
        const file = await encodeNDS(indexed, key, { type, collar, sleeve, built: new Date().toISOString() });
        writeFileSync(join(outDir, name), file);
        total += file.length;
        console.log(`${name}  ${(file.length / 1024).toFixed(0)} KB  (${Date.now() - t0} ms)`);
      }
    }
  }
  // headwear: the 6-panel cap
  for (const closure of ["snapback", "closed"] as CapClosure[]) {
    const geos = buildCap(closure);
    const parts = Object.fromEntries(Object.entries(geos).filter(([, g]) => (g.index?.count ?? 0) > 0));
    const file = await encodeNDS(parts, key, { product: "cap", closure, built: new Date().toISOString() });
    writeFileSync(join(outDir, `cap-${closure}.nds`), file);
    total += file.length;
    console.log(`cap-${closure}.nds  ${(file.length / 1024).toFixed(0)} KB`);
  }
  const data = Object.fromEntries(
    BODY_TYPES.map((type) => [
      type,
      Object.fromEntries(
        sleeves.map((sleeve) => [
          sleeve,
          {
            armpitV: armpitV(type, sleeve),
            outlines: Object.fromEntries(PART_IDS.map((p) => [p, partOutline(p, type, sleeve).map(([u, v]) => [+u.toFixed(5), +v.toFixed(5)])])),
          },
        ]),
      ),
    ]),
  );
  writeFileSync(join(root, "lib", "generated", "garment-data.json"), JSON.stringify(data));
  console.log(`done: ${(total / 1024 / 1024).toFixed(1)} MB of models, key ${key === "kitloom-dev-key" ? "(development key — set NEXT_PUBLIC_KITLOOM_MODEL_KEY per client)" : "(from environment)"}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

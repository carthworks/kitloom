import JSZip from "jszip";
import { SIZES, partsFor, type DesignSpec } from "./design";
import { renderPart } from "./overlays";

/**
 * Builds the factory's print package in the browser, one PNG per cut piece:
 *   front (per player if the number is on the front), back per player, sleeves, side panels, collar,
 *   plus roster.csv, sizes.txt and design.json.
 * The production version moves this to a server worker (skia-canvas, 300 DPI, ICC conversion).
 */
function toBlob(c: HTMLCanvasElement) {
  return new Promise<Blob>((resolve) => c.toBlob((b) => resolve(b!), "image/png"));
}

export async function buildPrintZip(spec: DesignSpec, code: string, multiplier = 2, onProgress?: (done: number, total: number) => void) {
  const zip = new JSZip();
  const players = spec.roster.length
    ? spec.roster
    : [{ id: "preview", name: spec.previewName, number: spec.previewNumber, size: "" as const, phone: "", paid: false }];
  const perPlayer = spec.frontNumber ? ["front", "back"] : ["back"];
  const shared = partsFor(spec.productId).filter((p) => !perPlayer.includes(p));
  const total = shared.length + players.length * perPlayer.length;
  let done = 0;

  for (const part of shared) {
    zip.file(`shared/${part}.png`, await toBlob(await renderPart(spec, part, { name: "", number: "" }, multiplier)));
    onProgress?.(++done, total);
  }
  for (const p of players) {
    const safe = `${p.number || "00"}_${(p.name || "player").replace(/[^A-Z0-9]+/gi, "-")}`;
    for (const part of perPlayer) {
      zip.file(`players/${safe}/${part}.png`, await toBlob(await renderPart(spec, part as "front" | "back", { name: p.name, number: p.number }, multiplier)));
      onProgress?.(++done, total);
    }
  }

  zip.file("roster.csv", ["name,number,size,phone,paid", ...players.map((p) => [p.name, p.number, p.size, p.phone, p.paid ? "yes" : "no"].join(","))].join("\n"));
  const sizes = SIZES.map((s) => `${s}: ${players.filter((p) => p.size === s).length}`).join("\n");
  zip.file(
    "sizes.txt",
    `${spec.teamName} — ${spec.kitName} (${code})\nFit: ${spec.bodyType === "male" ? "Men's" : "Women's"}\nTotal: ${players.length}\n\n${sizes}\nNo size: ${players.filter((p) => !p.size).length}\n`,
  );
  zip.file("design.json", JSON.stringify(spec, null, 2));
  return zip.generateAsync({ type: "blob" });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

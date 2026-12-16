"use client";

import { useRef, useState } from "react";
import { PALETTE, PART_LABEL, PART_PAIR, partsFor, PATTERN_IDS, type PartId, type PatternId } from "@/lib/design";
import { applyDescription, TEMPLATES, type KitTemplate } from "@/lib/describe";
import { useFactory } from "@/lib/factory";
import { usePrefs } from "@/lib/prefs";
import { useKitStore } from "@/lib/store";
import { FabricEditor } from "./FabricEditor";

export type ToolId = "design" | "colour" | "text" | "artwork" | "pattern" | "gradient" | "names";

export const PRIMARY_TOOLS: { id: ToolId; label: string }[] = [
  { id: "design", label: "Design" },
  { id: "colour", label: "Colors" },
  { id: "text", label: "Text" },
  { id: "artwork", label: "Logos" },
];

export const SECONDARY_TOOLS: { id: ToolId; label: string }[] = [
  { id: "pattern", label: "Pattern" },
  { id: "gradient", label: "Gradient" },
  { id: "names", label: "Names & #" },
];

export const TOOLS: { id: ToolId; label: string; glyph: string }[] = [
  { id: "design", label: "Design", glyph: "D" },
  { id: "colour", label: "Colors", glyph: "C" },
  { id: "text", label: "Text", glyph: "T" },
  { id: "artwork", label: "Logos", glyph: "L" },
  { id: "pattern", label: "Pattern", glyph: "P" },
  { id: "gradient", label: "Gradient", glyph: "G" },
  { id: "names", label: "Names", glyph: "#" },
];

/** Clean miniature jersey thumbnail matching the visual template grid style. */
function TemplateThumb({ t }: { t: KitTemplate }) {
  const { body, accent, sleeves, collar, motif } = t.preview;
  const clipId = `clip-${t.id}`;
  return (
    <svg
      viewBox="0 0 100 112"
      className="h-[82px] w-auto drop-shadow-[0_6px_8px_rgba(15,23,42,0.16)] transition-transform duration-150 group-hover:scale-[1.06]"
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clipId}>
          <path d="M27 14 L39 8 Q50 18 61 8 L73 14 L92 38 L80 49 L73 41 L73 102 Q50 106 27 102 L27 41 L20 49 L8 38 Z" />
        </clipPath>
        <linearGradient id={`shade-${t.id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#000" stopOpacity="0.16" />
          <stop offset="22%" stopColor="#fff" stopOpacity="0.08" />
          <stop offset="52%" stopColor="#fff" stopOpacity="0.12" />
          <stop offset="82%" stopColor="#000" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#000" stopOpacity="0.22" />
        </linearGradient>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        {/* Body base */}
        <rect x="0" y="0" width="100" height="112" fill={body} />

        {/* Sleeves */}
        <path d="M0 0 L28 14 L27 56 L0 56 Z" fill={sleeves} />
        <path d="M100 0 L72 14 L73 56 L100 56 Z" fill={sleeves} />

        {/* Template motif */}
        {motif === "sash" && <polygon points="22,68 78,18 78,34 22,84" fill={accent} />}
        {motif === "hoops" && (
          <>
            <rect x="25" y="34" width="50" height="13" fill={accent} />
            <rect x="25" y="60" width="50" height="13" fill={accent} />
            <rect x="25" y="86" width="50" height="10" fill={accent} />
          </>
        )}
        {motif === "stripe" && <rect x="33" y="10" width="11" height="96" fill={accent} />}
        {motif === "split" && <polygon points="25,62 75,34 75,106 25,106" fill={accent} opacity="0.92" />}
        {motif === "stripes" && (
          <>
            <rect x="33" y="10" width="10" height="96" fill={accent} />
            <rect x="57" y="10" width="10" height="96" fill={accent} />
          </>
        )}
        {motif === "pinstripes" && (
          <>
            {[28, 38, 48, 58, 68, 78, 88].map((y) => (
              <rect key={y} x="25" y={y} width="50" height="3" fill={accent} />
            ))}
          </>
        )}
        {motif === "chevron" && (
          <>
            <polygon points="25,30 50,48 75,30 75,40 50,58 25,40" fill={accent} />
            <polygon points="25,48 50,66 75,48 75,54 50,72 25,54" fill={accent} opacity="0.65" />
          </>
        )}
        {motif === "kolam" && (
          <>
            <polygon points="50,30 64,44 50,58 36,44" fill="none" stroke={accent} strokeWidth="2.5" />
            <polygon points="50,56 64,70 50,84 36,70" fill="none" stroke={accent} strokeWidth="2.5" />
          </>
        )}

        {/* Collar rib */}
        <path d="M36 8 Q50 22 64 8 L61 14 Q50 26 39 14 Z" fill={collar} />

        {/* Subtle 3D cloth lighting overlay */}
        <rect x="0" y="0" width="100" height="112" fill={`url(#shade-${t.id})`} />
      </g>
    </svg>
  );
}

const PATTERN_LABEL: Record<PatternId, string> = {
  solid: "Solid",
  stripes: "Stripes",
  hoops: "Hoops",
  chevron: "Chevron",
  topo: "Topo",
  halftone: "Halftone",
  kolam: "Kolam",
  custom: "Your pattern",
  gradient: "Gradient",
};

const PATTERN_SWATCH: Record<PatternId, string> = {
  solid: "#111827",
  stripes: "repeating-linear-gradient(135deg,#111827 0 6px,#fff 6px 12px)",
  hoops: "repeating-linear-gradient(0deg,#111827 0 6px,#fff 6px 14px)",
  chevron: "repeating-linear-gradient(60deg,#111827 0 5px,#fff 5px 14px)",
  topo: "repeating-radial-gradient(circle at 30% 40%,#111827 0 1px,#fff 1px 7px)",
  halftone: "radial-gradient(#111827 30%,transparent 32%) 0 0/9px 9px,#fff",
  kolam: "radial-gradient(circle,#111827 2px,transparent 3px) 0 0/12px 12px,#fff",
  custom: "repeating-conic-gradient(#d7dbe2 0 25%,#fff 0 50%) 0 0/12px 12px",
  gradient: "linear-gradient(180deg,#0E7C7B,#111827)",
};

/** Reads an uploaded pattern tile, scaled down so the design stays light (max 384 px). */
async function readTile(file: File): Promise<string> {
  const url = await new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = () => rej(r.error);
    r.readAsDataURL(file);
  });
  const img = new Image();
  img.src = url;
  await img.decode();
  const k = Math.min(1, 384 / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(img.naturalWidth * k));
  c.height = Math.max(1, Math.round(img.naturalHeight * k));
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/png");
}

function Segmented<T extends string>({ label, value, options, onPick }: { label: string; value: T; options: { id: T; label: string }[]; onPick: (v: T) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[13px] font-semibold">{label}</span>
      <div role="group" aria-label={label} className="flex rounded-lg border border-gray-300 bg-white p-0.5">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={value === o.id}
            onClick={() => onPick(o.id)}
            className={`h-9 flex-1 rounded-md px-2 text-[13px] font-medium ${value === o.id ? "bg-ink text-white" : "text-ink hover:bg-gray-50"}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function Heading({ title, hint }: { title: string; hint: string }) {
  return (
    <div>
      <h2 className="m-0 text-lg font-bold">{title}</h2>
      <p className="mt-1 text-[13px] text-gray-600">{hint}</p>
    </div>
  );
}

/** Part chips mirror the click-to-select on the 3D model. */
export function PartPicker({ part, setPart, mirror, setMirror }: { part: PartId; setPart: (p: PartId) => void; mirror: boolean; setMirror: (m: boolean) => void }) {
  const productId = useKitStore((s) => s.design.productId);
  const sleeve = useKitStore((s) => s.design.sleeve);
  return (
    <div className="flex flex-col gap-2">
      <div role="group" aria-label="Jersey part" className="flex flex-wrap gap-1.5">
        {partsFor({ productId, sleeve }).map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={part === id}
            onClick={() => setPart(id)}
            className={`min-h-9 rounded-full px-3 text-[12.5px] font-medium ${
              part === id ? "border border-ink bg-ink text-white" : "border border-gray-300 bg-white text-ink hover:bg-gray-50"
            }`}
          >
            {PART_LABEL[id]}
          </button>
        ))}
      </div>
      {PART_PAIR[part] && (
        <label className="flex items-center gap-2 text-[12.5px] text-gray-700">
          <input type="checkbox" checked={mirror} onChange={(e) => setMirror(e.target.checked)} className="h-4 w-4 accent-teal" />
          Apply to {PART_LABEL[PART_PAIR[part]!].toLowerCase()} too
        </label>
      )}
      {usePrefs.getState().prefs.showTips && <p className="m-0 text-[12px] text-gray-600">Tip: click any part of the 3D jersey to select it.</p>}
    </div>
  );
}

function Swatches({ value, onPick, label }: { value: string; onPick: (hex: string) => void; label: string }) {
  const allowed = useFactory((s) => s.settings.palette);
  const colours = PALETTE.filter((c) => allowed.includes(c.hex));
  return (
    <div className="flex flex-col gap-2.5">
      <span className="text-[13px] font-semibold">{label}</span>
      <div className="grid grid-cols-8 gap-2">
        {colours.map((c) => {
          const on = value.toLowerCase() === c.hex.toLowerCase();
          return (
            <button
              key={c.hex}
              type="button"
              title={c.name}
              aria-label={c.name}
              aria-pressed={on}
              onClick={() => onPick(c.hex)}
              className="aspect-square min-h-8 rounded-full"
              style={{ background: c.hex, border: on ? "3px solid #fff" : "1px solid #D1D5DB", boxShadow: on ? "0 0 0 2px #0E7C7B" : undefined }}
            />
          );
        })}
      </div>
      <label className="flex items-center gap-2 text-xs text-gray-600">
        Custom
        <input type="color" value={value} onChange={(e) => onPick(e.target.value.toUpperCase())} className="h-8 w-12 cursor-pointer" />
        <span>may print slightly differently from the factory palette</span>
      </label>
    </div>
  );
}

export function ToolPanel({
  tool,
  part,
  setPart,
  player,
}: {
  tool: ToolId;
  part: PartId;
  setPart: (p: PartId) => void;
  player: { name: string; number: string };
}) {
  const { design, update, updatePart, setPartObjects } = useKitStore();
  const tileInput = useRef<HTMLInputElement>(null);
  const [tileMsg, setTileMsg] = useState("");
  const [mirror, setMirror] = useState(usePrefs.getState().prefs.mirrorPairs);
  const [activeTemplate, setActiveTemplate] = useState<string | null>(null);
  const [describe, setDescribe] = useState("");
  const [describeMsg, setDescribeMsg] = useState("");
  const z = design.parts[part];
  const picker = <PartPicker part={part} setPart={setPart} mirror={mirror} setMirror={setMirror} />;

  switch (tool) {
    case "design":
      return (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-3 gap-x-2.5 gap-y-4">
            {TEMPLATES.map((t) => {
              const active = activeTemplate === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setActiveTemplate(t.id);
                    update(t.apply(design));
                  }}
                  className={`group flex flex-col items-center gap-1.5 rounded-xl p-2 transition-all ${
                    active ? "bg-teal-soft/70 ring-2 ring-ink" : "hover:bg-slate-50"
                  }`}
                >
                  <TemplateThumb t={t} />
                  <span className={`text-[13px] ${active ? "font-bold text-ink" : "font-medium text-slate-700"}`}>
                    {t.name}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="border-t border-line pt-4">
            <form
              className="flex flex-col gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const r = applyDescription(design, describe);
                update(r.spec);
                setDescribeMsg(r.summary);
              }}
            >
              <label htmlFor="describe" className="flex items-center gap-2 text-[13px] font-semibold">
                <span className="rounded bg-lime px-1.5 py-0.5 text-[11px] font-bold">AI</span> Describe your kit
              </label>
              <textarea
                id="describe"
                rows={2}
                value={describe}
                onChange={(e) => setDescribe(e.target.value)}
                placeholder="e.g. orange and navy with bold stripes"
                className="resize-none rounded-lg border border-gray-300 p-2.5 text-sm"
              />
              <button
                type="submit"
                className="min-h-10 rounded-lg bg-ink text-sm font-semibold text-white hover:bg-teal-dark"
              >
                Apply description
              </button>
              {describeMsg && (
                <p role="status" className="m-0 text-[12.5px] text-gray-600">
                  {describeMsg}
                </p>
              )}
            </form>
          </div>
        </div>
      );

    case "colour":
      return (
        <div className="flex flex-col gap-5">
          <Heading title="Colour" hint="Select a part, then its colour." />
          {picker}
          <Swatches label={`${PART_LABEL[part]} colour`} value={z.base} onPick={(hex) => updatePart(part, { base: hex }, mirror)} />
        </div>
      );

    case "pattern":
      return (
        <div className="flex flex-col gap-5">
          <Heading title="Pattern" hint="Select a part, then a pattern and its colour." />
          {picker}
          <div className="grid grid-cols-3 gap-2">
            {PATTERN_IDS.filter((p) => p !== "gradient").map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={z.pattern === p}
                onClick={() => (p === "custom" && !z.tile ? tileInput.current?.click() : updatePart(part, { pattern: p }, mirror))}
                className={`flex flex-col gap-1.5 rounded-lg bg-white p-1.5 ${z.pattern === p ? "border-2 border-teal" : "border-2 border-line"}`}
              >
                <span
                  className="flex h-12 items-center justify-center rounded-md text-[20px] text-gray-500"
                  style={p === "custom" && z.tile ? { backgroundImage: `url(${z.tile})`, backgroundSize: "24px" } : { background: PATTERN_SWATCH[p] }}
                >
                  {p === "custom" && !z.tile ? "+" : null}
                </span>
                <span className="text-[11.5px] text-gray-700">{PATTERN_LABEL[p]}</span>
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-1.5 rounded-lg border border-dashed border-gray-300 p-3">
            <span className="text-[13px] font-semibold">Your own pattern</span>
            <span className="text-[12.5px] text-gray-600">Upload a small repeating tile (PNG or JPG). Transparent areas show the part colour. Scale and angle apply to it.</span>
            <input
              ref={tileInput}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="text-[13px]"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                try {
                  const tile = await readTile(file);
                  updatePart(part, { pattern: "custom", tile }, mirror);
                  setTileMsg(`Pattern applied to ${PART_LABEL[part]}${mirror && PART_PAIR[part] ? " and its pair" : ""}.`);
                } catch {
                  setTileMsg("That image could not be read. Try a PNG or JPG.");
                }
              }}
            />
            {tileMsg && <span role="status" className="text-[12.5px] text-gray-600">{tileMsg}</span>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5 text-[13px] font-medium">
              Scale: {z.scale.toFixed(1)}
              <input type="range" min={0.5} max={5} step={0.1} value={z.scale} onChange={(e) => updatePart(part, { scale: +e.target.value }, mirror)} />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-medium">
              Angle: {z.angle}°
              <input type="range" min={0} max={180} step={5} value={z.angle} onChange={(e) => updatePart(part, { angle: +e.target.value }, mirror)} />
            </label>
          </div>
          {z.pattern !== "custom" && <Swatches label="Pattern colour" value={z.accent} onPick={(hex) => updatePart(part, { accent: hex }, mirror)} />}
        </div>
      );

    case "gradient": {
      const on = z.pattern === "gradient";
      const kit = on && z.gradientSpan === "kit";
      const bodyParts = partsFor(design).filter((p) => p !== "collar");
      // in whole-kit mode every body panel shares one gradient, so changes go to all of them
      const setG = (patch: Partial<typeof z>) => {
        if (kit) update({ parts: { ...design.parts, ...Object.fromEntries(bodyParts.map((p) => [p, { ...design.parts[p], ...patch }])) } });
        else updatePart(part, patch, mirror);
      };
      return (
        <div className="flex flex-col gap-5">
          <Heading title="Gradient" hint="Smooth blends of two or three colours, on one panel or flowing across the whole kit." />
          {!kit && picker}
          <button
            type="button"
            onClick={() => (on ? setG({ pattern: "solid", gradientSpan: "part" }) : updatePart(part, { pattern: "gradient" }, mirror))}
            className={`min-h-11 rounded-lg text-sm font-semibold ${on ? "bg-ink text-white" : "border border-gray-300 bg-white"}`}
          >
            {on ? "Gradient on · turn off" : "Turn gradient on"}
          </button>
          {on && (
            <>
              <Segmented
                label="Flow"
                value={kit ? "kit" : "part"}
                options={[
                  { id: "part", label: "This panel" },
                  { id: "kit", label: "Whole kit, seamless" },
                ]}
                onPick={(v) => {
                  if (v === "kit") {
                    const g = { pattern: "gradient" as const, base: z.base, mid: z.mid, accent: z.accent, gradientType: "linear" as const, gradientSpan: "kit" as const };
                    update({ parts: { ...design.parts, ...Object.fromEntries(bodyParts.map((p) => [p, { ...design.parts[p], ...g }])) } });
                  } else setG({ gradientSpan: "part" });
                }}
              />
              {kit ? (
                <p className="m-0 rounded-lg bg-slate-50 p-3 text-[12.5px] text-gray-700">
                  Runs from the collar down to the hem across front, back, side panels and sleeves, so the colours meet exactly at every seam.
                </p>
              ) : (
                <>
                  <Segmented
                    label="Style"
                    value={z.gradientType ?? "linear"}
                    options={[
                      { id: "linear", label: "Linear" },
                      { id: "radial", label: "Radial" },
                    ]}
                    onPick={(v) => setG({ gradientType: v })}
                  />
                  {(z.gradientType ?? "linear") === "linear" && (
                    <label className="flex flex-col gap-1.5 text-[13px] font-medium">
                      Direction: {z.angle}°
                      <input type="range" min={0} max={180} step={5} value={z.angle} onChange={(e) => setG({ angle: +e.target.value })} />
                    </label>
                  )}
                </>
              )}
            </>
          )}
          <Swatches label={on && z.gradientType === "radial" ? "Centre" : "From"} value={z.base} onPick={(hex) => setG({ base: hex })} />
          <label className="flex items-center gap-2 text-[13px] font-medium">
            <input type="checkbox" checked={!!z.mid} onChange={(e) => setG({ mid: e.target.checked ? z.base : undefined })} className="h-4 w-4 accent-teal" />
            Add a middle colour
          </label>
          {z.mid && <Swatches label="Middle" value={z.mid} onPick={(hex) => setG({ mid: hex })} />}
          <Swatches label={on && z.gradientType === "radial" ? "Edge" : "To"} value={z.accent} onPick={(hex) => setG({ accent: hex, pattern: "gradient" })} />
        </div>
      );
    }

    case "artwork":
      return (
        <div className="flex flex-col gap-5">
          <Heading title="Images, logos & text" hint="Place artwork on the selected part. It shows on the 3D jersey as you edit." />
          {picker}
          <FabricEditor spec={design} part={part} player={player} onObjects={setPartObjects} />
        </div>
      );

    case "names":
      return (
        <div className="flex flex-col gap-5">
          <Heading title="Names & numbers" hint="This is the preview player. Each player's own name and number come from the roster." />
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
            Name on back
            <input value={design.previewName} maxLength={14} onChange={(e) => update({ previewName: e.target.value.toUpperCase() })} className="rounded-lg border border-gray-300 px-3 py-2.5 text-sm font-normal" />
          </label>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
            Number
            <input value={design.previewNumber} maxLength={3} inputMode="numeric" onChange={(e) => update({ previewNumber: e.target.value.replace(/\D/g, "") })} className="rounded-lg border border-gray-300 px-3 py-2.5 text-sm font-normal" />
          </label>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
            Chest text
            <input value={design.chestText} maxLength={18} onChange={(e) => update({ chestText: e.target.value })} className="rounded-lg border border-gray-300 px-3 py-2.5 text-sm font-normal" />
          </label>
          <label className="flex items-center gap-2 text-[13px] font-medium">
            <input type="checkbox" checked={design.frontNumber} onChange={(e) => update({ frontNumber: e.target.checked })} className="h-4 w-4 accent-teal" />
            Show number on the front
          </label>
        </div>
      );

    case "text":
      return (
        <div className="flex flex-col gap-5">
          <Heading title="Text style" hint="Font and colours for names, numbers and chest text." />
          <div role="group" aria-label="Font" className="grid grid-cols-3 gap-2">
            {(["Sora", "Inter", "Impact"] as const).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={design.text.font === f}
                onClick={() => update({ text: { ...design.text, font: f } })}
                className={`min-h-11 rounded-lg text-base font-extrabold ${design.text.font === f ? "border-2 border-teal" : "border-2 border-line"}`}
                style={{ fontFamily: f === "Impact" ? "Impact, sans-serif" : f }}
              >
                23
              </button>
            ))}
          </div>
          <Swatches label="Fill" value={design.text.color} onPick={(hex) => update({ text: { ...design.text, color: hex } })} />
          <Swatches label="Outline" value={design.text.outline} onPick={(hex) => update({ text: { ...design.text, outline: hex } })} />
        </div>
      );
  }
}

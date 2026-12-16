"use client";

import { useState } from "react";
import { PALETTE, PATTERN_IDS, type PatternId, type ZoneId } from "@/lib/design";
import { applyDescription, TEMPLATES } from "@/lib/describe";
import { useKitStore } from "@/lib/store";

export type ToolId = "design" | "colour" | "pattern" | "gradient" | "number" | "name" | "text" | "logo";

export const TOOLS: { id: ToolId; label: string; glyph: string }[] = [
  { id: "design", label: "Design", glyph: "D" },
  { id: "colour", label: "Colour", glyph: "C" },
  { id: "pattern", label: "Pattern", glyph: "P" },
  { id: "gradient", label: "Gradient", glyph: "G" },
  { id: "number", label: "Number", glyph: "#" },
  { id: "name", label: "Name", glyph: "N" },
  { id: "text", label: "Text", glyph: "T" },
  { id: "logo", label: "Logo", glyph: "L" },
];

const ZONES: { id: ZoneId; label: string }[] = [
  { id: "body", label: "Body" },
  { id: "sleeves", label: "Sleeves" },
  { id: "collar", label: "Collar" },
  { id: "sidePanels", label: "Side panels" },
];

const PATTERN_LABEL: Record<PatternId, string> = {
  solid: "Solid",
  stripes: "Stripes",
  hoops: "Hoops",
  chevron: "Chevron",
  topo: "Topo",
  halftone: "Halftone",
  kolam: "Kolam",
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
  gradient: "linear-gradient(180deg,#0E7C7B,#111827)",
};

function Heading({ title, hint }: { title: string; hint: string }) {
  return (
    <div>
      <h2 className="m-0 text-lg font-bold">{title}</h2>
      <p className="mt-1 text-[13px] text-gray-600">{hint}</p>
    </div>
  );
}

function ZonePicker({ zone, setZone }: { zone: ZoneId; setZone: (z: ZoneId) => void }) {
  return (
    <div role="group" aria-label="Jersey area" className="flex flex-wrap gap-1.5">
      {ZONES.map((z) => (
        <button
          key={z.id}
          type="button"
          aria-pressed={zone === z.id}
          onClick={() => setZone(z.id)}
          className={`min-h-9 rounded-full px-3 text-[13px] font-medium ${
            zone === z.id ? "border border-ink bg-ink text-white" : "border border-gray-300 bg-white text-ink hover:bg-gray-50"
          }`}
        >
          {z.label}
        </button>
      ))}
    </div>
  );
}

function Swatches({ value, onPick, label }: { value: string; onPick: (hex: string) => void; label: string }) {
  return (
    <div className="flex flex-col gap-2.5">
      <span className="text-[13px] font-semibold">{label}</span>
      <div className="grid grid-cols-8 gap-2">
        {PALETTE.map((c) => {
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
              style={{
                background: c.hex,
                border: on ? "3px solid #fff" : "1px solid #D1D5DB",
                boxShadow: on ? "0 0 0 2px #0E7C7B" : undefined,
              }}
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

export function ToolPanel({ tool }: { tool: ToolId }) {
  const { design, update, updateZone } = useKitStore();
  const [zone, setZone] = useState<ZoneId>("body");
  const [describe, setDescribe] = useState("");
  const [describeMsg, setDescribeMsg] = useState("");
  const [logoMsg, setLogoMsg] = useState("");
  const z = design.zones[zone];

  switch (tool) {
    case "design":
      return (
        <div className="flex flex-col gap-5">
          <Heading title="Start from a design" hint="Pick a template or describe your kit in your own words." />
          <div className="grid grid-cols-2 gap-2">
            {TEMPLATES.map((t) => (
              <button
                key={t.name}
                type="button"
                onClick={() => update(t.apply(design))}
                className="min-h-11 rounded-lg border border-line bg-white px-3 py-2 text-left text-sm font-medium hover:border-teal"
              >
                {t.name}
              </button>
            ))}
          </div>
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
              rows={3}
              value={describe}
              onChange={(e) => setDescribe(e.target.value)}
              placeholder="e.g. maroon and gold with bold diagonal stripes"
              className="resize-none rounded-lg border border-gray-300 p-3 text-sm"
            />
            <button type="submit" className="min-h-11 rounded-lg bg-teal text-sm font-semibold text-white hover:bg-teal-dark">
              Apply
            </button>
            {describeMsg && <p role="status" className="m-0 text-[13px] text-gray-600">{describeMsg}</p>}
          </form>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
            Team name
            <input value={design.teamName} maxLength={24} onChange={(e) => update({ teamName: e.target.value })} className="rounded-lg border border-gray-300 px-3 py-2.5 text-sm font-normal" />
          </label>
        </div>
      );

    case "colour":
      return (
        <div className="flex flex-col gap-5">
          <Heading title="Colour" hint="Choose an area, then its colour." />
          <ZonePicker zone={zone} setZone={setZone} />
          <Swatches label="Base colour" value={z.base} onPick={(hex) => updateZone(zone, { base: hex })} />
        </div>
      );

    case "pattern":
      return (
        <div className="flex flex-col gap-5">
          <Heading title="Pattern" hint="Choose an area, then a pattern and its colours." />
          <ZonePicker zone={zone} setZone={setZone} />
          <div className="grid grid-cols-3 gap-2">
            {PATTERN_IDS.filter((p) => p !== "gradient").map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={z.pattern === p}
                onClick={() => updateZone(zone, { pattern: p })}
                className={`flex flex-col gap-1.5 rounded-lg bg-white p-1.5 ${z.pattern === p ? "border-2 border-teal" : "border-2 border-line"}`}
              >
                <span className="block h-14 rounded-md" style={{ background: PATTERN_SWATCH[p] }} />
                <span className="text-[11.5px] text-gray-700">{PATTERN_LABEL[p]}</span>
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5 text-[13px] font-medium">
              Scale: {z.scale.toFixed(1)}
              <input type="range" min={0.5} max={5} step={0.1} value={z.scale} onChange={(e) => updateZone(zone, { scale: +e.target.value })} />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-medium">
              Angle: {z.angle}°
              <input type="range" min={0} max={180} step={5} value={z.angle} onChange={(e) => updateZone(zone, { angle: +e.target.value })} />
            </label>
          </div>
          <Swatches label="Pattern colour" value={z.accent} onPick={(hex) => updateZone(zone, { accent: hex })} />
        </div>
      );

    case "gradient":
      return (
        <div className="flex flex-col gap-5">
          <Heading title="Gradient" hint="Blend from the base colour to a second colour." />
          <ZonePicker zone={zone} setZone={setZone} />
          <button
            type="button"
            onClick={() => updateZone(zone, { pattern: z.pattern === "gradient" ? "solid" : "gradient" })}
            className={`min-h-11 rounded-lg text-sm font-semibold ${z.pattern === "gradient" ? "bg-ink text-white" : "border border-gray-300 bg-white"}`}
          >
            {z.pattern === "gradient" ? "Gradient on · turn off" : "Turn gradient on"}
          </button>
          <label className="flex flex-col gap-1.5 text-[13px] font-medium">
            Direction: {z.angle}°
            <input type="range" min={0} max={180} step={5} value={z.angle} onChange={(e) => updateZone(zone, { angle: +e.target.value })} />
          </label>
          <Swatches label="From" value={z.base} onPick={(hex) => updateZone(zone, { base: hex })} />
          <Swatches label="To" value={z.accent} onPick={(hex) => updateZone(zone, { accent: hex, pattern: "gradient" })} />
        </div>
      );

    case "number":
    case "name":
      return (
        <div className="flex flex-col gap-5">
          <Heading
            title={tool === "number" ? "Number" : "Name"}
            hint="This is the preview player. Each player's own name and number come from the roster."
          />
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

    case "logo":
      return (
        <div className="flex flex-col gap-5">
          <Heading title="Logo" hint="PNG or JPG. Transparent PNGs print best." />
          <label className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-gray-300 bg-gray-50 p-4 text-center text-sm hover:border-teal">
            <span className="font-semibold">Upload logo</span>
            <span className="text-xs text-gray-600">Click to choose a file</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const dataUrl = await readAsDataUrl(file);
                const { width } = await imageSize(dataUrl);
                update({ logo: { dataUrl, x: 0.75, y: 0.22, scale: 0.22 } });
                setLogoMsg(logoDpiMessage(width, 0.22));
              }}
            />
          </label>
          {design.logo && (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={design.logo.dataUrl} alt="Uploaded logo" className="mx-auto max-h-24 rounded bg-[conic-gradient(#eee_25%,#fff_0_50%,#eee_0_75%,#fff_0)] bg-[length:12px_12px]" />
              {logoMsg && <p role="status" className="m-0 rounded-lg bg-amber-50 p-2.5 text-[13px] text-amber-900">{logoMsg}</p>}
              <button
                type="button"
                onClick={async () => update({ logo: { ...design.logo!, dataUrl: await removeWhite(design.logo!.dataUrl) } })}
                className="min-h-11 rounded-lg border border-gray-300 bg-white text-sm font-medium hover:bg-gray-50"
              >
                Remove white background
              </button>
              {(["x", "y", "scale"] as const).map((k) => (
                <label key={k} className="flex flex-col gap-1.5 text-[13px] font-medium">
                  {k === "x" ? "Left ↔ right" : k === "y" ? "Up ↕ down" : "Size"}
                  <input
                    type="range"
                    min={k === "scale" ? 0.05 : 0}
                    max={k === "scale" ? 0.6 : 1}
                    step={0.01}
                    value={design.logo![k]}
                    onChange={async (e) => {
                      update({ logo: { ...design.logo!, [k]: +e.target.value } });
                      if (k === "scale") {
                        const { width } = await imageSize(design.logo!.dataUrl);
                        setLogoMsg(logoDpiMessage(width, +e.target.value));
                      }
                    }}
                  />
                </label>
              ))}
              <button type="button" onClick={() => update({ logo: null })} className="min-h-11 rounded-lg text-sm font-medium text-red-700 hover:bg-red-50">
                Remove logo
              </button>
            </>
          )}
        </div>
      );
  }
}

function readAsDataUrl(file: File) {
  return new Promise<string>((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.readAsDataURL(file);
  });
}

function imageSize(src: string) {
  return new Promise<{ width: number; height: number }>((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.src = src;
  });
}

/** Rough print-resolution check, assuming a 60 cm wide panel. */
function logoDpiMessage(pxWidth: number, scale: number) {
  const printCm = scale * (112 / 208) * 60;
  const dpi = Math.round(pxWidth / (printCm / 2.54));
  if (dpi < 150) return `Low resolution: about ${dpi} DPI at this size. Upload a larger file or make the logo smaller.`;
  return `Good: about ${dpi} DPI at this size.`;
}

/** Makes near-white pixels transparent. A simple stand-in for AI background removal. */
async function removeWhite(src: string) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < data.data.length; i += 4) {
    const [r, g, b] = [data.data[i], data.data[i + 1], data.data[i + 2]];
    if (r > 235 && g > 235 && b > 235) data.data[i + 3] = 0;
  }
  ctx.putImageData(data, 0, 0);
  return c.toDataURL("image/png");
}

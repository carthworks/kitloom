"use client";

import { useEffect, useRef, useState } from "react";
import type { Canvas as FabricCanvas, FabricObject } from "fabric";
import { partOutline } from "@/lib/garment-data";
import { PART_LABEL, sleeveOf, type DesignSpec, type PartId } from "@/lib/design";
import { setOverlay } from "@/lib/overlays";
import { PART_SIZE, composePart } from "@/lib/painter";

/**
 * 2D artwork editor for one garment part, built on Fabric.js.
 * Objects placed here (image overlays, logos, text) are drawn onto that part of the 3D jersey live,
 * and saved as Fabric JSON in the design spec, so print files can re-render them at full resolution.
 */

const DISPLAY = 300; // longest side on screen, px (smaller on narrow phones)

function fitBox(part: PartId) {
  const { w, h } = PART_SIZE[part];
  const display = typeof window === "undefined" ? DISPLAY : Math.max(220, Math.min(DISPLAY, window.innerWidth - 48));
  const k = Math.min(display / w, (display * 1.25) / h);
  return { w, h, cw: Math.round(w * k), ch: Math.round(h * k) };
}

async function readImage(file: File, maxSide = 1600) {
  const url = await new Promise<string>((res) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.readAsDataURL(file);
  });
  const img = new Image();
  img.src = url;
  await img.decode();
  const k = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  if (k === 1) return { url, width: img.naturalWidth };
  const c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * k);
  c.height = Math.round(img.naturalHeight * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return { url: c.toDataURL(file.type === "image/jpeg" ? "image/jpeg" : "image/png", 0.9), width: c.width };
}

export function FabricEditor({
  spec,
  part,
  player,
  onObjects,
}: {
  spec: DesignSpec;
  part: PartId;
  player: { name: string; number: string };
  onObjects: (part: PartId, objects: unknown[]) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const bg = useRef<HTMLCanvasElement>(null);
  const mask = useRef<HTMLCanvasElement>(null);
  const fcRef = useRef<FabricCanvas | null>(null);
  const [active, setActive] = useState<FabricObject | null>(null);
  const [opacity, setOpacity] = useState(1);
  const [msg, setMsg] = useState("");
  const box = fitBox(part);

  // Fabric canvas for this part
  useEffect(() => {
    let disposed = false;
    const el = document.createElement("canvas");
    host.current?.replaceChildren(el);
    let fc: FabricCanvas | null = null;
    let saveTimer: ReturnType<typeof setTimeout> | undefined;

    (async () => {
      const fabric = await import("fabric");
      if (disposed) return;
      fc = new fabric.Canvas(el, {
        width: box.w,
        height: box.h,
        enableRetinaScaling: false,
        preserveObjectStacking: true,
        selectionColor: "rgba(14,124,123,0.12)",
        selectionBorderColor: "#0E7C7B",
      });
      fc.setDimensions({ width: `${box.cw}px`, height: `${box.ch}px` }, { cssOnly: true });
      fabric.FabricObject.ownDefaults.cornerColor = "#0E7C7B";
      fabric.FabricObject.ownDefaults.cornerStrokeColor = "#ffffff";
      fabric.FabricObject.ownDefaults.borderColor = "#0E7C7B";
      fabric.FabricObject.ownDefaults.transparentCorners = false;
      fabric.FabricObject.ownDefaults.cornerSize = 28;
      await fc.loadFromJSON({ objects: spec.parts[part].objects ?? [] });
      if (disposed) return;
      fc.requestRenderAll();
      fcRef.current = fc;

      // render objects only (no selection handles) for the 3D texture, at most once per frame
      let frame = 0;
      const live = () => {
        if (frame) return;
        frame = requestAnimationFrame(() => {
          frame = 0;
          if (disposed || !fc) return;
          setOverlay(part, fc.getObjects().length ? fc.toCanvasElement(1) : null);
        });
      };
      const save = () => {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => {
          const objects = (fc!.toObject() as { objects: unknown[] }).objects;
          onObjects(part, objects);
        }, 250);
      };
      const sel = () => {
        const o = fc!.getActiveObject() ?? null;
        setActive(o);
        setOpacity(o?.opacity ?? 1);
      };
      fc.on("after:render", live);
      fc.on("object:modified", save);
      fc.on("object:added", save);
      fc.on("object:removed", save);
      fc.on("text:changed", save);
      fc.on("selection:created", sel);
      fc.on("selection:updated", sel);
      fc.on("selection:cleared", sel);
      live();
    })();

    return () => {
      disposed = true;
      clearTimeout(saveTimer);
      if (fc) {
        // keep a snapshot so the 3D view still shows this part's artwork after the editor closes
        fc.discardActiveObject();
        const snap = fc.toCanvasElement(1);
        const objects = (fc.toObject() as { objects: unknown[] }).objects;
        setOverlay(part, objects.length ? snap : null, JSON.stringify(objects));
        onObjects(part, objects);
        fc.dispose();
      }
      fcRef.current = null;
      setActive(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [part]);

  // background (fill + roster text) and the cut-piece mask
  useEffect(() => {
    if (bg.current) {
      bg.current.width = box.w;
      bg.current.height = box.h;
      composePart(bg.current, spec, part, null, player);
    }
    if (mask.current) {
      const m = mask.current;
      m.width = box.w;
      m.height = box.h;
      const ctx = m.getContext("2d")!;
      ctx.clearRect(0, 0, box.w, box.h);
      ctx.fillStyle = "rgba(17,24,39,0.55)";
      ctx.beginPath();
      ctx.rect(0, 0, box.w, box.h);
      partOutline(part, spec.bodyType, sleeveOf(spec)).forEach(([u, v], i) => (i ? ctx.lineTo(u * box.w, v * box.h) : ctx.moveTo(u * box.w, v * box.h)));
      ctx.closePath();
      ctx.fill("evenodd");
      ctx.strokeStyle = "#FF6B2C";
      ctx.lineWidth = Math.max(2, box.w / 300);
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      partOutline(part, spec.bodyType, sleeveOf(spec)).forEach(([u, v], i) => (i ? ctx.lineTo(u * box.w, v * box.h) : ctx.moveTo(u * box.w, v * box.h)));
      ctx.closePath();
      ctx.stroke();
    }
  }, [spec, part, player, box.w, box.h]);

  async function addImage(file: File, mode: "cover" | "logo") {
    const fc = fcRef.current;
    if (!fc) return;
    const { FabricImage } = await import("fabric");
    const { url, width } = await readImage(file);
    const img = await FabricImage.fromURL(url);
    const k =
      mode === "cover"
        ? Math.max(box.w / (img.width ?? 1), box.h / (img.height ?? 1))
        : (box.w * 0.3) / (img.width ?? 1);
    img.set({ originX: "center", originY: "center", left: box.w / 2, top: mode === "cover" ? box.h / 2 : box.h * 0.3, scaleX: k, scaleY: k });
    fc.add(img);
    fc.setActiveObject(img);
    fc.requestRenderAll();
    // print check: assume this panel is ~60 cm wide at print size
    const printCm = ((width * k) / box.w) * 60;
    const dpi = Math.round(width / (printCm / 2.54));
    setMsg(dpi < 150 ? `Low resolution for print: about ${dpi} DPI. Use a larger file or make it smaller.` : `Print quality OK: about ${dpi} DPI.`);
  }

  async function addText() {
    const fc = fcRef.current;
    if (!fc) return;
    const { IText } = await import("fabric");
    const t = new IText("TEXT", {
      originX: "center",
      originY: "center",
      left: box.w / 2,
      top: box.h / 2,
      fontFamily: spec.text.font === "Impact" ? "Impact" : spec.text.font,
      fontWeight: 800,
      fontSize: Math.round(box.h * 0.08),
      fill: spec.text.color,
      stroke: spec.text.outline,
      strokeWidth: Math.max(2, Math.round(box.h * 0.006)),
      paintFirst: "stroke",
    });
    fc.add(t);
    fc.setActiveObject(t);
    fc.requestRenderAll();
  }

  function act(fn: (fc: FabricCanvas, o: FabricObject) => void) {
    const fc = fcRef.current;
    const o = fc?.getActiveObject();
    if (!fc || !o) return;
    fn(fc, o);
    fc.requestRenderAll();
    fc.fire("object:modified", { target: o });
  }

  const btn = "min-h-10 rounded-lg border border-gray-300 bg-white px-2.5 text-[13px] font-medium hover:bg-gray-50 disabled:opacity-40";

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <span className="text-[13px] font-semibold">Artwork on {PART_LABEL[part].toLowerCase()}</span>
        <span className="text-[11.5px] text-gray-600">dashed line = cut piece</span>
      </div>
      <div className="relative mx-auto overflow-hidden rounded-lg border border-line bg-white" style={{ width: box.cw, height: box.ch }}>
        <canvas ref={bg} className="absolute inset-0" style={{ width: box.cw, height: box.ch }} aria-hidden="true" />
        <div ref={host} className="absolute inset-0" />
        <canvas ref={mask} className="pointer-events-none absolute inset-0" style={{ width: box.cw, height: box.ch }} aria-hidden="true" />
      </div>

      <div className="grid grid-cols-3 gap-2">
        <label className={`${btn} flex cursor-pointer items-center justify-center text-center`}>
          Image fill
          <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) addImage(f, "cover"); e.target.value = ""; }} />
        </label>
        <label className={`${btn} flex cursor-pointer items-center justify-center text-center`}>
          Logo
          <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) addImage(f, "logo"); e.target.value = ""; }} />
        </label>
        <button type="button" className={btn} onClick={addText}>Text</button>
      </div>
      {msg && <p role="status" className="m-0 rounded-lg bg-amber-50 px-3 py-2 text-[12.5px] text-amber-900">{msg}</p>}

      <div className="flex flex-col gap-2 rounded-lg bg-gray-50 p-3" aria-label="Selected artwork">
        <span className="text-xs font-semibold text-gray-700">{active ? "Selected item" : "Select an item on the canvas to edit it"}</span>
        <div className="grid grid-cols-4 gap-1.5">
          <button type="button" className={btn} disabled={!active} onClick={() => act((fc, o) => fc.bringObjectForward(o))}>Up</button>
          <button type="button" className={btn} disabled={!active} onClick={() => act((fc, o) => fc.sendObjectBackwards(o))}>Down</button>
          <button
            type="button"
            className={btn}
            disabled={!active}
            onClick={() =>
              act((fc, o) => {
                o.set({ originX: "center", originY: "center", left: box.w / 2 });
                o.setCoords();
              })
            }
          >
            Centre
          </button>
          <button
            type="button"
            className={btn}
            disabled={!active}
            onClick={async () => {
              const fc = fcRef.current;
              const o = fc?.getActiveObject();
              if (!fc || !o) return;
              const c = await o.clone();
              c.set({ left: (o.left ?? 0) + 30, top: (o.top ?? 0) + 30 });
              fc.add(c);
              fc.setActiveObject(c);
            }}
          >
            Copy
          </button>
        </div>
        <label className="flex items-center gap-3 text-[13px] font-medium">
          Opacity
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.05}
            value={opacity}
            disabled={!active}
            onChange={(e) => {
              const v = +e.target.value;
              setOpacity(v);
              act((_, o) => o.set({ opacity: v }));
            }}
            className="flex-1"
          />
        </label>
        <button
          type="button"
          className="min-h-10 rounded-lg text-[13px] font-medium text-red-700 hover:bg-red-50 disabled:opacity-40"
          disabled={!active}
          onClick={() => {
            const fc = fcRef.current;
            if (!fc) return;
            const objs = fc.getActiveObjects();
            objs.forEach((o: FabricObject) => fc.remove(o));
            fc.discardActiveObject();
            fc.requestRenderAll();
          }}
        >
          Delete selected
        </button>
      </div>
      <p className="m-0 text-[12px] text-gray-600">Drag to move, corners to resize and rotate. Double-click text to edit it.</p>
    </div>
  );
}

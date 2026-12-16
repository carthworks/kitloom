"use client";

import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { FOV, FitView } from "@/components/three/FitView";
import { CAP_PART_IDS, CAP_PART_LABEL, CAP_PART_SIZE, composeCapPart, loadCap, type CapPartId, type CapSpec } from "@/lib/cap";

export type CapView = "front" | "three-quarter" | "side" | "back" | "top";
const TURN: Record<CapView, [number, number]> = {
  front: [0, 0],
  "three-quarter": [-0.62, 0],
  side: [-Math.PI / 2, 0],
  back: [Math.PI, 0],
  top: [-0.4, 0.75],
};

/** Fine twill weave bump so the cap reads as cotton/polyester twill. */
function useTwill() {
  return useMemo(() => {
    const size = 128;
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const ctx = c.getContext("2d")!;
    const img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const v = 128 + Math.sin(((x + y) / size) * Math.PI * 2 * 24) * 30 + Math.sin((y / size) * Math.PI * 2 * 48) * 8;
        const i = (y * size + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(14, 14);
    return t;
  }, []);
}

function CapPart({ id, geometry, cap, selected, onSelect, bump }: { id: CapPartId; geometry: THREE.BufferGeometry; cap: CapSpec; selected: boolean; onSelect?: (id: CapPartId) => void; bump: THREE.Texture }) {
  const [hover, setHover] = useState(false);
  const mat = useRef<THREE.MeshPhysicalMaterial>(null);
  const flash = useRef(0);
  useEffect(() => {
    if (selected) flash.current = 1;
  }, [selected]);
  useFrame((_, dt) => {
    const m = mat.current;
    if (!m) return;
    flash.current = Math.max(0, flash.current - dt * 1.8);
    if (flash.current > 0) {
      m.emissive.set("#FF6B2C");
      m.emissiveIntensity = 0.35 * flash.current;
    } else if (hover) {
      m.emissive.set("#0E7C7B");
      m.emissiveIntensity = 0.14;
    } else m.emissiveIntensity = 0;
  });

  const { canvas, texture } = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = CAP_PART_SIZE[id].w;
    c.height = CAP_PART_SIZE[id].h;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return { canvas: c, texture: t };
  }, [id]);
  useEffect(() => {
    const paint = () => {
      composeCapPart(canvas, cap, id);
      texture.needsUpdate = true;
    };
    paint();
    document.fonts?.ready.then(paint);
    window.addEventListener("kitloom:assets", paint);
    return () => window.removeEventListener("kitloom:assets", paint);
  }, [canvas, texture, cap, id]);
  useEffect(() => () => texture.dispose(), [texture]);

  const interactive = !!onSelect;
  return (
    <group>
      <mesh
        geometry={geometry}
        castShadow
        receiveShadow
        onClick={
          interactive
            ? (e: ThreeEvent<MouseEvent>) => {
                if (e.delta > 4) return;
                e.stopPropagation();
                onSelect(id);
              }
            : undefined
        }
        onPointerOver={(e) => {
          if (!interactive) return;
          e.stopPropagation();
          setHover(true);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          if (!interactive) return;
          setHover(false);
          document.body.style.cursor = "";
        }}
      >
        <meshPhysicalMaterial ref={mat} map={texture} bumpMap={bump} bumpScale={0.002} roughness={0.82} sheen={0.3} sheenRoughness={0.8} sheenColor="#ffffff" vertexColors side={THREE.FrontSide} />
      </mesh>
      {/* inside of the cap: plain lining in a darker shade of the panel colour (artwork is only on the outside) */}
      <mesh geometry={geometry}>
        <meshStandardMaterial color={new THREE.Color(cap.parts[id].base).multiplyScalar(0.55)} roughness={0.95} side={THREE.BackSide} />
      </mesh>
    </group>
  );
}

function Cap({ cap, view, selected, onSelect, parts }: { cap: CapSpec; view: CapView; selected: CapPartId | null; onSelect?: (id: CapPartId) => void; parts: Partial<Record<CapPartId, THREE.BufferGeometry>> }) {
  const bump = useTwill();
  useEffect(() => () => bump.dispose(), [bump]);
  const group = useRef<THREE.Group>(null);
  const [ry, rx] = TURN[view];
  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    const k = Math.min(1, dt * 6);
    g.rotation.y += (ry - g.rotation.y) * k;
    g.rotation.x += (rx - g.rotation.x) * k;
  });
  return (
    <group ref={group}>
      {CAP_PART_IDS.filter((id) => parts[id]).map((id) => (
        <CapPart key={id} id={id} geometry={parts[id]!} cap={cap} selected={selected === id} onSelect={onSelect} bump={bump} />
      ))}
    </group>
  );
}

export default function CapViewer({
  cap,
  view,
  selected = null,
  onSelect,
  background = "#EEF0F2",
}: {
  cap: CapSpec;
  view: CapView;
  selected?: CapPartId | null;
  onSelect?: (id: CapPartId) => void;
  background?: string;
}) {
  const [parts, setParts] = useState<Partial<Record<CapPartId, THREE.BufferGeometry>> | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    let live = true;
    setErr("");
    loadCap(cap.closure).then(
      (p) => live && setParts(p),
      (e) => live && setErr(e instanceof Error ? e.message : "The 3D model could not be loaded"),
    );
    return () => {
      live = false;
    };
  }, [cap.closure]);
  // frame for any turn: use the larger of width and depth both ways
  const box = useMemo(() => {
    if (!parts) return null;
    const b = new THREE.Box3();
    Object.values(parts).forEach((g) => {
      if (!g) return;
      if (!g.boundingBox) g.computeBoundingBox();
      b.union(g.boundingBox!);
    });
    const r = Math.max(b.max.x, -b.min.x, b.max.z, -b.min.z);
    b.min.x = b.min.z = -r;
    b.max.x = b.max.z = r;
    return b;
  }, [parts]);

  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background }}>
      <Canvas
        shadows
        camera={{ position: [0, 0, 1], fov: FOV }}
        dpr={[1, 2]}
        gl={{ antialias: true, preserveDrawingBuffer: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
        style={{ position: "absolute", inset: 0 }}
        aria-label={onSelect ? `3D cap. ${selected ? `${CAP_PART_LABEL[selected]} selected.` : "Click a part to select it."}` : "3D cap preview"}
      >
        <color attach="background" args={[background]} />
        <hemisphereLight args={["#ffffff", "#98a2b3", 0.95]} />
        <directionalLight position={[1.2, 2, 2]} intensity={1.9} castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} />
        <directionalLight position={[-2, 0.8, 1.2]} intensity={0.55} color="#eaf1ff" />
        <directionalLight position={[-1, 1.6, -2]} intensity={0.8} />
        {parts && <Cap cap={cap} view={view} selected={selected} onSelect={onSelect} parts={parts} />}
        {box && <FitView box={box} margin={1.25} />}
        {box && <ContactShadows position={[0, box.min.y - 0.004, 0]} opacity={0.3} scale={0.6} blur={2.2} far={0.2} />}
        <OrbitControls makeDefault enablePan={false} />
      </Canvas>
      {!parts && (
        <div role="status" className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm font-medium text-gray-700">
          <span className="rounded-full bg-white/90 px-4 py-2 shadow-sm">{err ? `3D model: ${err}` : "Loading 3D cap…"}</span>
        </div>
      )}
    </div>
  );
}

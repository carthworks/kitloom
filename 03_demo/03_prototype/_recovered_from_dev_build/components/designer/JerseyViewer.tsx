"use client";

import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { buildGarment } from "@/lib/body";
import { PART_IDS, PART_LABEL, type DesignSpec, type PartId } from "@/lib/design";
import { getOverlay, useOverlayVersion } from "@/lib/overlays";
import { PART_SIZE, composePart, type PlayerText } from "@/lib/painter";

export type View = "front" | "back" | "side";

/** A fine knit rib used as a bump map, so the surface reads as fabric. */
function useKnitBump() {
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, 64, 64);
    for (let x = 0; x < 64; x += 4) {
      ctx.fillStyle = "#9a9a9a";
      ctx.fillRect(x, 0, 2, 64);
    }
    for (let y = 0; y < 64; y += 2) {
      ctx.fillStyle = "rgba(0,0,0,0.08)";
      ctx.fillRect(0, y, 64, 1);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(40, 40);
    return t;
  }, []);
}

function Part({
  id,
  geometry,
  spec,
  player,
  selected,
  bump,
  onSelect,
}: {
  id: PartId;
  geometry: THREE.BufferGeometry;
  spec: DesignSpec;
  player: PlayerText;
  selected: boolean;
  bump: THREE.Texture;
  onSelect: (id: PartId) => void;
}) {
  const [hover, setHover] = useState(false);
  const overlayVersion = useOverlayVersion();
  const mat = useRef<THREE.MeshStandardMaterial>(null);
  const flash = useRef(0);

  // a short orange flash when a part is selected; colours stay true afterwards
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
      m.emissiveIntensity = 0.15;
    } else {
      m.emissiveIntensity = 0;
    }
  });

  const { canvas, texture } = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = PART_SIZE[id].w;
    c.height = PART_SIZE[id].h;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return { canvas: c, texture: t };
  }, [id]);

  useEffect(() => {
    const paint = () => {
      composePart(canvas, spec, id, getOverlay(id), player);
      texture.needsUpdate = true;
    };
    paint();
    document.fonts?.ready.then(paint);
  }, [canvas, texture, spec, id, player, overlayVersion]);

  useEffect(() => () => texture.dispose(), [texture]);

  const click = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 4) return; // a drag to rotate, not a click
    e.stopPropagation();
    onSelect(id);
  };

  return (
    <group>
      <mesh
        geometry={geometry}
        onClick={click}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHover(true);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          setHover(false);
          document.body.style.cursor = "";
        }}
        castShadow
      >
        <meshStandardMaterial
          ref={mat}
          map={texture}
          bumpMap={bump}
          bumpScale={0.6}
          roughness={0.82}
          side={THREE.FrontSide}
        />
      </mesh>
      {/* inside of the garment */}
      <mesh geometry={geometry}>
        <meshStandardMaterial color="#d9dbe0" roughness={0.95} side={THREE.BackSide} />
      </mesh>
    </group>
  );
}

function Garment({
  spec,
  player,
  view,
  selected,
  onSelect,
}: {
  spec: DesignSpec;
  player: PlayerText;
  view: View;
  selected: PartId | null;
  onSelect: (id: PartId) => void;
}) {
  const geos = useMemo(() => buildGarment(spec.bodyType), [spec.bodyType]);
  useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos]);
  const bump = useKnitBump();
  const group = useRef<THREE.Group>(null);
  const target = view === "back" ? Math.PI : view === "side" ? Math.PI / 2.2 : 0;

  useFrame((_, dt) => {
    if (!group.current) return;
    const r = group.current.rotation;
    r.y += (target - r.y) * Math.min(1, dt * 6);
  });

  return (
    <group ref={group}>
      {PART_IDS.map((id) => (
        <Part key={id} id={id} geometry={geos[id]} spec={spec} player={player} selected={selected === id} bump={bump} onSelect={onSelect} />
      ))}
    </group>
  );
}

export default function JerseyViewer({
  spec,
  player,
  view,
  selected,
  onSelect,
}: {
  spec: DesignSpec;
  player: PlayerText;
  view: View;
  selected: PartId | null;
  onSelect: (id: PartId | null) => void;
}) {
  return (
    <Canvas
      camera={{ position: [0, 0.05, 2.1], fov: 34 }}
      dpr={[1, 2]}
      gl={{ antialias: true, preserveDrawingBuffer: true }}
      aria-label={`3D jersey. ${selected ? `${PART_LABEL[selected]} selected.` : "Click a part to select it."}`}
    >
      <color attach="background" args={["#EEF0F2"]} />
      <hemisphereLight args={["#ffffff", "#b9bec7", 1.1]} />
      <directionalLight position={[1.5, 2.5, 3]} intensity={1.7} castShadow />
      <directionalLight position={[-2, 1, -2.5]} intensity={0.9} />
      <directionalLight position={[0, -1, 2]} intensity={0.25} />
      <Garment spec={spec} player={player} view={view} selected={selected} onSelect={onSelect} />
      <ContactShadows position={[0, -0.42, 0]} opacity={0.3} scale={2} blur={2.5} far={0.6} />
      <OrbitControls enablePan={false} minDistance={1.1} maxDistance={3.5} target={[0, 0.02, 0]} />
    </Canvas>
  );
}

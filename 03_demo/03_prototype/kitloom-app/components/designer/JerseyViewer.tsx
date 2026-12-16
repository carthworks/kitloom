"use client";

import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState } from "react";
import { sportBackdrop } from "@/lib/backdrops";
import * as THREE from "three";
import { garmentBox, loadGarment, type GarmentGeometry } from "@/lib/garment";
import { PART_LABEL, collarOf, partsFor, sportOf, type DesignSpec, type PartId } from "@/lib/design";
import { getOverlay, useOverlayVersion } from "@/lib/overlays";
import { PART_SIZE, composePart, type PlayerText } from "@/lib/painter";

export type View = "front" | "back" | "side";

/** Fine athletic polyester micro-rib / dot-knit bump map so the jersey reads as real fabric. */
function useKnitBump() {
  return useMemo(() => {
    const size = 128;
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const ctx = c.getContext("2d")!;
    const img = ctx.createImageData(size, size);
    const data = img.data;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        // Smooth vertical knit wales + subtle staggered cross-stitch micro-pores
        const rib = Math.sin((x / size) * Math.PI * 2 * 16) * 28;
        const course = Math.sin((y / size) * Math.PI * 2 * 32 + (x % 8 < 4 ? 0 : Math.PI)) * 10;
        const v = Math.max(0, Math.min(255, Math.round(128 + rib + course)));
        const i = (y * size + x) * 4;
        data[i] = v;
        data[i + 1] = v;
        data[i + 2] = v;
        data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(30, 30);
    t.anisotropy = 8;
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
  interactive,
  guides,
}: {
  id: PartId;
  geometry: THREE.BufferGeometry;
  spec: DesignSpec;
  player: PlayerText;
  selected: boolean;
  bump: THREE.Texture;
  onSelect: (id: PartId) => void;
  interactive: boolean;
  guides: boolean;
}) {
  const [hover, setHover] = useState(false);
  const overlayVersion = useOverlayVersion();
  const mat = useRef<THREE.MeshPhysicalMaterial>(null);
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
      m.emissiveIntensity = 0.14;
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
    // sleeves wrap around the arm: let the artwork continue across the underarm seam
    if (id === "sleeveLeft" || id === "sleeveRight") t.wrapS = THREE.RepeatWrapping;
    return { canvas: c, texture: t };
  }, [id]);

  useEffect(() => {
    const paint = () => {
      composePart(canvas, spec, id, getOverlay(id), player, { guides });
      texture.needsUpdate = true;
    };
    paint();
    document.fonts?.ready.then(paint);
    // repaint when an uploaded pattern tile finishes loading
    window.addEventListener("kitloom:assets", paint);
    return () => window.removeEventListener("kitloom:assets", paint);
  }, [canvas, texture, spec, id, player, overlayVersion, guides]);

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
        onClick={interactive ? click : undefined}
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
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial
          ref={mat}
          map={texture}
          bumpMap={bump}
          bumpScale={0.0045}
          roughness={0.86}
          metalness={0}
          sheen={0.35}
          sheenRoughness={0.78}
          sheenColor="#f4f7fb"
          vertexColors
          side={THREE.FrontSide}
        />
      </mesh>
      {/* inside of the sublimated garment: the print shows through the thin fabric, a little darker */}
      <mesh geometry={geometry} receiveShadow>
        <meshStandardMaterial
          map={texture}
          color="#8c9198"
          bumpMap={bump}
          bumpScale={0.002}
          roughness={0.95}
          vertexColors
          side={THREE.BackSide}
        />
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
  interactive,
  guides,
  geos,
}: {
  spec: DesignSpec;
  player: PlayerText;
  view: View;
  selected: PartId | null;
  onSelect: (id: PartId) => void;
  interactive: boolean;
  guides: boolean;
  geos: GarmentGeometry;
}) {
  const bump = useKnitBump();
  useEffect(() => () => bump.dispose(), [bump]);
  const group = useRef<THREE.Group>(null);
  const target = view === "back" ? Math.PI : view === "side" ? Math.PI / 2.2 : 0;

  useFrame((_, dt) => {
    if (!group.current) return;
    const r = group.current.rotation;
    r.y += (target - r.y) * Math.min(1, dt * 6);
  });

  return (
    <group ref={group}>
      {partsFor(spec.productId).map((id) => (
        <Part
          key={id}
          id={id}
          geometry={geos[id]}
          spec={spec}
          player={player}
          selected={selected === id}
          bump={bump}
          onSelect={onSelect}
          interactive={interactive}
          guides={guides}
        />
      ))}
    </group>
  );
}

const FOV = 30;

/**
 * Frames the jersey for the canvas it is drawn in: the camera distance is worked out from the
 * jersey's size and the canvas aspect, so it is centred and never cropped, on a wide desktop
 * stage or a tall phone screen. Runs when the canvas size or the garment changes, so the
 * person's own zoom and rotation are kept in between.
 */
function FitView({ box }: { box: THREE.Box3 }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3; minDistance: number; maxDistance: number; update: () => void } | null;
  useEffect(() => {
    if (!size.width || !size.height) return;
    const centre = box.getCenter(new THREE.Vector3());
    const dims = box.getSize(new THREE.Vector3());
    const aspect = size.width / size.height;
    const tanV = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const margin = 1.12; // breathing room around the jersey
    const dist = Math.max((dims.y / 2) * margin / tanV, (dims.x / 2) * margin / (tanV * aspect)) + dims.z / 2;
    camera.fov = FOV;
    camera.near = dist / 50;
    camera.far = dist * 20;
    // a slight three-quarter angle from above, like a product shot
    camera.position.set(centre.x + dist * 0.07, centre.y + dist * 0.03, centre.z + dist);
    camera.lookAt(centre);
    camera.updateProjectionMatrix();
    if (controls) {
      controls.target.copy(centre);
      controls.minDistance = dist * 0.45;
      controls.maxDistance = dist * 1.8;
      controls.update();
    }
  }, [camera, controls, size.width, size.height, box]);
  return null;
}

export default function JerseyViewer({
  spec,
  player,
  view,
  selected = null,
  onSelect,
  background = "#EEF0F2",
  autoRotate = false,
  venue = false,
  guides = false,
}: {
  spec: DesignSpec;
  player: PlayerText;
  view: View;
  /** Selected part (designer only). Leave out for a view-only jersey, e.g. on the homepage. */
  selected?: PartId | null;
  onSelect?: (id: PartId | null) => void;
  background?: string;
  autoRotate?: boolean;
  /** Show a blurred venue for the kit's sport (stadium, ground, arena) behind the jersey. */
  venue?: boolean;
  /** Draw the standard print zones on the shirt (preview only). */
  guides?: boolean;
}) {
  const sport = sportOf(spec.productId);
  // the jersey model (.nds), loaded once per fit and collar
  const collar = collarOf(spec);
  const [model, setModel] = useState<{ key: string; geos: GarmentGeometry } | null>(null);
  const [modelError, setModelError] = useState("");
  useEffect(() => {
    let live = true;
    const key = `${spec.bodyType}-${collar}`;
    setModelError("");
    loadGarment(spec.bodyType, collar).then(
      (geos) => live && setModel({ key, geos }),
      (e) => live && setModelError(e instanceof Error ? e.message : "The 3D model could not be loaded"),
    );
    return () => {
      live = false;
    };
  }, [spec.bodyType, collar]);
  const box = useMemo(() => (model ? garmentBox(model.geos) : null), [model]);
  const [venueUrl, setVenueUrl] = useState<string | null>(null);
  useEffect(() => {
    setVenueUrl(venue ? sportBackdrop(sport).toDataURL("image/jpeg", 0.85) : null);
  }, [venue, sport]);

  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background }}>
      {venueUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={venueUrl} alt="" aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full scale-105 object-cover" />
      )}
      <Canvas
        shadows
        camera={{ position: [0, 0, 2], fov: FOV }}
        dpr={[1, 2]}
        gl={{
          antialias: true,
          preserveDrawingBuffer: true,
          alpha: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.04,
        }}
        style={{ position: "absolute", inset: 0 }}
        aria-label={
          onSelect
            ? `3D jersey. ${selected ? `${PART_LABEL[selected]} selected.` : "Click a part to select it."}`
            : `3D preview of the ${spec.teamName} jersey`
        }
      >
        {!venueUrl && <color attach="background" args={[background]} />}
        {/* Soft studio 3-point lighting with real-time self-shadowing */}
        <hemisphereLight args={["#ffffff", "#98a2b3", 0.92]} />
        <directionalLight
          position={[1.7, 2.3, 2.5]}
          intensity={1.9}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-0.7}
          shadow-camera-right={0.7}
          shadow-camera-top={0.7}
          shadow-camera-bottom={-0.7}
          shadow-camera-near={0.5}
          shadow-camera-far={7}
          shadow-bias={-0.00035}
          shadow-normalBias={0.014}
          shadow-radius={4}
        />
        <directionalLight position={[-2.2, 0.9, 1.5]} intensity={0.55} color="#eaf1ff" />
        <directionalLight position={[-1.4, 1.8, -2.5]} intensity={0.85} color="#ffffff" />
        {model && (
        <Garment
          geos={model.geos}
          spec={spec}
          player={player}
          view={view}
          selected={selected}
          onSelect={onSelect ?? (() => {})}
          interactive={!!onSelect}
          guides={guides}
        />
        )}
        {box && <FitView box={box} />}
        {box && <ContactShadows position={[0, box.min.y - 0.004, 0]} opacity={venueUrl ? 0.45 : 0.32} scale={2} blur={2.4} far={0.65} />}
        <OrbitControls
          makeDefault
          enablePan={false}
          autoRotate={autoRotate}
          autoRotateSpeed={1.2}
          minPolarAngle={Math.PI * 0.28}
          maxPolarAngle={Math.PI * 0.64}
        />
      </Canvas>
      {!model && (
        <div role="status" className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm font-medium text-gray-700">
          <span className="rounded-full bg-white/90 px-4 py-2 shadow-sm">{modelError ? `3D model: ${modelError}` : "Loading 3D model…"}</span>
        </div>
      )}
    </div>
  );
}

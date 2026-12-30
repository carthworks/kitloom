"use client";

import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, OrbitControls, useGLTF } from "@react-three/drei";
import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { sportBackdrop } from "@/lib/backdrops";
import * as THREE from "three";
import { garmentBox, loadGarment, type GarmentGeometry } from "@/lib/garment";
import { extractGlbGarment, resolveGlbUrl } from "@/lib/glb-garment";
import { FOV, FitView } from "@/components/three/FitView";
import { StudioAtmosphere } from "@/components/three/StudioAtmosphere";
import { PART_LABEL, collarOf, partsFor, sleeveOf, sportOf, type DesignSpec, type PartId } from "@/lib/design";
import { getOverlay, useOverlayVersion } from "@/lib/overlays";
import { PART_SIZE, composePart, type PlayerText } from "@/lib/painter";

export type View = "front" | "back" | "side";

const NORMAL_SCALE = new THREE.Vector2(0.85, 0.85);

type BreezeUniforms = {
  uTime: { value: number };
  uWind: { value: number };
};

/**
 * Injects a lightweight GPU cloth-breeze vertex displacement into a Three.js material.
 * Shoulders & collar stay pinned while the lower hem and sleeve cuffs flutter naturally in air gusts.
 */
function attachClothBreeze(mat: THREE.Material, uniforms: BreezeUniforms) {
  mat.customProgramCacheKey = () => "kitloom-cloth-breeze-v1";
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWind = uniforms.uWind;
    shader.vertexShader =
      "uniform float uTime;\nuniform float uWind;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        if (uWind > 0.001) {
          float hemPin = smoothstep(0.24, -0.36, transformed.y);
          float sleevePin = smoothstep(0.20, 0.42, abs(transformed.x)) * smoothstep(0.30, -0.05, transformed.y);
          float looseness = max(hemPin * hemPin, sleevePin * 0.85);
          float gust = 0.62 + 0.38 * sin(uTime * 0.85 + 0.4) * sin(uTime * 0.37 + 1.3);
          float amp = uWind * gust * looseness;
          float w1 = sin(transformed.x * 7.2 - uTime * 2.8 + transformed.y * 3.4);
          float w2 = sin(transformed.x * 15.5 + transformed.y * 10.5 - uTime * 4.8) * 0.35;
          float w3 = cos(transformed.z * 9.0 - uTime * 3.1 + transformed.y * 4.0) * 0.4;
          transformed.z += amp * (0.009 * w1 + 0.0045 * w2);
          transformed.x += amp * (0.0045 * w3 + 0.0025 * sin(uTime * 2.1 + transformed.y * 4.5));
          transformed.y += amp * 0.0018 * abs(w1);
        }`,
      );
  };
  mat.needsUpdate = true;
}

/** Catches malformed .glb files and cleanly falls back to the built-in .nds garment. */
class GlbErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode; resetKey: string },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidUpdate(prev: { resetKey: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.failed) {
      this.setState({ failed: false });
    }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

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
  breezeUniforms,
  normalMap = null,
  aoMap = null,
  hasVertexColors,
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
  breezeUniforms: BreezeUniforms;
  normalMap?: THREE.Texture | null;
  aoMap?: THREE.Texture | null;
  hasVertexColors?: boolean;
}) {
  const [hover, setHover] = useState(false);
  const overlayVersion = useOverlayVersion();
  const mat = useRef<THREE.MeshPhysicalMaterial>(null);
  const backMat = useRef<THREE.MeshStandardMaterial>(null);
  const flash = useRef(0);
  const useVColors = hasVertexColors ?? !!geometry?.getAttribute?.("color");

  // Attach GPU cloth-breeze vertex shader to both outer and inner shells so they move in lockstep
  useEffect(() => {
    if (mat.current) attachClothBreeze(mat.current, breezeUniforms);
    if (backMat.current) attachClothBreeze(backMat.current, breezeUniforms);
  }, [breezeUniforms]);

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
      composePart(canvas, spec, id, getOverlay(id), player, { guides, stitches: true });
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
          normalMap={normalMap ?? undefined}
          normalScale={normalMap ? NORMAL_SCALE : undefined}
          aoMap={aoMap ?? undefined}
          aoMapIntensity={aoMap ? 0.85 : 1}
          bumpMap={bump}
          bumpScale={normalMap ? 0.002 : 0.0045}
          roughness={0.86}
          metalness={0}
          sheen={0.35}
          sheenRoughness={0.78}
          sheenColor="#f4f7fb"
          vertexColors={useVColors}
          side={THREE.FrontSide}
        />
      </mesh>
      {/* inside of the sublimated garment: the print shows through the thin fabric, a little darker */}
      <mesh geometry={geometry} receiveShadow>
        <meshStandardMaterial
          ref={backMat}
          map={texture}
          color="#8c9198"
          bumpMap={bump}
          bumpScale={0.002}
          roughness={0.95}
          vertexColors={useVColors}
          side={THREE.BackSide}
        />
      </mesh>
    </group>
  );
}

/** Loads a real cloth-simulated .glb jersey (CLO3D / Blender) via useGLTF and maps its meshes to the 7 parts. */
function GlbGarment({
  url,
  spec,
  player,
  view,
  selected,
  onSelect,
  interactive,
  guides,
  breeze,
  onBox,
}: {
  url: string;
  spec: DesignSpec;
  player: PlayerText;
  view: View;
  selected: PartId | null;
  onSelect: (id: PartId) => void;
  interactive: boolean;
  guides: boolean;
  breeze: boolean;
  onBox: (box: THREE.Box3) => void;
}) {
  const gltf = useGLTF(url);
  const extracted = useMemo(() => extractGlbGarment(gltf.scene), [gltf.scene]);
  const bump = useKnitBump();
  const group = useRef<THREE.Group>(null);
  const breezeUniforms = useMemo<BreezeUniforms>(() => ({ uTime: { value: 0 }, uWind: { value: breeze ? 1 : 0 } }), []);
  const target = view === "back" ? Math.PI : view === "side" ? Math.PI / 2.2 : 0;

  useEffect(() => {
    const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    breezeUniforms.uWind.value = breeze && !reduced ? 1 : 0;
  }, [breeze, breezeUniforms]);

  useEffect(() => {
    onBox(extracted.box);
  }, [extracted.box, onBox]);

  useEffect(() => {
    return () => {
      Object.values(extracted.parts).forEach((p) => p?.geometry.dispose());
      extracted.extras.forEach((e) => e.geometry.dispose());
    };
  }, [extracted]);

  useEffect(() => () => bump.dispose(), [bump]);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    breezeUniforms.uTime.value = t;
    if (!group.current) return;
    const r = group.current.rotation;
    r.y += (target - r.y) * Math.min(1, dt * 6);
    const w = breezeUniforms.uWind.value;
    r.z = w * Math.sin(t * 0.95) * 0.014;
    r.x = w * Math.sin(t * 0.68 + 1.1) * 0.01;
  });

  return (
    <group ref={group}>
      {partsFor(spec).map((id) => {
        const asset = extracted.parts[id];
        if (!asset) return null;
        return (
          <Part
            key={id}
            id={id}
            geometry={asset.geometry}
            normalMap={asset.normalMap}
            aoMap={asset.aoMap}
            hasVertexColors={asset.hasVertexColors}
            breezeUniforms={breezeUniforms}
            spec={spec}
            player={player}
            selected={selected === id}
            bump={bump}
            onSelect={onSelect}
            interactive={interactive}
            guides={guides}
          />
        );
      })}
      {extracted.extras.map((extra, idx) => (
        <mesh key={idx} geometry={extra.geometry} material={extra.material} castShadow receiveShadow />
      ))}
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
  breeze,
  geos,
}: {
  spec: DesignSpec;
  player: PlayerText;
  view: View;
  selected: PartId | null;
  onSelect: (id: PartId) => void;
  interactive: boolean;
  guides: boolean;
  breeze: boolean;
  geos: GarmentGeometry;
}) {
  const bump = useKnitBump();
  useEffect(() => () => bump.dispose(), [bump]);
  const group = useRef<THREE.Group>(null);
  const breezeUniforms = useMemo<BreezeUniforms>(() => ({ uTime: { value: 0 }, uWind: { value: breeze ? 1 : 0 } }), []);
  const target = view === "back" ? Math.PI : view === "side" ? Math.PI / 2.2 : 0;

  useEffect(() => {
    const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    breezeUniforms.uWind.value = breeze && !reduced ? 1 : 0;
  }, [breeze, breezeUniforms]);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    breezeUniforms.uTime.value = t;
    if (!group.current) return;
    const r = group.current.rotation;
    r.y += (target - r.y) * Math.min(1, dt * 6);
    const w = breezeUniforms.uWind.value;
    r.z = w * Math.sin(t * 0.95) * 0.014;
    r.x = w * Math.sin(t * 0.68 + 1.1) * 0.01;
  });

  return (
    <group ref={group}>
      {partsFor(spec).map((id) => {
        const geo = geos[id];
        if (!geo) return null;
        return (
          <Part
            key={id}
            id={id}
            geometry={geo}
            breezeUniforms={breezeUniforms}
            spec={spec}
            player={player}
            selected={selected === id}
            bump={bump}
            onSelect={onSelect}
            interactive={interactive}
            guides={guides}
          />
        );
      })}
    </group>
  );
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
  breeze = true,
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
  /** Gentle natural air-breeze cloth flutter and micro-sway (respects prefers-reduced-motion). */
  breeze?: boolean;
}) {
  const sport = sportOf(spec.productId);
  const collar = collarOf(spec);
  const sleeve = sleeveOf(spec);
  const modelKey = `${spec.bodyType}-${collar}-${sleeve}`;

  // Check if a real CLO3D / Blender .glb exists in /public/models/; otherwise use the built-in .nds model
  const [glbUrl, setGlbUrl] = useState<string | null>(null);
  const [glbBox, setGlbBox] = useState<THREE.Box3 | null>(null);
  const [model, setModel] = useState<{ key: string; geos: GarmentGeometry } | null>(null);
  const [modelError, setModelError] = useState("");

  useEffect(() => {
    let live = true;
    setModelError("");
    setGlbBox(null);

    resolveGlbUrl(spec.bodyType, collar, sleeve).then((url) => {
      if (!live) return;
      setGlbUrl(url);
    });

    loadGarment(spec.bodyType, collar, sleeve).then(
      (geos) => live && setModel({ key: modelKey, geos }),
      (e) => live && setModelError(e instanceof Error ? e.message : "The 3D model could not be loaded"),
    );

    return () => {
      live = false;
    };
  }, [spec.bodyType, collar, sleeve, modelKey]);

  const ndsBox = useMemo(() => (model ? garmentBox(model.geos) : null), [model]);
  const box = glbUrl && glbBox ? glbBox : ndsBox;

  const [venueUrl, setVenueUrl] = useState<string | null>(null);
  useEffect(() => {
    setVenueUrl(venue ? sportBackdrop(sport).toDataURL("image/jpeg", 0.85) : null);
  }, [venue, sport]);

  const ndsGarment = model ? (
    <Garment
      geos={model.geos}
      spec={spec}
      player={player}
      view={view}
      selected={selected}
      onSelect={onSelect ?? (() => {})}
      interactive={!!onSelect}
      guides={guides}
      breeze={breeze}
    />
  ) : null;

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
        {glbUrl ? (
          <GlbErrorBoundary resetKey={glbUrl} fallback={ndsGarment}>
            <Suspense fallback={ndsGarment}>
              <GlbGarment
                url={glbUrl}
                spec={spec}
                player={player}
                view={view}
                selected={selected}
                onSelect={onSelect ?? (() => {})}
                interactive={!!onSelect}
                guides={guides}
                breeze={breeze}
                onBox={setGlbBox}
              />
            </Suspense>
          </GlbErrorBoundary>
        ) : (
          ndsGarment
        )}
        {box && <FitView box={box} />}
        {box && (
          <StudioAtmosphere
            floorY={box.min.y}
            venue={!!venueUrl}
            breeze={breeze}
            background={background}
          />
        )}
        {box && <ContactShadows position={[0, box.min.y - 0.004, 0]} opacity={venueUrl ? 0.45 : 0.32} scale={2} blur={2.4} far={0.65} />}
        <OrbitControls
          makeDefault
          enablePan={false}
          enableDamping
          dampingFactor={0.07}
          autoRotate={autoRotate}
          autoRotateSpeed={1.2}
          minPolarAngle={Math.PI * 0.28}
          maxPolarAngle={Math.PI * 0.64}
        />
      </Canvas>
      {!model && !glbUrl && (
        <div role="status" className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm font-medium text-gray-700">
          <span className="rounded-full bg-white/90 px-4 py-2 shadow-sm">{modelError ? `3D model: ${modelError}` : "Loading 3D model…"}</span>
        </div>
      )}
    </div>
  );
}

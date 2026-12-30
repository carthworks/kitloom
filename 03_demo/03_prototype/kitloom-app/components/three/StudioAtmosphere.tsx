"use client";

import { Environment, Lightformer, MeshReflectorMaterial } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

/**
 * Studio & Stadium visual atmosphere for KitLoom's 3D jersey viewer:
 * - PBR Environment IBL (overhead + side studio softboxes via Lightformer)
 * - Planar floor reflections (MeshReflectorMaterial) in studio mode
 * - Soft additive volumetric floodlight / softbox beams (custom Fresnel shader)
 * - GPU-instanced atmospheric dust / air particles (single draw call via InstancedMesh)
 */

const PARTICLE_COUNT = 96;

/** GPU-instanced drifting air / stadium floodlight particles (single draw call). */
function InstancedAirParticles({ venue, active }: { venue: boolean; active: boolean }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const seeds = useMemo(() => {
    // Deterministic pseudo-random layout so SSR/hydration and renders stay consistent
    const arr: { x: number; y: number; z: number; s: number; speed: number; phase: number; drift: number }[] = [];
    let seed = 42;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      arr.push({
        x: (rand() - 0.5) * 2.4,
        y: (rand() - 0.5) * 1.4,
        z: (rand() - 0.5) * 1.8 - 0.15,
        s: 0.0022 + rand() * 0.0038,
        speed: 0.18 + rand() * 0.35,
        phase: rand() * Math.PI * 2,
        drift: 0.04 + rand() * 0.08,
      });
    }
    return arr;
  }, []);

  useFrame((state) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = active ? state.clock.elapsedTime : 0;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = seeds[i];
      const x = p.x + Math.sin(t * p.speed + p.phase) * p.drift + (active ? ((t * 0.04 * p.speed) % 2.4) - 1.2 : 0) * 0.15;
      const y = p.y + Math.cos(t * p.speed * 0.8 + p.phase) * 0.06;
      const z = p.z + Math.sin(t * p.speed * 0.6 + p.phase * 1.7) * 0.05;
      dummy.position.set(x, y, z);
      const pulse = 0.75 + 0.25 * Math.sin(t * 2.2 + p.phase);
      dummy.scale.setScalar(p.s * pulse);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, PARTICLE_COUNT]} frustumCulled={false}>
      <icosahedronGeometry args={[1, 0]} />
      <meshBasicMaterial
        color={venue ? "#fff7df" : "#ffffff"}
        transparent
        opacity={venue ? 0.32 : 0.22}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </instancedMesh>
  );
}

/** Soft volumetric light beam cone using an additive Fresnel + vertical fade shader. */
function VolumetricBeam({
  position,
  rotation,
  color,
  opacity,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
  color: string;
  opacity: number;
}) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uColor: { value: new THREE.Color(color) },
          uOpacity: { value: opacity },
        },
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vNormalView;
          varying vec3 vViewDir;
          void main() {
            vUv = uv;
            vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
            vNormalView = normalize(normalMatrix * normal);
            vViewDir = normalize(-mvPos.xyz);
            gl_Position = projectionMatrix * mvPos;
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uOpacity;
          varying vec2 vUv;
          varying vec3 vNormalView;
          varying vec3 vViewDir;
          void main() {
            float edge = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), 1.7);
            float vert = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
            float alpha = edge * vert * uOpacity;
            gl_FragColor = vec4(uColor, alpha);
          }
        `,
      }),
    [color, opacity],
  );

  useEffect(() => () => mat.dispose(), [mat]);

  return (
    <mesh position={position} rotation={rotation} material={mat} renderOrder={2}>
      <cylinderGeometry args={[0.14, 0.95, 2.2, 32, 1, true]} />
    </mesh>
  );
}

export function StudioAtmosphere({
  floorY,
  venue,
  breeze,
  background,
}: {
  floorY: number;
  venue: boolean;
  breeze: boolean;
  background: string;
}) {
  return (
    <>
      {/* PBR Image-Based Lighting (studio softboxes for realistic fabric sheen & highlights) */}
      <Environment resolution={256} frames={1} environmentIntensity={venue ? 0.55 : 0.45}>
        <Lightformer form="rect" intensity={2.2} position={[0, 4, 2]} scale={[6, 3, 1]} color="#ffffff" />
        <Lightformer form="rect" intensity={1.4} position={[4, 1.5, 2]} scale={[3, 4, 1]} color="#fff5e6" target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.1} position={[-4, 1, 1.5]} scale={[3, 4, 1]} color="#dceafe" target={[0, 0, 0]} />
        <Lightformer form="ring" intensity={0.9} position={[0, 2, -4]} scale={4} color="#ffffff" target={[0, 0, 0]} />
      </Environment>

      {/* Volumetric light shafts (stronger stadium floodlights in venue mode, ultra-subtle softbox in studio mode) */}
      <VolumetricBeam
        position={[0.85, 0.62, -0.55]}
        rotation={[0.18, 0, 0.42]}
        color={venue ? "#fff4d6" : "#ffffff"}
        opacity={venue ? 0.14 : 0.05}
      />
      <VolumetricBeam
        position={[-0.9, 0.65, -0.65]}
        rotation={[0.15, 0, -0.44]}
        color={venue ? "#dceeff" : "#e6f4f3"}
        opacity={venue ? 0.11 : 0.04}
      />

      {/* GPU-instanced atmospheric air / floodlight particles */}
      <InstancedAirParticles venue={venue} active={breeze} />

      {/* Planar floor reflection in studio mode (disabled over stadium venue photos) */}
      {!venue && (
        <mesh position={[0, floorY - 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[6, 6]} />
          <MeshReflectorMaterial
            mirror={0.35}
            blur={[360, 120]}
            resolution={512}
            mixBlur={1}
            mixStrength={0.55}
            roughness={0.85}
            depthScale={0.6}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.4}
            color={background}
            metalness={0.05}
          />
        </mesh>
      )}
    </>
  );
}

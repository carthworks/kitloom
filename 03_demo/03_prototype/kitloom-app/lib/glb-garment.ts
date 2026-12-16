"use client";

import * as THREE from "three";
import { PART_IDS, type BodyType, type CollarType, type PartId, type SleeveType } from "./design";

/**
 * Resolves and extracts real cloth-simulated .glb jerseys (CLO3D / Style3D / Blender)
 * placed in /public/models/, mapping their meshes to KitLoom's 7 printable PartIds
 * while preserving baked normalMap / aoMap textures for realistic cloth folds.
 */

export type GlbPartAsset = {
  geometry: THREE.BufferGeometry;
  normalMap: THREE.Texture | null;
  aoMap: THREE.Texture | null;
  hasVertexColors: boolean;
};

export type ExtractedGlbGarment = {
  parts: Partial<Record<PartId, GlbPartAsset>>;
  extras: { geometry: THREE.BufferGeometry; material: THREE.Material }[];
  box: THREE.Box3;
};

const TARGET_HEIGHT = 0.75; // metres, matches KitLoom's standard framing

const PART_PATTERNS: [PartId, RegExp][] = [
  ["sleeveLeft", /(sleeve[_ -]?l(eft)?|l(eft)?[_ -]?sleeve|arm[_ -]?l(eft)?)/i],
  ["sleeveRight", /(sleeve[_ -]?r(ight)?|r(ight)?[_ -]?sleeve|arm[_ -]?r(ight)?)/i],
  ["sideLeft", /(side[_ -]?l(eft)?|l(eft)?[_ -]?side|gusset[_ -]?l(eft)?|panel[_ -]?l(eft)?)/i],
  ["sideRight", /(side[_ -]?r(ight)?|r(ight)?[_ -]?side|gusset[_ -]?r(ight)?|panel[_ -]?r(ight)?)/i],
  ["collar", /(collar|neck(band|line|rib)?|rib[_ -]?neck|placket)/i],
  ["front", /(front|chest|torso[_ -]?front|body[_ -]?front)/i],
  ["back", /(back|rear|torso[_ -]?back|body[_ -]?back)/i],
];

/** Maps a GLB mesh name or material name to one of KitLoom's 7 PartIds. */
export function matchPartId(meshName: string, materialName = ""): PartId | null {
  const combined = `${meshName} ${materialName}`.trim();
  if (!combined) return null;
  // Exact match first (case-insensitive)
  const lowerMesh = meshName.toLowerCase();
  for (const id of PART_IDS) {
    if (lowerMesh === id.toLowerCase()) return id;
  }
  for (const [id, re] of PART_PATTERNS) {
    if (re.test(combined)) return id;
  }
  return null;
}

/** Candidate .glb URLs checked in priority order inside /public/models/. */
export function glbCandidates(type: BodyType, collar: CollarType, sleeve: SleeveType): string[] {
  return [
    `/models/${type}-${collar}-${sleeve}.glb`,
    `/models/${type}-${collar}.glb`,
    `/models/${type}.glb`,
    `/models/jersey.glb`,
  ];
}

const headCache = new Map<string, Promise<boolean>>();

function exists(url: string): Promise<boolean> {
  let p = headCache.get(url);
  if (!p) {
    p = fetch(url, { method: "HEAD" })
      .then((res) => {
        if (!res.ok) return false;
        const ct = res.headers.get("content-type") ?? "";
        // Guard against Next.js HTML fallback responses
        return !ct.includes("text/html");
      })
      .catch(() => false);
    headCache.set(url, p);
  }
  return p;
}

/** Finds the best matching .glb file in /public/models/, or null if none is installed. */
export async function resolveGlbUrl(
  type: BodyType,
  collar: CollarType,
  sleeve: SleeveType = "short",
): Promise<string | null> {
  for (const url of glbCandidates(type, collar, sleeve)) {
    if (await exists(url)) return url;
  }
  return null;
}

/**
 * Extracts, normalizes, and centers all meshes from a loaded GLB scene.
 * Preserves baked normalMap and aoMap from the original CLO3D/Blender materials.
 */
export function extractGlbGarment(root: THREE.Object3D): ExtractedGlbGarment {
  root.updateMatrixWorld(true);

  const rawMeshes: { mesh: THREE.Mesh; partId: PartId | null; geometry: THREE.BufferGeometry }[] = [];
  const fullBox = new THREE.Box3();

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !obj.geometry) return;
    const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    const matName = mat?.name ?? "";
    const partId = matchPartId(obj.name, matName);

    const geo = obj.geometry.clone();
    geo.applyMatrix4(obj.matrixWorld);
    geo.computeBoundingBox();
    if (geo.boundingBox) fullBox.union(geo.boundingBox);

    rawMeshes.push({ mesh: obj, partId, geometry: geo });
  });

  // Normalize height to TARGET_HEIGHT and center around [0, 0, 0]
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  fullBox.getSize(size);
  fullBox.getCenter(center);
  const scale = size.y > 0.0001 ? TARGET_HEIGHT / size.y : 1;

  const parts: Partial<Record<PartId, GlbPartAsset>> = {};
  const extras: { geometry: THREE.BufferGeometry; material: THREE.Material }[] = [];
  const normalizedBox = new THREE.Box3();

  for (const { mesh, partId, geometry } of rawMeshes) {
    geometry.translate(-center.x, -center.y, -center.z);
    geometry.scale(scale, scale, scale);
    geometry.computeBoundingBox();
    if (geometry.boundingBox) normalizedBox.union(geometry.boundingBox);
    if (!geometry.getAttribute("normal")) geometry.computeVertexNormals();

    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;

    if (partId && !parts[partId]) {
      const stdMat = mat as THREE.MeshStandardMaterial | undefined;
      parts[partId] = {
        geometry,
        normalMap: stdMat?.normalMap ?? null,
        aoMap: stdMat?.aoMap ?? null,
        hasVertexColors: !!geometry.getAttribute("color"),
      };
    } else if (mat) {
      extras.push({ geometry, material: mat });
    }
  }

  // Symmetric horizontal bounds so OrbitControls/FitView keep the jersey framed while rotating
  const r = Math.max(normalizedBox.max.x, -normalizedBox.min.x, normalizedBox.max.z, -normalizedBox.min.z);
  normalizedBox.min.x = normalizedBox.min.z = -r;
  normalizedBox.max.x = normalizedBox.max.z = r;

  return { parts, extras, box: normalizedBox };
}

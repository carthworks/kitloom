import * as THREE from "three";
import { loadGarment } from "./garment";
import { collarOf, partsFor, sleeveOf, type DesignSpec, type PartId } from "./design";
import { renderOverlay } from "./overlays";
import { PART_SIZE, composePart, preloadTiles, type PlayerText } from "./painter";

/**
 * Renders still images of the 3D jersey outside the page's live viewer,
 * one per player, for posters and share images.
 */
export async function renderJerseyStills(
  spec: DesignSpec,
  shots: { player: PlayerText; view: "front" | "back" }[],
  size = 640,
): Promise<HTMLCanvasElement[]> {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(size, size, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9bec7, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 1.7);
  key.position.set(1.5, 2.5, 3);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffffff, 0.9);
  rim.position.set(-2, 1, -2.5);
  scene.add(rim);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
  camera.position.set(0, 0.03, 1.95);
  camera.lookAt(0, 0, 0);

  const group = new THREE.Group();
  scene.add(group);
  // same neck as the live designer: V-neck for the football cut
  const geos = await loadGarment(spec.bodyType, collarOf(spec), sleeveOf(spec));
  const parts = partsFor(spec);
  await preloadTiles(spec);
  const overlays = new Map<PartId, HTMLCanvasElement | null>();
  for (const p of parts) overlays.set(p, await renderOverlay(p, spec.parts[p].objects));
  if (typeof document !== "undefined" && document.fonts) await document.fonts.ready;

  const textures = new Map<PartId, { canvas: HTMLCanvasElement; tex: THREE.CanvasTexture }>();
  for (const p of parts) {
    const canvas = document.createElement("canvas");
    canvas.width = PART_SIZE[p].w;
    canvas.height = PART_SIZE[p].h;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    if (p === "sleeveLeft" || p === "sleeveRight") tex.wrapS = THREE.RepeatWrapping;
    textures.set(p, { canvas, tex });
    const hasAo = !!geos[p].getAttribute("color");
    group.add(new THREE.Mesh(geos[p], new THREE.MeshStandardMaterial({ map: tex, roughness: 0.82, side: THREE.FrontSide, vertexColors: hasAo })));
    group.add(new THREE.Mesh(geos[p], new THREE.MeshStandardMaterial({ map: tex, color: 0x8c9198, roughness: 0.95, side: THREE.BackSide })));
  }

  const out: HTMLCanvasElement[] = [];
  let lastKey = "";
  for (const shot of shots) {
    const k = `${shot.player.name}#${shot.player.number}`;
    if (k !== lastKey) {
      for (const p of parts) {
        const t = textures.get(p)!;
        composePart(t.canvas, spec, p, overlays.get(p) ?? null, shot.player, { stitches: true });
        t.tex.needsUpdate = true;
      }
      lastKey = k;
    }
    group.rotation.y = shot.view === "back" ? Math.PI : 0;
    renderer.render(scene, camera);
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    c.getContext("2d")!.drawImage(renderer.domElement, 0, 0);
    out.push(c);
  }

  textures.forEach((t) => t.tex.dispose());
  // geometries are shared with the live viewer (loadGarment cache): not disposed here
  renderer.dispose();
  return out;
}

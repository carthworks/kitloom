"use client";

import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import * as THREE from "three";

export const FOV = 30;

/**
 * Frames the model for the canvas it is drawn in: the camera distance is worked out from the
 * jersey's size and the canvas aspect, so it is centred and never cropped, on a wide desktop
 * stage or a tall phone screen. Runs when the canvas size or the garment changes, so the
 * person's own zoom and rotation are kept in between.
 */
export function FitView({ box, margin = 1.12 }: { box: THREE.Box3; margin?: number }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3; minDistance: number; maxDistance: number; update: () => void } | null;
  useEffect(() => {
    if (!size.width || !size.height) return;
    const centre = box.getCenter(new THREE.Vector3());
    const dims = box.getSize(new THREE.Vector3());
    const aspect = size.width / size.height;
    const tanV = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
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


import * as THREE from "three";
import { model } from "../engine/assets";
import type { SimDevice, SimSpace } from "../engine/space";
import { serialNumber } from "./serial";

export const FRAME_WIDTH = 640;
export const FRAME_HEIGHT = 360;

export function lensCamera(fov: number) {
  return new THREE.PerspectiveCamera(fov, FRAME_WIDTH / FRAME_HEIGHT, 0.02, 40);
}

export function securityCamera(
  space: SimSpace,
  opts: {
    id: string;
    name: string;
    area: string;
    position: [number, number, number];
    target: [number, number, number];
    fov?: number;
  },
): SimDevice {
  const position = new THREE.Vector3(...opts.position);
  const target = new THREE.Vector3(...opts.target);

  const housing = model("security_camera_02");
  // The model's lens faces -Z; turn it to face +Z, the axis Object3D.lookAt
  // points at the target, then aim the whole mount.
  const mount = new THREE.Group();
  housing.rotation.y = Math.PI;
  housing.position.y = -0.1;
  housing.scale.setScalar(0.8);
  mount.add(housing);
  mount.position.copy(position);
  mount.lookAt(target);
  space.add(mount);

  const camera = lensCamera(opts.fov ?? 78);
  camera.position
    .copy(position)
    .addScaledVector(target.clone().sub(position).normalize(), 0.2);
  camera.lookAt(target);
  space.add(camera);

  return {
    descriptor: {
      id: opts.id,
      name: opts.name,
      kind: "camera",
      area: opts.area,
      model: "Lumen W2",
      serialNumber: serialNumber("LW2", opts.id),
      firmwareVersion: "2.11.3",
      video: true,
      actions: [],
    },
    camera,
    state: () => ({
      resolution: `${FRAME_WIDTH}x${FRAME_HEIGHT}`,
      recording: true,
    }),
  };
}

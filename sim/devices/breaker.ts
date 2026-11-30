import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { SimDevice, SimSpace } from "../engine/space";
import { serialNumber } from "./serial";

const ON = 0x4f_c2_6f;
const OFF = 0xd9_4b_3d;

export type Breaker = SimDevice & { restore: () => void };

export function circuitBreaker(
  space: SimSpace,
  opts: {
    id: string;
    area: string;
    position: [number, number, number];
    facing: number;
  },
): Breaker {
  let power: "on" | "off" = "on";

  const group = new THREE.Group();
  const box = new THREE.Mesh(
    new RoundedBoxGeometry(0.32, 0.42, 0.09, 3, 0.012),
    new THREE.MeshStandardMaterial({ color: 0x8e_93_98, roughness: 0.5 }),
  );
  const light = new THREE.Mesh(
    new THREE.CircleGeometry(0.03, 24),
    new THREE.MeshBasicMaterial({ color: ON }),
  );
  light.position.set(0, 0.13, 0.046);
  const lever = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.12, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x1f_20_22, roughness: 0.6 }),
  );
  lever.position.set(0, -0.06, 0.06);
  group.add(box, light, lever);
  group.position.set(...opts.position);
  group.rotation.y = opts.facing;
  space.add(group);

  const show = () => {
    light.material.color.set(power === "on" ? ON : OFF);
    lever.rotation.x = power === "on" ? 0 : 0.6;
  };

  return {
    descriptor: {
      id: opts.id,
      name: "Machine circuit breaker",
      kind: "switch",
      area: opts.area,
      model: "Ampwise CB-4",
      serialNumber: serialNumber("CB4", opts.id),
      firmwareVersion: "1.2.0",
      video: false,
      actions: [
        {
          name: "cut_power",
          description: "Cut power to every machine circuit.",
          params: {},
        },
        {
          name: "restore_power",
          description: "Restore power to the machine circuits.",
          params: {},
        },
      ],
    },
    state: () => ({ power }),
    act: async (action) => {
      if (action !== "cut_power" && action !== "restore_power") {
        return { ok: false, error: `No action ${action}` };
      }
      power = action === "cut_power" ? "off" : "on";
      show();
      return { ok: true };
    },
    restore: () => {
      power = "on";
      show();
    },
  };
}

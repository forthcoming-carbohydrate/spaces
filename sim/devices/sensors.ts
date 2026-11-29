import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { SimDevice, SimSpace } from "../engine/space";
import { serialNumber } from "./serial";

// Slow, smooth drift: a few incommensurate sines, so readings look alive
// without being random from frame to frame.
export function drift(t: number, seed: number) {
  return (
    Math.sin(t / 97 + seed) * 0.5 +
    Math.sin(t / 41 + seed * 2.3) * 0.3 +
    Math.sin(t / 13 + seed * 5.1) * 0.2
  );
}

export const round = (v: number, digits = 1) => Number(v.toFixed(digits));

const shell = new THREE.MeshPhysicalMaterial({
  color: 0xf4_f2_ee,
  roughness: 0.45,
  clearcoat: 0.4,
});
const glass = new THREE.MeshPhysicalMaterial({
  color: 0x15_17_1a,
  roughness: 0.15,
  clearcoat: 1,
});

export function thermostat(
  space: SimSpace,
  opts: {
    id: string;
    area: string;
    position: [number, number, number];
    facing: number;
  },
): SimDevice {
  const group = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 0.025, 48),
    shell,
  );
  ring.rotation.x = Math.PI / 2;
  const face = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.036, 0.004, 48),
    glass,
  );
  face.rotation.x = Math.PI / 2;
  face.position.z = 0.013;
  const dial = new THREE.Mesh(
    new THREE.TorusGeometry(0.022, 0.0015, 8, 48, Math.PI * 1.4),
    new THREE.MeshBasicMaterial({ color: 0xe0_8a_5a }),
  );
  dial.position.z = 0.016;
  dial.rotation.z = -Math.PI * 0.2;
  group.add(ring, face, dial);
  group.position.set(...opts.position);
  group.rotation.y = opts.facing;
  space.add(group);

  return {
    descriptor: {
      id: opts.id,
      name: "Thermostat",
      kind: "sensor",
      area: opts.area,
      model: "Hearth T4",
      serialNumber: serialNumber("HT4", opts.id),
      firmwareVersion: "4.2.1",
      video: false,
      actions: [],
    },
    state: () => ({
      temperature_c: round(21.2 + drift(space.time, 1) * 0.6),
      humidity_pct: round(46 + drift(space.time, 4) * 3, 0),
      setpoint_c: 21,
    }),
  };
}

export function airMonitor(
  space: SimSpace,
  opts: {
    id: string;
    area: string;
    position: [number, number, number];
    facing: number;
    dust: () => number;
  },
): SimDevice {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new RoundedBoxGeometry(0.09, 0.13, 0.035, 4, 0.01),
    shell,
  );
  const vent = new THREE.Mesh(
    new RoundedBoxGeometry(0.06, 0.05, 0.004, 2, 0.002),
    glass,
  );
  vent.position.set(0, -0.025, 0.018);
  const light = new THREE.Mesh(
    new THREE.CircleGeometry(0.006, 24),
    new THREE.MeshBasicMaterial({ color: 0x6f_cf_8f }),
  );
  light.position.set(0, 0.035, 0.0181);
  group.add(body, vent, light);
  group.position.set(...opts.position);
  group.rotation.y = opts.facing;
  space.add(group);

  return {
    descriptor: {
      id: opts.id,
      name: "Air quality monitor",
      kind: "sensor",
      area: opts.area,
      model: "Aeris AQ-1",
      serialNumber: serialNumber("AQ1", opts.id),
      firmwareVersion: "1.8.0",
      video: false,
      actions: [],
    },
    state: () => {
      const pm25 = round(
        6 + Math.abs(drift(space.time, 2)) * 4 + opts.dust(),
        0,
      );
      light.material.color.set(pm25 > 35 ? 0xe5_a0_4f : 0x6f_cf_8f);
      return {
        pm25_ugm3: pm25,
        temperature_c: round(17.5 + drift(space.time, 3) * 0.8),
        humidity_pct: round(42 + drift(space.time, 6) * 4, 0),
      };
    },
  };
}

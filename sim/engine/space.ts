import RAPIER from "@dimforge/rapier3d-compat";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type {
  ActionResult,
  DeviceDescriptor,
  DeviceState,
} from "@/lib/device-protocol";
import { model, modelSize } from "./assets";

// One physical space: a three.js scene and a Rapier world stepped together,
// plus the devices installed in it.

export interface SimDevice {
  descriptor: DeviceDescriptor;
  state(): DeviceState;
  update?(dt: number): void;
  act?(
    action: string,
    args: Record<string, string | number>,
  ): Promise<ActionResult>;
  // Devices with `descriptor.video` render through this camera.
  camera?: THREE.PerspectiveCamera;
}

export type Room = { name: string; min: THREE.Vector2; max: THREE.Vector2 };

type Wall = {
  mesh: THREE.Object3D;
  normal: THREE.Vector3;
  center: THREE.Vector3;
};

const STEP = 1 / 60;

export type WorldAction = { id: string; label: string; run: () => void };

export abstract class SimSpace {
  abstract readonly id: string;
  abstract readonly name: string;
  abstract readonly blurb: string;
  readonly scene = new THREE.Scene();
  readonly world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  readonly devices: Array<SimDevice> = [];
  readonly rooms: Array<Room> = [];
  // Overview camera framing, used by the simulator's free view.
  overview = {
    position: new THREE.Vector3(6, 6, 6),
    target: new THREE.Vector3(),
  };
  // Floor extent, used for navigation.
  bounds = { min: new THREE.Vector2(-4, -3), max: new THREE.Vector2(4, 3) };
  time = 0;

  private synced: Array<{ body: RAPIER.RigidBody; object: THREE.Object3D }> =
    [];
  private walls: Array<Wall> = [];
  private accumulator = 0;

  constructor(renderer: THREE.WebGLRenderer) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    this.scene.environment = pmrem.fromScene(
      new RoomEnvironment(),
      0.04,
    ).texture;
    this.scene.environmentIntensity = 0.55;
    pmrem.dispose();
  }

  abstract build(): void;

  // Sim-only controls for poking the world, shown in the simulator's footer.
  worldActions(): Array<WorldAction> {
    return [];
  }

  step(dt: number) {
    this.accumulator = Math.min(this.accumulator + dt, STEP * 8);
    while (this.accumulator >= STEP) {
      this.accumulator -= STEP;
      this.time += STEP;
      for (const device of this.devices) {
        device.update?.(STEP);
      }
      this.world.timestep = STEP;
      this.world.step();
    }
    for (const { body, object } of this.synced) {
      const t = body.translation();
      const r = body.rotation();
      object.position.set(t.x, t.y, t.z);
      object.quaternion.set(r.x, r.y, r.z, r.w);
    }
  }

  // Hide walls between the overview camera and the room, dollhouse style.
  // Pass null to show every wall (device cameras see the real room).
  cutaway(camera: THREE.Camera | null) {
    for (const wall of this.walls) {
      wall.mesh.visible =
        camera === null ||
        wall.normal.dot(camera.position.clone().sub(wall.center)) < 0;
    }
  }

  roomAt(x: number, z: number) {
    return this.rooms.find(
      (r) => x >= r.min.x && x <= r.max.x && z >= r.min.y && z <= r.max.y,
    );
  }

  // ---- Building helpers -------------------------------------------------

  add<T extends THREE.Object3D>(object: T): T {
    this.scene.add(object);
    return object;
  }

  fixedBox(center: THREE.Vector3Like, half: THREE.Vector3Like, rotY = 0) {
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed()
        .setTranslation(center.x, center.y, center.z)
        .setRotation(yawQuat(rotY)),
    );
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(half.x, half.y, half.z).setFriction(0.8),
      body,
    );
    return body;
  }

  // A textured box with world-scaled UVs and a matching fixed collider.
  slab(
    size: [number, number, number],
    position: [number, number, number],
    material: THREE.Material,
    { collide = true, uvScale = 1, shadow = true } = {},
  ) {
    const mesh = new THREE.Mesh(worldBox(...size, uvScale), material);
    mesh.position.set(...position);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    this.add(mesh);
    if (collide) {
      this.fixedBox(
        { x: position[0], y: position[1], z: position[2] },
        { x: size[0] / 2, y: size[1] / 2, z: size[2] / 2 },
      );
    }
    return mesh;
  }

  // A wall that hides itself when the overview camera is on its outer side.
  wall(
    size: [number, number, number],
    position: [number, number, number],
    normal: [number, number, number],
    material: THREE.Material,
  ) {
    const mesh = this.slab(size, position, material, { shadow: false });
    this.walls.push({
      mesh,
      normal: new THREE.Vector3(...normal),
      center: new THREE.Vector3(...position),
    });
    return mesh;
  }

  // Place a Poly Haven model. With `collide`, adds a fixed box collider
  // matching its bounds (or the given half extents).
  place(
    id: string,
    at: { x: number; z: number; y?: number; rot?: number; scale?: number },
    { collide = true }: { collide?: boolean } = {},
  ) {
    const object = model(id);
    object.position.set(at.x, at.y ?? 0, at.z);
    object.rotation.y = at.rot ?? 0;
    object.scale.setScalar(at.scale ?? 1);
    this.add(object);
    if (collide) {
      const size = modelSize(id).multiplyScalar(at.scale ?? 1);
      this.fixedBox(
        { x: at.x, y: (at.y ?? 0) + size.y / 2, z: at.z },
        { x: size.x / 2, y: size.y / 2, z: size.z / 2 },
        at.rot ?? 0,
      );
    }
    return object;
  }

  // A dynamic body whose transform drives `object`.
  dynamic(
    object: THREE.Object3D,
    collider: RAPIER.ColliderDesc,
    at: THREE.Vector3Like,
    rotY = 0,
  ) {
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(at.x, at.y, at.z)
        .setRotation(yawQuat(rotY))
        .setCcdEnabled(true),
    );
    this.world.createCollider(collider, body);
    this.add(object);
    this.synced.push({ body, object });
    return body;
  }

  track(body: RAPIER.RigidBody, object: THREE.Object3D) {
    this.synced.push({ body, object });
  }

  // Warm key light from the open side plus soft fill. Shadows fit `extent`.
  lights(extent: number, key: [number, number, number], intensity = 2.2) {
    const hemi = new THREE.HemisphereLight(0xff_f6_ea, 0x8a_7f_72, 0.55);
    this.add(hemi);
    const sun = new THREE.DirectionalLight(0xff_f1_de, intensity);
    sun.position.set(...key);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    sun.shadow.radius = 4;
    const cam = sun.shadow.camera;
    cam.left = -extent;
    cam.right = extent;
    cam.top = extent;
    cam.bottom = -extent;
    cam.near = 0.5;
    cam.far = 40;
    this.add(sun);
    this.add(sun.target);
  }
}

export function yawQuat(rotY: number) {
  return { x: 0, y: Math.sin(rotY / 2), z: 0, w: Math.cos(rotY / 2) };
}

// BoxGeometry with UVs in world units (one texture tile per `scale` metres).
export function worldBox(w: number, h: number, d: number, scale = 1) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.getAttribute("uv");
  // Face order: +x, -x, +y, -y, +z, -z; 4 vertices each.
  const dims: Array<[number, number]> = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  for (const [face, [du, dv]] of dims.entries()) {
    for (let i = 0; i < 4; i++) {
      const idx = face * 4 + i;
      uv.setXY(idx, (uv.getX(idx) * du) / scale, (uv.getY(idx) * dv) / scale);
    }
  }
  return geo;
}

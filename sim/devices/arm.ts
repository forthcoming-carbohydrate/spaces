import RAPIER from "@dimforge/rapier3d-compat";
import * as THREE from "three";
import type { ActionResult, DeviceState } from "@/lib/device-protocol";
import type { SimDevice, SimSpace } from "../engine/space";
import { lensCamera } from "./camera";

// A bench-mounted 5-axis arm: base yaw, shoulder, elbow, wrist pitch (kept so
// the tool points straight down) and wrist roll, plus a parallel gripper.

const SHOULDER = 0.16;
const L1 = 0.4;
const L2 = 0.36;
const TOOL = 0.17; // wrist pivot to fingertip centre
const MAX_OPEN = 0.11;
const SPEED = 0.35; // m/s at the tool tip
const CLEARANCE = 0.14;

export type Graspable = {
  id: string;
  name: string;
  body: RAPIER.RigidBody;
  half: THREE.Vector3; // half extents in the object's own frame
};

export type PlaceSpot = {
  id: string;
  name: string;
  at: THREE.Vector2;
  drop?: number;
};

type Joints = { yaw: number; shoulder: number; elbow: number; wrist: number };

export class Arm implements SimDevice {
  readonly camera = lensCamera(72);
  readonly descriptor;
  private base: THREE.Vector3;
  private yaw = new THREE.Group();
  private shoulder = new THREE.Group();
  private elbow = new THREE.Group();
  private wrist = new THREE.Group();
  private roll = new THREE.Group();
  private fingers: Array<THREE.Mesh> = [];
  private tipMarker = new THREE.Object3D();

  private tip = new THREE.Vector3();
  private goal = new THREE.Vector3();
  private rollAngle = 0;
  private rollGoal = 0;
  private open = MAX_OPEN;
  private openGoal = MAX_OPEN;
  private speed = SPEED;
  private reached: (() => void) | null = null;

  private busy: string | null = null;
  private held: { item: Graspable; offset: THREE.Matrix4 } | null = null;

  constructor(
    private space: SimSpace,
    at: [number, number, number],
    private items: Array<Graspable>,
    private spots: Array<PlaceSpot>,
  ) {
    this.base = new THREE.Vector3(...at);
    const names = items.map((i) => i.id);
    this.descriptor = {
      id: "arm",
      name: "Bench arm",
      kind: "arm" as const,
      area: "Bench",
      model: "5-axis arm with parallel gripper and wrist camera",
      video: true,
      actions: [
        {
          name: "pick",
          description: "Pick up an object from the bench.",
          params: {
            object: {
              type: "string" as const,
              description: "Object to pick up",
              enum: names,
            },
          },
        },
        {
          name: "place",
          description:
            "Put the held object down at a spot or on top of another object.",
          params: {
            on: {
              type: "string" as const,
              description: "Where to put it",
              enum: [...spots.map((s) => s.id), ...names],
            },
          },
        },
        { name: "home", description: "Return to the rest pose.", params: {} },
      ],
    };
    space.add(this.build());
    this.tip.copy(this.restPose());
    this.goal.copy(this.tip);
    this.pose();
  }

  private restPose() {
    return this.base.clone().add(new THREE.Vector3(0, 0.42, 0.3));
  }

  state(): DeviceState {
    return {
      status: this.busy ?? "idle",
      holding: this.held?.item.id ?? null,
      gripper_mm: Math.round(this.open * 1000),
    };
  }

  async act(
    action: string,
    args: Record<string, string | number>,
  ): Promise<ActionResult> {
    if (this.busy) {
      return { ok: false, error: `Busy (${this.busy})` };
    }
    this.busy =
      action === "pick" ? "picking" : action === "place" ? "placing" : "moving";
    try {
      switch (action) {
        case "pick":
          return await this.pick(String(args.object));
        case "place":
          return await this.place(String(args.on));
        case "home":
          await this.moveAbove(this.restPose(), 0);
          return { ok: true, result: this.state() };
        default:
          return { ok: false, error: `Unknown action ${action}` };
      }
    } finally {
      this.busy = null;
    }
  }

  private async pick(id: string): Promise<ActionResult> {
    const item = this.items.find((i) => i.id === id);
    if (!item) {
      return { ok: false, error: `No object called "${id}"` };
    }
    if (this.held) {
      return {
        ok: false,
        error: `Already holding ${this.held.item.name}; place it first`,
      };
    }
    const { center, top, roll, width } = this.graspOf(item);
    if (!this.reachable(center)) {
      return { ok: false, error: `${item.name} is out of reach` };
    }
    if (width > MAX_OPEN - 0.01) {
      return { ok: false, error: `${item.name} is too wide to grip` };
    }
    const grip = new THREE.Vector3(
      center.x,
      Math.max(top - 0.035, center.y),
      center.z,
    );
    this.openGoal = MAX_OPEN;
    await this.moveAbove(
      new THREE.Vector3(grip.x, top + CLEARANCE, grip.z),
      roll,
    );
    await this.move(grip, roll, 0.15);
    this.openGoal = width - 0.002;
    await this.move(grip, roll);
    this.attach(item);
    await this.move(
      new THREE.Vector3(grip.x, top + CLEARANCE, grip.z),
      roll,
      0.2,
    );
    return { ok: true, result: this.state() };
  }

  private async place(on: string): Promise<ActionResult> {
    if (!this.held) {
      return { ok: false, error: "Not holding anything" };
    }
    const held = this.held.item;
    const spot = this.spots.find((s) => s.id === on);
    const other = this.items.find((i) => i.id === on);
    const dest =
      spot ??
      (other && { name: other.name, at: flat(other.body.translation()) });
    if (!dest) {
      return { ok: false, error: `Unknown place "${on}"` };
    }
    if (other === held) {
      return { ok: false, error: `Can't place ${held.name} on itself` };
    }
    const at = dest.at;
    const target = new THREE.Vector3(at.x, 0, at.y);
    if (!this.reachable(target)) {
      return { ok: false, error: `${dest.name} is out of reach` };
    }
    // Lower until the held object's underside meets whatever is below it.
    const below = this.tip.y - this.bottomOf(held);
    const surface = spot?.drop ?? this.surfaceAt(at, held.body);
    const release = surface + below + 0.006;
    const above = release + CLEARANCE;
    await this.moveAbove(new THREE.Vector3(at.x, above, at.y), this.rollAngle);
    await this.move(
      new THREE.Vector3(at.x, release, at.y),
      this.rollAngle,
      0.15,
    );
    this.detach();
    this.openGoal = MAX_OPEN;
    await this.move(new THREE.Vector3(at.x, release, at.y), this.rollAngle);
    await this.move(new THREE.Vector3(at.x, above, at.y), this.rollAngle, 0.2);
    return { ok: true, result: { ...this.state(), placed: held.id, on } };
  }

  // Travel high, then come down: avoids sweeping through things on the bench.
  private async moveAbove(target: THREE.Vector3, roll: number) {
    const cruise = Math.max(this.tip.y, target.y, this.base.y + 0.38);
    await this.move(
      new THREE.Vector3(this.tip.x, cruise, this.tip.z),
      this.rollAngle,
    );
    await this.move(new THREE.Vector3(target.x, cruise, target.z), roll);
    await this.move(target, roll);
  }

  private move(target: THREE.Vector3, roll: number, speed = SPEED) {
    this.goal.copy(target);
    this.rollGoal = roll;
    this.speed = speed;
    return new Promise<void>((resolve) => {
      this.reached = resolve;
    });
  }

  private reachable(p: THREE.Vector3) {
    const r = Math.hypot(p.x - this.base.x, p.z - this.base.z);
    return r > 0.14 && r < L1 + L2 - 0.03;
  }

  // Where and how to grip: across the object's narrower horizontal side.
  private graspOf(item: Graspable) {
    const t = item.body.translation();
    const q = new THREE.Quaternion().copy(item.body.rotation());
    const ax = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
    const az = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
    const acrossX = item.half.x <= item.half.z;
    const axis = acrossX ? ax : az;
    const width = 2 * (acrossX ? item.half.x : item.half.z);
    const box = this.worldBox(item);
    return {
      center: new THREE.Vector3(t.x, t.y, t.z),
      top: box.max.y,
      width,
      roll: this.rollFor(
        Math.atan2(axis.z, axis.x),
        new THREE.Vector3(t.x, t.y, t.z),
      ),
    };
  }

  // Wrist roll that lines the fingers up with world direction `psi`.
  private rollFor(psi: number, at: THREE.Vector3) {
    const yaw = Math.atan2(at.x - this.base.x, at.z - this.base.z);
    let roll = psi + yaw;
    roll = Math.atan2(Math.sin(roll), Math.cos(roll));
    if (roll > Math.PI / 2) {
      roll -= Math.PI;
    }
    if (roll < -Math.PI / 2) {
      roll += Math.PI;
    }
    return roll;
  }

  private worldBox(item: Graspable) {
    const t = item.body.translation();
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(t.x, t.y, t.z),
      new THREE.Quaternion().copy(item.body.rotation()),
      new THREE.Vector3(1, 1, 1),
    );
    return new THREE.Box3(
      item.half.clone().negate(),
      item.half.clone(),
    ).applyMatrix4(m);
  }

  private bottomOf(item: Graspable) {
    return this.worldBox(item).min.y;
  }

  private surfaceAt(at: THREE.Vector2, exclude: RAPIER.RigidBody) {
    const hit = this.space.world.castRay(
      new RAPIER.Ray(
        { x: at.x, y: this.base.y + 1.2, z: at.y },
        { x: 0, y: -1, z: 0 },
      ),
      3,
      true,
      undefined,
      undefined,
      undefined,
      exclude,
    );
    return hit ? this.base.y + 1.2 - hit.timeOfImpact : this.base.y;
  }

  private attach(item: Graspable) {
    item.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true);
    const t = item.body.translation();
    const world = new THREE.Matrix4().compose(
      new THREE.Vector3(t.x, t.y, t.z),
      new THREE.Quaternion().copy(item.body.rotation()),
      new THREE.Vector3(1, 1, 1),
    );
    this.tipMarker.updateWorldMatrix(true, false);
    const offset = this.tipMarker.matrixWorld.clone().invert().multiply(world);
    this.held = { item, offset };
  }

  private detach() {
    if (!this.held) {
      return;
    }
    const { body } = this.held.item;
    body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
    body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.held = null;
  }

  update(dt: number) {
    const delta = this.goal.clone().sub(this.tip);
    const step = this.speed * dt;
    if (delta.length() <= step) {
      this.tip.copy(this.goal);
    } else {
      this.tip.addScaledVector(delta.normalize(), step);
    }
    const rollErr = this.rollGoal - this.rollAngle;
    this.rollAngle += THREE.MathUtils.clamp(rollErr, -2 * dt, 2 * dt);
    const openErr = this.openGoal - this.open;
    this.open += THREE.MathUtils.clamp(openErr, -0.12 * dt, 0.12 * dt);
    this.pose();

    if (this.held) {
      this.tipMarker.updateWorldMatrix(true, false);
      const m = this.tipMarker.matrixWorld.clone().multiply(this.held.offset);
      const p = new THREE.Vector3();
      const q = new THREE.Quaternion();
      m.decompose(p, q, new THREE.Vector3());
      this.held.item.body.setNextKinematicTranslation(p);
      this.held.item.body.setNextKinematicRotation(q);
    }

    if (
      this.reached &&
      this.tip.equals(this.goal) &&
      Math.abs(this.rollGoal - this.rollAngle) < 1e-3 &&
      Math.abs(this.openGoal - this.open) < 1e-4
    ) {
      const done = this.reached;
      this.reached = null;
      done();
    }
  }

  // Inverse kinematics for the tip position with the tool pointing down.
  private solve(tip: THREE.Vector3): Joints | null {
    const wx = tip.x - this.base.x;
    const wz = tip.z - this.base.z;
    const yaw = Math.atan2(wx, wz);
    const r = Math.hypot(wx, wz);
    const h = tip.y + TOOL - (this.base.y + SHOULDER);
    const d2 = r * r + h * h;
    const cos = (d2 - L1 * L1 - L2 * L2) / (2 * L1 * L2);
    if (cos < -1 || cos > 1) {
      return null;
    }
    const elbow = -Math.acos(cos); // elbow up
    const shoulder =
      Math.atan2(h, r) -
      Math.atan2(L2 * Math.sin(elbow), L1 + L2 * Math.cos(elbow));
    return { yaw, shoulder, elbow, wrist: -Math.PI / 2 - shoulder - elbow };
  }

  private pose() {
    const j = this.solve(this.tip);
    if (!j) {
      return;
    }
    this.yaw.rotation.y = j.yaw;
    this.shoulder.rotation.x = -j.shoulder;
    this.elbow.rotation.x = -j.elbow;
    this.wrist.rotation.x = -j.wrist;
    this.roll.rotation.z = this.rollAngle;
    const half = Math.max(this.open, 0.012) / 2;
    for (const [i, finger] of this.fingers.entries()) {
      finger.position.x = (i === 0 ? -1 : 1) * (half + 0.006);
    }
  }

  private build() {
    const white = new THREE.MeshPhysicalMaterial({
      color: 0xee_ec_e8,
      roughness: 0.38,
      clearcoat: 0.5,
      clearcoatRoughness: 0.3,
    });
    const graphite = new THREE.MeshStandardMaterial({
      color: 0x2a_2b_2e,
      roughness: 0.5,
      metalness: 0.2,
    });
    const accent = new THREE.MeshStandardMaterial({
      color: 0xd9_77_4b,
      roughness: 0.45,
    });
    const steel = new THREE.MeshStandardMaterial({
      color: 0xb9_bc_c0,
      roughness: 0.3,
      metalness: 0.9,
    });

    // A joint housing: a short cylinder lying along X with an accent ring.
    const joint = (radius: number, width: number) => {
      const g = new THREE.Group();
      const body = mesh(
        new THREE.CylinderGeometry(radius, radius, width, 48),
        white,
      );
      body.rotation.z = Math.PI / 2;
      const cap = mesh(
        new THREE.CylinderGeometry(
          radius * 0.72,
          radius * 0.72,
          width + 0.006,
          48,
        ),
        graphite,
      );
      cap.rotation.z = Math.PI / 2;
      const ring = mesh(
        new THREE.TorusGeometry(radius * 0.73, 0.0025, 8, 48),
        accent,
      );
      ring.rotation.y = Math.PI / 2;
      ring.position.x = width / 2 + 0.003;
      g.add(body, cap, ring);
      return g;
    };
    // A link along +Z from 0 to length.
    const link = (length: number, radius: number) => {
      const m = mesh(
        new THREE.CapsuleGeometry(radius, length - radius * 2, 8, 32),
        white,
      );
      m.rotation.x = Math.PI / 2;
      m.position.z = length / 2;
      return m;
    };

    const root = new THREE.Group();
    root.position.copy(this.base);
    const plate = mesh(
      new THREE.CylinderGeometry(0.09, 0.095, 0.02, 64),
      graphite,
    );
    plate.position.y = 0.01;
    const column = mesh(
      new THREE.CylinderGeometry(0.06, 0.068, 0.1, 64),
      white,
    );
    column.position.y = 0.07;
    const band = mesh(
      new THREE.CylinderGeometry(0.069, 0.069, 0.006, 64),
      accent,
    );
    band.position.y = 0.024;
    root.add(plate, column, band, this.yaw);

    const shoulderHousing = joint(0.058, 0.13);
    shoulderHousing.position.y = SHOULDER;
    this.shoulder.position.y = SHOULDER;
    this.yaw.add(shoulderHousing, this.shoulder);

    this.shoulder.add(link(L1, 0.036));
    const elbowHousing = joint(0.048, 0.11);
    elbowHousing.position.z = L1;
    this.elbow.position.z = L1;
    this.shoulder.add(elbowHousing, this.elbow);

    this.elbow.add(link(L2, 0.03));
    const wristHousing = joint(0.038, 0.09);
    wristHousing.position.z = L2;
    this.wrist.position.z = L2;
    this.elbow.add(wristHousing, this.wrist);

    // Tool frame: +Z points along the tool (down, once posed).
    this.wrist.add(this.roll);
    const flange = mesh(
      new THREE.CylinderGeometry(0.032, 0.036, 0.05, 48),
      white,
    );
    flange.rotation.x = Math.PI / 2;
    flange.position.z = 0.035;
    const flangeRing = mesh(
      new THREE.CylinderGeometry(0.0365, 0.0365, 0.005, 48),
      accent,
    );
    flangeRing.rotation.x = Math.PI / 2;
    flangeRing.position.z = 0.058;
    const palm = mesh(new THREE.BoxGeometry(0.13, 0.04, 0.035), graphite);
    palm.position.z = 0.078;
    this.roll.add(flange, flangeRing, palm);
    for (let i = 0; i < 2; i++) {
      const finger = mesh(new THREE.BoxGeometry(0.012, 0.028, 0.08), steel);
      finger.position.z = 0.095 + 0.04 - 0.005;
      this.fingers.push(finger);
      this.roll.add(finger);
    }
    this.tipMarker.position.z = TOOL;
    this.roll.add(this.tipMarker);

    // Wrist camera, beside the palm, looking along the fingers.
    const camBody = mesh(new THREE.BoxGeometry(0.03, 0.022, 0.03), graphite);
    camBody.position.set(0, 0.032, 0.07);
    this.roll.add(camBody);
    this.camera.position.set(0, 0.034, 0.09);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(0, -0.25, 1);
    this.camera.rotateZ(Math.PI);
    this.roll.add(this.camera);
    return root;
  }
}

function flat(v: { x: number; z: number }) {
  return new THREE.Vector2(v.x, v.z);
}

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

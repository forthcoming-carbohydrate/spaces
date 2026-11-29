import RAPIER from "@dimforge/rapier3d-compat";
import * as THREE from "three";
import type { ActionResult, DeviceState } from "@/lib/device-protocol";
import { NavGrid } from "../engine/nav";
import type { SimDevice, SimSpace } from "../engine/space";
import { lensCamera } from "./camera";

const RADIUS = 0.17;
const HEIGHT = 0.085;
const SPEED = 0.32;
const LANE = 0.3;

// Crumbs on the floor, drawn as one instanced mesh.
export class Dirt {
  readonly mesh: THREE.InstancedMesh;
  private points: Array<THREE.Vector2 | null> = [];
  private dummy = new THREE.Object3D();

  constructor(
    space: SimSpace,
    private max = 1600,
  ) {
    const geo = new THREE.DodecahedronGeometry(0.006, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x5a_46_32,
      roughness: 0.9,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.count = 0;
    this.mesh.receiveShadow = true;
    space.add(this.mesh);
  }

  get remaining() {
    return this.points.filter(Boolean).length;
  }

  spill(
    center: THREE.Vector2,
    radius: number,
    count: number,
    free: (p: THREE.Vector2) => boolean,
  ) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * radius;
      const p = new THREE.Vector2(
        center.x + Math.cos(a) * r,
        center.y + Math.sin(a) * r,
      );
      if (!free(p)) {
        continue;
      }
      let slot = this.points.indexOf(null);
      if (slot === -1) {
        if (this.points.length >= this.max) {
          return;
        }
        slot = this.points.length;
        this.points.push(null);
      }
      this.points[slot] = p;
      this.dummy.position.set(p.x, 0.003, p.y);
      this.dummy.rotation.set(
        Math.random() * 3,
        Math.random() * 3,
        Math.random() * 3,
      );
      this.dummy.scale.setScalar(0.6 + Math.random() * 0.9);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(slot, this.dummy.matrix);
    }
    this.mesh.count = this.points.length;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  collect(at: THREE.Vector2, radius: number) {
    let n = 0;
    this.dummy.scale.setScalar(0);
    this.dummy.updateMatrix();
    this.points.forEach((p, i) => {
      if (p && p.distanceTo(at) < radius) {
        this.points[i] = null;
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        n++;
      }
    });
    if (n > 0) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
    return n;
  }
}

type Mode = "docked" | "idle" | "cleaning" | "moving" | "returning" | "docking";

export class Vacuum implements SimDevice {
  readonly camera = lensCamera(100);
  readonly descriptor;
  private body: RAPIER.RigidBody;
  private turret: THREE.Object3D;
  private led: THREE.MeshBasicMaterial;
  private nav: NavGrid | null = null;
  private mode: Mode = "docked";
  private goals: Array<THREE.Vector2> = [];
  private path: Array<THREE.Vector2> = [];
  private arrive: ((r: ActionResult) => void) | null = null;
  private target = "";
  private battery = 100;
  private bin = 8;
  private collected = 0;
  private stuck = { at: new THREE.Vector2(), timer: 0 };
  private dockPose: { position: THREE.Vector2; heading: number };

  constructor(
    private space: SimSpace,
    private dirt: Dirt,
    dock: { x: number; z: number; heading: number },
  ) {
    const rooms = space.rooms.map((r) => r.name);
    this.descriptor = {
      id: "vacuum",
      name: "Robot vacuum",
      kind: "vacuum" as const,
      area: space.roomAt(dock.x, dock.z)?.name ?? "",
      model: "Lidar robot vacuum with front camera",
      video: true,
      actions: [
        {
          name: "clean",
          description: "Vacuum a room, then return to the dock.",
          params: {
            room: {
              type: "string" as const,
              description: "Room to clean",
              enum: rooms,
            },
          },
        },
        {
          name: "go_to",
          description: "Drive to a room and wait there.",
          params: {
            room: {
              type: "string" as const,
              description: "Destination room",
              enum: rooms,
            },
          },
        },
        {
          name: "dock",
          description: "Return to the charging dock.",
          params: {},
        },
        { name: "stop", description: "Stop where it is.", params: {} },
      ],
    };

    // Dock pose: the robot's centre sits just in front of the dock's back plate.
    const forward = new THREE.Vector2(
      Math.sin(dock.heading),
      Math.cos(dock.heading),
    );
    this.dockPose = {
      position: new THREE.Vector2(dock.x, dock.z).addScaledVector(forward, 0.2),
      heading: dock.heading,
    };
    space.add(dockStation(dock));
    space.fixedBox(
      { x: dock.x - forward.x * 0.04, y: 0.06, z: dock.z - forward.y * 0.04 },
      { x: 0.15, y: 0.06, z: 0.04 },
      dock.heading,
    );

    const { group, turret, led } = vacuumModel();
    this.turret = turret;
    this.led = led;
    group.add(this.camera);
    this.camera.position.set(0, 0.07, RADIUS - 0.01);
    this.camera.rotation.set(0.06, Math.PI, 0);
    this.body = space.dynamic(
      group,
      RAPIER.ColliderDesc.cylinder(HEIGHT / 2, RADIUS)
        .setTranslation(0, HEIGHT / 2 + 0.004, 0)
        // Wheels are modelled by setting velocity directly; contact friction
        // would only fight the controller (and stall slow turns).
        .setFriction(0)
        .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
        .setDensity(40),
      { x: this.dockPose.position.x, y: 0.001, z: this.dockPose.position.y },
      dock.heading,
    );
    this.body.lockRotations(true, true);
    this.body.setEnabledRotations(false, true, false, true);
    this.body.setLinearDamping(0.5);
  }

  private get pose() {
    const t = this.body.translation();
    const r = this.body.rotation();
    return {
      p: new THREE.Vector2(t.x, t.z),
      heading: 2 * Math.atan2(r.y, r.w),
    };
  }

  private grid() {
    this.nav ??= new NavGrid(
      this.space.world,
      this.space.bounds.min,
      this.space.bounds.max,
      RADIUS + 0.03,
    );
    return this.nav;
  }

  state(): DeviceState {
    const { p } = this.pose;
    return {
      status: this.mode,
      room: this.space.roomAt(p.x, p.y)?.name ?? null,
      target: this.target || null,
      battery_pct: Math.round(this.battery),
      bin_pct: Math.round(this.bin),
      crumbs_collected: this.collected,
    };
  }

  act(
    action: string,
    args: Record<string, string | number>,
  ): Promise<ActionResult> {
    const room = this.space.rooms.find((r) => r.name === args.room);
    switch (action) {
      case "clean": {
        if (!room) {
          return fail(`Unknown room "${String(args.room)}"`);
        }
        this.settle({ ok: false, error: "Interrupted by a new command" });
        const lanes = this.grid().coverage(room.min, room.max, LANE);
        if (lanes.length === 0) {
          return fail(`Can't reach any floor in ${room.name}`);
        }
        this.mode = "cleaning";
        this.target = room.name;
        this.goals = lanes;
        this.path = [];
        return ok({
          status: "cleaning",
          room: room.name,
          lanes: lanes.length / 2,
        });
      }
      case "go_to": {
        if (!room) {
          return fail(`Unknown room "${String(args.room)}"`);
        }
        const center = room.min.clone().add(room.max).multiplyScalar(0.5);
        const cell = this.grid().nearestFree(center);
        if (!cell) {
          return fail(`Can't reach ${room.name}`);
        }
        return this.travel("moving", room.name, [this.grid().center(...cell)]);
      }
      case "dock":
        return this.travel("returning", "dock", [this.approachPoint()]);
      case "stop":
        this.settle({ ok: false, error: "Stopped" });
        this.halt("idle");
        return ok(this.state());
      default:
        return fail(`Unknown action ${action}`);
    }
  }

  private approachPoint() {
    const forward = new THREE.Vector2(
      Math.sin(this.dockPose.heading),
      Math.cos(this.dockPose.heading),
    );
    return this.dockPose.position.clone().addScaledVector(forward, 0.35);
  }

  private travel(mode: Mode, target: string, goals: Array<THREE.Vector2>) {
    this.settle({ ok: false, error: "Interrupted by a new command" });
    this.mode = mode;
    this.target = target;
    this.goals = goals;
    this.path = [];
    return new Promise<ActionResult>((resolve) => {
      this.arrive = resolve;
    });
  }

  private settle(result: ActionResult) {
    const arrive = this.arrive;
    this.arrive = null;
    arrive?.(result);
  }

  private halt(mode: Mode) {
    this.mode = mode;
    this.goals = [];
    this.path = [];
    this.target = "";
    this.body.setLinvel({ x: 0, y: this.body.linvel().y, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }

  update(dt: number) {
    const { p, heading } = this.pose;
    const active = this.mode !== "docked" && this.mode !== "idle";
    this.turret.rotation.y += dt * (active ? 9 : 0);
    this.battery = THREE.MathUtils.clamp(
      this.battery +
        (this.mode === "docked" ? 0.4 : active ? -0.03 : -0.002) * dt,
      0,
      100,
    );
    const pulse = 0.55 + 0.45 * Math.sin(this.space.time * 3);
    const [lr, lg, lb] =
      this.mode === "docked"
        ? ([0.35, 0.85, 0.5] as const)
        : this.mode === "cleaning"
          ? ([0.55, 0.8, 1] as const)
          : ([1, 0.72, 0.35] as const);
    this.led.color.setRGB(lr * pulse, lg * pulse, lb * pulse);

    if (this.mode === "cleaning") {
      const n = this.dirt.collect(p, RADIUS * 0.9);
      this.collected += n;
      this.bin = Math.min(100, this.bin + n * 0.04);
    }

    if (this.mode === "docking") {
      this.dock(p, heading);
      return;
    }
    if (!active) {
      return;
    }

    if (this.path.length === 0) {
      const goal = this.goals[0];
      if (!goal) {
        this.finishLeg();
        return;
      }
      const route =
        p.distanceTo(goal) < 0.05 ? [goal] : this.grid().path(p, goal);
      if (!route) {
        this.goals.shift();
        return;
      }
      this.path = route.slice(1).length > 0 ? route.slice(1) : [goal];
    }

    const next = this.path[0];
    if (!next) {
      return;
    }
    const toNext = next.clone().sub(p);
    const dist = toNext.length();
    if (dist < 0.06) {
      this.path.shift();
      if (this.path.length === 0) {
        this.goals.shift();
      }
      return;
    }
    this.drive(
      heading,
      Math.atan2(toNext.x, toNext.y),
      SPEED * Math.min(1, 0.4 + dist / 0.3),
    );

    // If the bumper is pressed against something, give up on this waypoint.
    this.stuck.timer += dt;
    if (this.stuck.timer > 2.5) {
      if (p.distanceTo(this.stuck.at) < 0.03) {
        this.path = [];
        this.goals.shift();
      }
      this.stuck.at.copy(p);
      this.stuck.timer = 0;
    }
  }

  private drive(heading: number, desired: number, speed: number) {
    const err = Math.atan2(
      Math.sin(desired - heading),
      Math.cos(desired - heading),
    );
    const w = THREE.MathUtils.clamp(err * 4, -2.4, 2.4);
    const v = Math.abs(err) < 0.3 ? speed : 0;
    this.body.setLinvel(
      {
        x: Math.sin(heading) * v,
        y: this.body.linvel().y,
        z: Math.cos(heading) * v,
      },
      true,
    );
    this.body.setAngvel({ x: 0, y: w, z: 0 }, true);
  }

  private finishLeg() {
    if (this.mode === "cleaning") {
      // Done with the room: head home like a real one would.
      this.mode = "returning";
      this.target = "dock";
      this.goals = [this.approachPoint()];
      return;
    }
    if (this.mode === "returning") {
      this.mode = "docking";
      return;
    }
    this.halt("idle");
    this.settle({ ok: true, result: this.state() });
  }

  // Final approach: turn to face away from the dock, then reverse onto it.
  private dock(p: THREE.Vector2, heading: number) {
    const err = Math.atan2(
      Math.sin(this.dockPose.heading - heading),
      Math.cos(this.dockPose.heading - heading),
    );
    const toDock = this.dockPose.position.clone().sub(p);
    if (Math.abs(err) > 0.05) {
      this.body.setLinvel({ x: 0, y: this.body.linvel().y, z: 0 }, true);
      this.body.setAngvel(
        { x: 0, y: THREE.MathUtils.clamp(err * 3, -1.5, 1.5), z: 0 },
        true,
      );
      return;
    }
    if (toDock.length() > 0.02) {
      const v = Math.min(0.15, toDock.length() * 2 + 0.03);
      const dir = toDock.normalize();
      this.body.setLinvel(
        { x: dir.x * v, y: this.body.linvel().y, z: dir.y * v },
        true,
      );
      this.body.setAngvel({ x: 0, y: err * 3, z: 0 }, true);
      return;
    }
    this.halt("docked");
    this.settle({ ok: true, result: this.state() });
  }
}

const ok = (result: DeviceState): Promise<ActionResult> =>
  Promise.resolve({ ok: true, result });
const fail = (error: string): Promise<ActionResult> =>
  Promise.resolve({ ok: false, error });

// A rounded puck: white lid, graphite bumper, spinning lidar turret.
function vacuumModel() {
  const group = new THREE.Group();
  const white = new THREE.MeshPhysicalMaterial({
    color: 0xf3_f1_ed,
    roughness: 0.35,
    clearcoat: 0.8,
    clearcoatRoughness: 0.2,
  });
  const graphite = new THREE.MeshStandardMaterial({
    color: 0x2b_2c_2f,
    roughness: 0.55,
  });
  const dark = new THREE.MeshPhysicalMaterial({
    color: 0x18_19_1b,
    roughness: 0.3,
    clearcoat: 1,
  });

  // Lathe profile: flat base, vertical side, rounded top edge.
  const r = RADIUS;
  const h = HEIGHT - 0.012;
  const pts = [
    new THREE.Vector2(0, 0.012),
    new THREE.Vector2(r - 0.004, 0.012),
    new THREE.Vector2(r, 0.02),
  ];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2);
    pts.push(
      new THREE.Vector2(
        r - 0.016 + Math.cos(a) * 0.016,
        h - 0.016 + Math.sin(a) * 0.016 + 0.012,
      ),
    );
  }
  pts.push(new THREE.Vector2(0, h + 0.012));
  const shell = new THREE.Mesh(new THREE.LatheGeometry(pts, 64), white);
  const bumper = new THREE.Mesh(
    new THREE.CylinderGeometry(
      r + 0.003,
      r + 0.003,
      0.03,
      64,
      1,
      true,
      -Math.PI * 0.55,
      Math.PI * 1.1,
    ),
    graphite,
  );
  bumper.position.y = 0.03;
  const skirt = new THREE.Mesh(
    new THREE.CylinderGeometry(r - 0.01, r - 0.02, 0.012, 48),
    graphite,
  );
  skirt.position.y = 0.006;
  const lid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.115, 0.115, 0.003, 64),
    dark,
  );
  lid.position.y = HEIGHT + 0.0005;
  const turret = new THREE.Group();
  const turretBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.042, 0.022, 48),
    white,
  );
  const turretWindow = new THREE.Mesh(
    new THREE.CylinderGeometry(
      0.0425,
      0.0425,
      0.008,
      48,
      1,
      true,
      0,
      Math.PI * 0.4,
    ),
    dark,
  );
  turretWindow.position.y = 0.002;
  turret.add(turretBody, turretWindow);
  turret.position.set(0, HEIGHT + 0.011, 0.05);
  const led = new THREE.MeshBasicMaterial({ color: 0x66_dd_88 });
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.018, 0.0022, 8, 40),
    led,
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0, HEIGHT + 0.003, -0.07);
  const button = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, 0.003, 32),
    white,
  );
  button.position.set(0, HEIGHT + 0.002, -0.07);

  for (const m of [shell, bumper, skirt, lid, turretBody, button]) {
    m.castShadow = true;
    m.receiveShadow = true;
  }
  group.add(shell, bumper, skirt, lid, turret, ring, button);
  return { group, turret, led };
}

function dockStation(at: { x: number; z: number; heading: number }) {
  const group = new THREE.Group();
  const white = new THREE.MeshPhysicalMaterial({
    color: 0xf3_f1_ed,
    roughness: 0.4,
    clearcoat: 0.6,
  });
  const graphite = new THREE.MeshStandardMaterial({
    color: 0x2b_2c_2f,
    roughness: 0.6,
  });
  const tower = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.08), white);
  tower.position.set(0, 0.06, -0.04);
  const ramp = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.006, 0.16),
    graphite,
  );
  ramp.position.set(0, 0.003, 0.08);
  const led = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.004, 0.002),
    new THREE.MeshBasicMaterial({ color: 0x66_dd_88 }),
  );
  led.position.set(0, 0.1, 0.0005);
  for (const m of [tower, ramp]) {
    m.castShadow = true;
    m.receiveShadow = true;
  }
  group.add(tower, ramp, led);
  group.position.set(at.x, 0, at.z);
  group.rotation.y = at.heading;
  return group;
}

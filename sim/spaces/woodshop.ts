import RAPIER from "@dimforge/rapier3d-compat";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { model, modelSize, surface } from "../engine/assets";
import { SimSpace, worldBox } from "../engine/space";
import { Arm } from "../devices/arm";
import type { Graspable, PlaceSpot } from "../devices/arm";
import { securityCamera } from "../devices/camera";
import { circuitBreaker } from "../devices/breaker";
import type { Breaker } from "../devices/breaker";
import { airMonitor } from "../devices/sensors";

const W = 7;
const D = 5;
const H = 2.8;
const BENCH_TOP = 0.9;
const BENCH = { x: 0.2, z: -2.05, w: 2.8, d: 0.8 };
const ARM_BASE: [number, number, number] = [0.4, BENCH_TOP, -2.27];

// The table saw's footprint: fence rail to fence rail front to back, and
// floor to tabletop.
const SAW_HALF_DEPTH = 0.39;
const SAW_HEIGHT = 0.86;

export class Woodshop extends SimSpace {
  readonly id = "workshop";
  readonly name = "Woodshop";
  readonly blurb = "Detached garage with a bench-mounted arm";
  private items: Array<Graspable & { home: THREE.Vector3; rot: number }> = [];
  private breaker?: Breaker;
  private saw?: {
    group: THREE.Group;
    body: RAPIER.RigidBody;
    at: THREE.Vector3;
  };

  build() {
    this.scene.background = new THREE.Color(0xee_eb_e5);
    this.overview = {
      position: new THREE.Vector3(5.6, 5.4, 7.4),
      target: new THREE.Vector3(0, 0.7, -0.6),
    };
    this.bounds = {
      min: new THREE.Vector2(-W / 2, -D / 2),
      max: new THREE.Vector2(W / 2, D / 2),
    };
    this.rooms.push({
      name: "Shop floor",
      min: this.bounds.min,
      max: this.bounds.max,
    });
    this.lights(5, [3.5, 7, 4.5], 2.0);

    this.shell();
    this.bench();
    this.tableSaw(0.4, 0.75);
    this.lumber(-2.2, 1.6);
    this.furnish();
    const items = this.offcuts();
    const spots: Array<PlaceSpot> = [
      {
        id: "crate",
        name: "the parts crate",
        at: new THREE.Vector2(-0.25, -2.12),
        drop: BENCH_TOP + 0.3,
      },
      {
        id: "left",
        name: "the left of the bench",
        at: new THREE.Vector2(0.0, -1.85),
      },
      {
        id: "front",
        name: "the front of the bench",
        at: new THREE.Vector2(0.4, -1.76),
      },
      {
        id: "right",
        name: "the right of the bench",
        at: new THREE.Vector2(0.85, -1.9),
      },
    ];

    this.devices.push(
      new Arm(this, ARM_BASE, items, spots),
      securityCamera(this, {
        id: "shop-cam",
        name: "Shop camera",
        area: "Shop floor",
        position: [-3.3, 2.5, 2.3],
        target: [0.6, 0.6, -1.4],
        fov: 82,
      }),
      securityCamera(this, {
        id: "bench-cam",
        name: "Bench camera",
        area: "Bench",
        position: [0.4, 2.15, -1.15],
        target: [0.4, BENCH_TOP, -2.0],
        fov: 62,
      }),
      airMonitor(this, {
        id: "air",
        area: "Shop floor",
        position: [-W / 2 + 0.02, 1.5, 0.4],
        facing: Math.PI / 2,
        dust: () => 0,
      }),
    );
    this.breaker = circuitBreaker(this, {
      id: "breaker",
      area: "Shop floor",
      position: [W / 2 - 0.05, 1.45, 0.2],
      facing: -Math.PI / 2,
    });
    this.devices.push(this.breaker);
  }

  override worldActions() {
    return [
      { id: "reset-bench", label: "Reset bench", run: () => this.resetBench() },
    ];
  }

  // Falls onto its back, away from the fence side, as if knocked off its
  // base: a quarter turn about x, lifted so its side rests on the floor.
  tipOverSaw() {
    if (!this.saw) {
      return;
    }
    const { group, body, at } = this.saw;
    group.rotation.set(-Math.PI / 2, 0, 0);
    group.position.set(at.x, SAW_HALF_DEPTH, at.z + SAW_HEIGHT / 2);
    body.setRotation(new THREE.Quaternion().setFromEuler(group.rotation), true);
    body.setTranslation(
      { x: at.x, y: SAW_HALF_DEPTH, z: at.z + SAW_HEIGHT / 2 - 0.41 },
      true,
    );
  }

  standSawUp() {
    if (!this.saw) {
      return;
    }
    const { group, body, at } = this.saw;
    group.rotation.set(0, 0, 0);
    group.position.copy(at);
    body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
    body.setTranslation({ x: at.x, y: 0.41, z: at.z }, true);
  }

  reset() {
    this.resetBench();
    this.standSawUp();
    this.breaker?.restore();
  }

  resetBench() {
    for (const item of this.items) {
      if (item.body.bodyType() !== RAPIER.RigidBodyType.Dynamic) {
        continue;
      }
      item.body.setTranslation(item.home, true);
      item.body.setRotation(
        { x: 0, y: Math.sin(item.rot / 2), z: 0, w: Math.cos(item.rot / 2) },
        true,
      );
      item.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      item.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    }
  }

  private shell() {
    const concrete = surface("concrete_floor_worn_001", [1, 1], {
      color: 0xf0_ec_e4,
    });
    const plaster = surface("white_plaster_02", [1, 1], {
      color: 0xe8_e3_da,
      paint: true,
      normalScale: new THREE.Vector2(0.6, 0.6),
    });
    const plinth = new THREE.MeshStandardMaterial({
      color: 0x3a_36_32,
      roughness: 0.9,
    });
    this.slab([W + 0.24, 0.1, D + 0.24], [0, -0.05, 0], concrete, {
      uvScale: 2.2,
    });
    this.slab([W + 0.3, 0.25, D + 0.3], [0, -0.225, 0], plinth, {
      collide: false,
    });
    const t = 0.12;
    this.wall(
      [W + 2 * t, H, t],
      [0, H / 2, -D / 2 - t / 2],
      [0, 0, -1],
      plaster,
    );
    this.wall([W + 2 * t, H, t], [0, H / 2, D / 2 + t / 2], [0, 0, 1], plaster);
    this.wall([t, H, D], [-W / 2 - t / 2, H / 2, 0], [-1, 0, 0], plaster);
    this.wall([t, H, D], [W / 2 + t / 2, H / 2, 0], [1, 0, 0], plaster);
    this.wall([W + 2 * t, t, D + 2 * t], [0, H + t / 2, 0], [0, 1, 0], plaster);
    const ply = surface("plywood", [1, 1], { color: 0xf6_ea_d8 });
    this.slab([3.6, 1.3, 0.018], [0.5, 1.55, -D / 2 + 0.009], ply, {
      collide: false,
      uvScale: 1.2,
    });
  }

  private bench() {
    const top = surface("oak_veneer_01", [1, 1], { color: 0xf3_e2_c8 });
    const frame = surface("wood_table_001", [1, 1], { color: 0xc8_a4_7e });
    const ply = surface("plywood", [1, 1]);
    const { x, z, w, d } = BENCH;
    this.slab([w, 0.07, d], [x, BENCH_TOP - 0.035, z], top, { uvScale: 1.4 });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        this.slab(
          [0.08, BENCH_TOP - 0.07, 0.08],
          [
            x + sx * (w / 2 - 0.08),
            (BENCH_TOP - 0.07) / 2,
            z + sz * (d / 2 - 0.07),
          ],
          frame,
          { uvScale: 0.6 },
        );
      }
      this.slab(
        [0.06, 0.08, d - 0.1],
        [x + sx * (w / 2 - 0.08), 0.22, z],
        frame,
        { uvScale: 0.6 },
      );
    }
    this.slab([w - 0.12, 0.025, d - 0.14], [x, 0.27, z], ply, { uvScale: 1.2 });
    this.slab(
      [w - 0.2, 0.08, 0.05],
      [x, BENCH_TOP - 0.11, z + d / 2 - 0.04],
      frame,
      { uvScale: 0.6 },
    );

    for (const lx of [-0.6, 1.2]) {
      this.place(
        "hanging_industrial_lamp",
        { x: lx, z: -1.95, y: H - modelSize("hanging_industrial_lamp").y },
        { collide: false },
      );
      const bulb = new THREE.PointLight(0xff_d9_a8, 2.2, 4, 2);
      bulb.position.set(lx, H - 1.33, -1.95);
      this.add(bulb);
    }
    const spot = new THREE.SpotLight(0xff_e2_bd, 14, 4.5, 0.85, 0.6, 2);
    spot.position.set(0.4, H - 0.4, -1.75);
    spot.target.position.set(0.4, BENCH_TOP, -2.0);
    spot.castShadow = true;
    spot.shadow.mapSize.set(1024, 1024);
    spot.shadow.bias = -0.0003;
    spot.shadow.radius = 3;
    this.add(spot);
    this.add(spot.target);
  }

  private offcuts() {
    const crate = this.place(
      "plastic_crate_01",
      { x: -0.25, z: -2.12, y: BENCH_TOP, rot: Math.PI / 2 },
      { collide: false },
    );
    crate.visible = true;
    this.hollowCrate(-0.25, -2.12, modelSize("plastic_crate_01"));

    const block = (
      id: string,
      name: string,
      texture: string,
      tint: number,
      size: [number, number, number],
      x: number,
      z: number,
      rot: number,
    ) => {
      const mesh = new THREE.Mesh(
        new RoundedBoxGeometry(...size, 3, 0.004),
        surface(texture, [size[0] * 2.5, size[2] * 2.5], { color: tint }),
      );
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const half = new THREE.Vector3(size[0] / 2, size[1] / 2, size[2] / 2);
      return this.graspable(id, name, mesh, half, x, z, rot, 650);
    };

    block(
      "walnut",
      "walnut offcut",
      "black_oak_veneer",
      0xb0_90_78,
      [0.17, 0.045, 0.07],
      0.02,
      -1.8,
      0.35,
    );
    block(
      "maple",
      "maple offcut",
      "oak_veneer_01",
      0xff_f4_e0,
      [0.12, 0.05, 0.06],
      0.38,
      -1.78,
      -0.2,
    );
    block(
      "cherry",
      "cherry offcut",
      "rosewood_veneer1",
      0xe0_a0_80,
      [0.2, 0.035, 0.055],
      0.7,
      -1.86,
      0.75,
    );

    const tape = model("measuring_tape_01");
    const size = modelSize("measuring_tape_01");
    tape.position.y = -size.y / 2;
    const tapeRoot = new THREE.Group();
    tapeRoot.add(tape);
    this.graspable(
      "tape",
      "tape measure",
      tapeRoot,
      size.clone().multiplyScalar(0.5),
      0.78,
      -2.12,
      1.2,
      400,
    );
    return this.items;
  }

  private graspable(
    id: string,
    name: string,
    object: THREE.Object3D,
    half: THREE.Vector3,
    x: number,
    z: number,
    rot: number,
    density: number,
  ) {
    const home = new THREE.Vector3(x, BENCH_TOP + half.y + 0.002, z);
    const body = this.dynamic(
      object,
      RAPIER.ColliderDesc.cuboid(half.x, half.y, half.z)
        .setDensity(density)
        .setFriction(0.8),
      home,
      rot,
    );
    this.items.push({ id, name, body, half, home, rot });
  }

  // The crate's collider is open on top so things can drop in.
  private hollowCrate(x: number, z: number, size: THREE.Vector3) {
    const [w, d] = [size.z, size.x]; // rotated 90 degrees
    const h = size.y;
    const t = 0.012;
    this.fixedBox(
      { x, y: BENCH_TOP + t / 2, z },
      { x: w / 2, y: t / 2, z: d / 2 },
    );
    this.fixedBox(
      { x: x - w / 2 + t / 2, y: BENCH_TOP + h / 2, z },
      { x: t / 2, y: h / 2, z: d / 2 },
    );
    this.fixedBox(
      { x: x + w / 2 - t / 2, y: BENCH_TOP + h / 2, z },
      { x: t / 2, y: h / 2, z: d / 2 },
    );
    this.fixedBox(
      { x, y: BENCH_TOP + h / 2, z: z - d / 2 + t / 2 },
      { x: w / 2, y: h / 2, z: t / 2 },
    );
    this.fixedBox(
      { x, y: BENCH_TOP + h / 2, z: z + d / 2 - t / 2 },
      { x: w / 2, y: h / 2, z: t / 2 },
    );
  }

  private furnish() {
    this.place("drill_press_01", {
      x: -0.85,
      z: -2.15,
      y: BENCH_TOP,
      rot: 0.25,
    });
    this.place("bench_vice_01", {
      x: 1.45,
      z: -1.78,
      y: BENCH_TOP,
      rot: Math.PI,
    });
    this.place("hand_plane_no4", { x: 1.12, z: -2.0, y: BENCH_TOP, rot: 0.5 });
    const hammer = model("wooden_hammer_01");
    hammer.rotation.set(-Math.PI / 2, 0, 0.4);
    hammer.position.set(1.3, BENCH_TOP + 0.012, -2.35);
    this.add(hammer);
    const saw = this.place(
      "handsaw_wood",
      { x: 1.35, z: -D / 2 + 0.03, y: 1.35, rot: Math.PI / 2 },
      { collide: false },
    );
    saw.rotation.z = 0.05;

    this.place("tool_cart", { x: 2.55, z: -2.08 });
    this.place("metal_tool_chest", { x: -3.05, z: -1.95, rot: Math.PI / 2 });
    this.place("steel_frame_shelves_01", {
      x: -3.22,
      z: -0.2,
      rot: Math.PI / 2,
    });
    this.place("cardboard_box_01", { x: -3.2, z: 1.05, rot: 1.4 });
    this.place("cardboard_box_01", {
      x: -3.18,
      z: 1.08,
      y: modelSize("cardboard_box_01").y,
      rot: 1.75,
    });
    this.place("wooden_crate_01", { x: 2.9, z: 1.9, rot: -0.2 });
  }

  private tableSaw(x: number, z: number) {
    const paint = new THREE.MeshStandardMaterial({
      // Safety yellow, so the saw stands out on the grey floor on camera.
      color: 0xf2_c1_1d,
      roughness: 0.55,
    });
    const iron = new THREE.MeshStandardMaterial({
      color: 0x9a_9d_a0,
      roughness: 0.32,
      metalness: 0.85,
    });
    const dark = new THREE.MeshStandardMaterial({
      color: 0x1f_20_22,
      roughness: 0.6,
    });
    const blade = new THREE.MeshStandardMaterial({
      color: 0xd8_da_dc,
      roughness: 0.18,
      metalness: 1,
    });
    const accent = new THREE.MeshStandardMaterial({
      color: 0xd9_77_4b,
      roughness: 0.5,
    });
    const group = new THREE.Group();
    const add = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      p: [number, number, number],
    ) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(...p);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
      return m;
    };
    add(new RoundedBoxGeometry(0.56, 0.78, 0.56, 3, 0.02), paint, [0, 0.39, 0]);
    add(new THREE.BoxGeometry(0.5, 0.06, 0.5), dark, [0, 0.03, 0]);
    add(worldBox(1.0, 0.04, 0.72), iron, [0, 0.8, 0]);
    const disc = add(
      new THREE.CylinderGeometry(0.127, 0.127, 0.003, 64),
      blade,
      [0, 0.79, 0],
    );
    disc.rotation.z = Math.PI / 2;
    add(new THREE.BoxGeometry(0.012, 0.006, 0.3), dark, [0, 0.821, 0]);
    add(new THREE.BoxGeometry(0.05, 0.07, 0.76), accent, [0.26, 0.855, 0]);
    add(new THREE.BoxGeometry(1.16, 0.05, 0.05), iron, [0, 0.77, 0.39]);
    const wheel = add(
      new THREE.CylinderGeometry(0.06, 0.06, 0.03, 32),
      dark,
      [0, 0.5, 0.295],
    );
    wheel.rotation.x = Math.PI / 2;
    group.position.set(x, 0, z);
    this.add(group);
    const body = this.fixedBox({ x, y: 0.41, z }, { x: 0.5, y: 0.41, z: 0.38 });
    this.saw = { group, body, at: new THREE.Vector3(x, 0, z) };
  }

  private lumber(x: number, z: number) {
    const woods = [
      surface("oak_veneer_01", [1, 1], { color: 0xf0_dc_c0 }),
      surface("black_oak_veneer", [1, 1], { color: 0xc8_a8_88 }),
      surface("rosewood_veneer1", [1, 1], { color: 0xe8_b8_98 }),
    ];
    const sticker = new THREE.MeshStandardMaterial({
      color: 0x9c_84_66,
      roughness: 0.9,
    });
    let y = 0.04;
    for (let layer = 0; layer < 5; layer++) {
      for (let i = 0; i < 3; i++) {
        const mesh = new THREE.Mesh(
          worldBox(2.2, 0.026, 0.17, 0.6),
          woods[(layer + i) % 3],
        );
        mesh.position.set(
          x + (Math.random() - 0.5) * 0.06,
          y + 0.013,
          z - 0.2 + i * 0.19,
        );
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        this.add(mesh);
      }
      for (const sx of [-0.8, 0, 0.8]) {
        const s = new THREE.Mesh(
          new THREE.BoxGeometry(0.04, 0.02, 0.62),
          sticker,
        );
        s.position.set(x + sx, y - 0.01, z);
        s.castShadow = true;
        this.add(s);
      }
      y += 0.046;
    }
    this.fixedBox({ x, y: y / 2, z }, { x: 1.12, y: y / 2, z: 0.31 });
  }
}

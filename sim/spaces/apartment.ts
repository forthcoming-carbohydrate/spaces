import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { modelSize, surface } from "../engine/assets";
import { SimSpace, worldBox } from "../engine/space";
import type { Room } from "../engine/space";
import { securityCamera } from "../devices/camera";
import { thermostat } from "../devices/sensors";
import { Dirt, Vacuum } from "../devices/vacuum";

const W = 9;
const D = 6;
const H = 2.7;
const PARTITION_X = 0.6;

// Kept off the walls, where cabinets and furniture stand.
function randomPointIn(room: Room) {
  return new THREE.Vector2(
    THREE.MathUtils.lerp(room.min.x + 0.6, room.max.x - 0.6, Math.random()),
    THREE.MathUtils.lerp(room.min.y + 0.6, room.max.y - 0.6, Math.random()),
  );
}

export class Apartment extends SimSpace {
  readonly id = "home";
  readonly name = "Apartment";
  readonly blurb = "Open-plan apartment with a robot vacuum";
  private dirt!: Dirt;

  build() {
    this.scene.background = new THREE.Color(0xee_eb_e5);
    this.overview = {
      position: new THREE.Vector3(4.5, 7.5, 8.5),
      target: new THREE.Vector3(0, 0.3, -0.2),
    };
    this.bounds = {
      min: new THREE.Vector2(-W / 2, -D / 2),
      max: new THREE.Vector2(W / 2, D / 2),
    };
    this.rooms.push(
      {
        name: "Living room",
        min: new THREE.Vector2(-W / 2, -D / 2),
        max: new THREE.Vector2(PARTITION_X, D / 2),
      },
      {
        name: "Kitchen",
        min: new THREE.Vector2(PARTITION_X, -D / 2),
        max: new THREE.Vector2(W / 2, D / 2),
      },
    );
    this.lights(6.5, [4, 8, 6], 2.1);

    this.shell();
    this.living();
    this.kitchen();
    this.dining();

    this.dirt = new Dirt(this);
    const free = (p: THREE.Vector2) => this.roomAt(p.x, p.y) !== undefined;
    this.dirt.spill(new THREE.Vector2(2.6, 0.5), 0.9, 160, free);
    this.dirt.spill(new THREE.Vector2(2.4, -2.0), 0.5, 90, free);
    this.dirt.spill(new THREE.Vector2(-0.8, 0.9), 0.6, 80, free);
    this.dirt.spill(new THREE.Vector2(-3.4, 1.8), 0.5, 60, free);

    this.devices.push(
      new Vacuum(this, this.dirt, { x: -0.3, z: -D / 2 + 0.08, heading: 0 }),
      securityCamera(this, {
        id: "living-cam",
        name: "Living room camera",
        area: "Living room",
        position: [-W / 2 + 0.15, 2.35, -D / 2 + 0.15],
        target: [-1.2, 0.2, 1.2],
        fov: 84,
      }),
      securityCamera(this, {
        id: "kitchen-cam",
        name: "Kitchen camera",
        area: "Kitchen",
        position: [W / 2 - 0.12, 2.35, D / 2 - 0.4],
        target: [2.4, 0.3, -1.9],
        fov: 84,
      }),
      thermostat(this, {
        id: "thermostat",
        area: "Living room",
        position: [PARTITION_X - 0.06, 1.45, -2.0],
        facing: -Math.PI / 2,
      }),
    );
  }

  override worldActions() {
    return [
      {
        id: "spill",
        label: "Spill crumbs",
        run: () => {
          this.spill();
        },
      },
    ];
  }

  spill() {
    const room = this.rooms[Math.floor(Math.random() * this.rooms.length)];
    if (!room) {
      return null;
    }
    this.dirt.spill(randomPointIn(room), 0.5, 90, () => true);
    return room.name;
  }

  // Several heavy spills of bigger debris, so a 640×360 camera across the
  // room can make them out against the parquet.
  makeMess(roomName = "Kitchen") {
    const room = this.rooms.find((r) => r.name === roomName);
    if (!room) {
      return;
    }
    for (let i = 0; i < 3; i++) {
      this.dirt.spill(randomPointIn(room), 0.45, 160, () => true, 3);
    }
  }

  cleanFloor() {
    this.dirt.clear();
  }

  private shell() {
    const parquet = surface("herringbone_parquet", [1, 1], {
      color: 0xf4_e6_d2,
    });
    const plaster = surface("white_plaster_02", [1, 1], {
      color: 0xf3_ee_e6,
      paint: true,
      normalScale: new THREE.Vector2(0.5, 0.5),
    });
    const plinth = new THREE.MeshStandardMaterial({
      color: 0x3a_36_32,
      roughness: 0.9,
    });
    this.slab([W, 0.1, D], [0, -0.05, 0], parquet, { uvScale: 1.6 });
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
    // Ceiling: only the room's own cameras ever see it.
    this.wall([W + 2 * t, t, D + 2 * t], [0, H + t / 2, 0], [0, 1, 0], plaster);
    this.slab([0.1, H, 1.4], [PARTITION_X, H / 2, -D / 2 + 0.7], plaster, {
      uvScale: 2,
    });
    const skirting = new THREE.MeshStandardMaterial({
      color: 0xf7_f4_ef,
      roughness: 0.5,
    });
    this.slab([W, 0.08, 0.015], [0, 0.04, -D / 2 + 0.0075], skirting, {
      collide: false,
    });
    this.slab([0.015, 0.08, D], [-W / 2 + 0.0075, 0.04, 0], skirting, {
      collide: false,
    });
  }

  private living() {
    // No collider: the vacuum drives over the rug.
    const rug = new THREE.Mesh(
      worldBox(2.2, 0.004, 3.0, 0.7),
      surface("poly_wool_herringbone", [1, 1], { color: 0xe8_e0_d4 }),
    );
    rug.position.set(-2.7, 0.002, -0.4);
    rug.receiveShadow = true;
    this.add(rug);

    this.place("modern_wooden_cabinet", {
      x: -W / 2 + 0.28,
      z: -0.4,
      rot: Math.PI / 2,
    });
    this.tv(-W / 2 + 0.3, -0.4);
    this.place(
      "potted_plant_04",
      {
        x: -W / 2 + 0.3,
        z: 0.5,
        y: modelSize("modern_wooden_cabinet").y,
        rot: 0.5,
      },
      { collide: false },
    );
    this.place("sofa_02", { x: -1.45, z: -0.4, rot: -Math.PI / 2 });
    this.place("modern_coffee_table_01", {
      x: -2.8,
      z: -0.4,
      rot: Math.PI / 2,
    });
    this.place("mid_century_lounge_chair", {
      x: -3.55,
      z: -2.25,
      rot: Math.PI / 4,
    });
    this.place("potted_plant_01", { x: -W / 2 + 0.38, z: 2.55, rot: 1.0 });
    this.place("wooden_display_shelves_01", {
      x: -1.7,
      z: -D / 2 + 0.2,
      rot: Math.PI / 2,
    });
    this.place(
      "ceramic_vase_01",
      {
        x: -1.45,
        z: -D / 2 + 0.2,
        y: modelSize("wooden_display_shelves_01").y,
      },
      { collide: false },
    );
    this.place(
      "modern_ceiling_lamp_01",
      { x: -2.8, z: -0.4, y: H - modelSize("modern_ceiling_lamp_01").y },
      { collide: false },
    );
    const lamp = new THREE.PointLight(0xff_dc_b0, 1.6, 5, 2);
    lamp.position.set(-2.8, H - 0.95, -0.4);
    this.add(lamp);
  }

  private tv(x: number, z: number) {
    const glass = new THREE.MeshPhysicalMaterial({
      color: 0x0c_0d_0f,
      roughness: 0.08,
      clearcoat: 1,
      metalness: 0.2,
    });
    const frame = new THREE.MeshStandardMaterial({
      color: 0x22_23_26,
      roughness: 0.5,
    });
    const top = modelSize("modern_wooden_cabinet").y;
    const panel = new THREE.Mesh(
      new RoundedBoxGeometry(0.035, 0.72, 1.26, 2, 0.008),
      frame,
    );
    panel.position.set(x, top + 0.09 + 0.36, z);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 0.68), glass);
    screen.rotation.y = Math.PI / 2;
    screen.position.set(x + 0.0181, top + 0.09 + 0.36, z);
    const stand = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.09, 0.32),
      frame,
    );
    stand.position.set(x - 0.01, top + 0.045, z);
    for (const m of [panel, stand]) {
      m.castShadow = true;
      this.add(m);
    }
    this.add(screen);
  }

  private kitchen() {
    const paint = new THREE.MeshStandardMaterial({
      color: 0x7d_8a_7a,
      roughness: 0.55,
    });
    const kick = new THREE.MeshStandardMaterial({
      color: 0x2c_2d_2b,
      roughness: 0.8,
    });
    const marble = surface("marble_01", [1, 1], { roughness: 0.25 });
    const steel = new THREE.MeshStandardMaterial({
      color: 0xc8_ca_cc,
      roughness: 0.28,
      metalness: 0.9,
    });
    const glass = new THREE.MeshPhysicalMaterial({
      color: 0x11_12_14,
      roughness: 0.1,
      clearcoat: 1,
    });
    const brass = new THREE.MeshStandardMaterial({
      color: 0xc9_a4_6a,
      roughness: 0.3,
      metalness: 1,
    });
    const x0 = PARTITION_X + 0.15;
    const x1 = W / 2 - 0.8;
    const len = x1 - x0;
    const cx = (x0 + x1) / 2;
    const z = -D / 2 + 0.31;

    this.slab([len, 0.1, 0.54], [cx, 0.05, z - 0.03], kick);
    const doors = Math.round(len / 0.6);
    const dw = len / doors;
    for (let i = 0; i < doors; i++) {
      const dx = x0 + dw * (i + 0.5);
      this.slab([dw - 0.006, 0.56, 0.6], [dx, 0.1 + 0.28 + 0.003, z], paint, {
        collide: false,
      });
      this.slab(
        [dw - 0.006, 0.17, 0.6],
        [dx, 0.1 + 0.56 + 0.09 + 0.006, z],
        paint,
        { collide: false },
      );
      const pull = new THREE.Mesh(
        new THREE.CylinderGeometry(0.006, 0.006, 0.16, 12),
        brass,
      );
      pull.rotation.z = Math.PI / 2;
      pull.position.set(dx, 0.83, z + 0.305);
      this.add(pull);
    }
    this.fixedBox({ x: cx, y: 0.45, z }, { x: len / 2, y: 0.45, z: 0.3 });
    this.slab([len + 0.02, 0.03, 0.64], [cx, 0.915, z + 0.01], marble, {
      collide: false,
      uvScale: 1.4,
    });
    for (let i = 0; i < doors; i++) {
      this.slab(
        [dw - 0.006, 0.7, 0.34],
        [x0 + dw * (i + 0.5), 1.85, -D / 2 + 0.17],
        paint,
        { collide: false },
      );
    }
    const sinkX = cx - len * 0.22;
    const sink = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.004, 0.36), steel);
    sink.position.set(sinkX, 0.932, z + 0.02);
    this.add(sink);
    const spout = new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CubicBezierCurve3(
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, 0.38, 0),
          new THREE.Vector3(0, 0.38, 0.2),
          new THREE.Vector3(0, 0.26, 0.2),
        ),
        24,
        0.011,
        12,
      ),
      brass,
    );
    spout.position.set(sinkX, 0.93, z - 0.24);
    spout.castShadow = true;
    this.add(spout);
    const hob = new THREE.Mesh(
      new RoundedBoxGeometry(0.6, 0.008, 0.5, 2, 0.003),
      glass,
    );
    hob.position.set(cx + len * 0.25, 0.934, z + 0.02);
    this.add(hob);
    for (const [hx, hz, r] of [
      [-0.15, -0.1, 0.09],
      [0.15, -0.1, 0.07],
      [-0.15, 0.12, 0.07],
      [0.15, 0.12, 0.09],
    ] as const) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(r, 0.002, 6, 48),
        new THREE.MeshBasicMaterial({ color: 0x3a_3b_3e }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(cx + len * 0.25 + hx, 0.939, z + 0.02 + hz);
      this.add(ring);
    }
    const fridge = new THREE.Mesh(
      new RoundedBoxGeometry(0.72, 2.0, 0.66, 3, 0.02),
      steel,
    );
    fridge.position.set(W / 2 - 0.4, 1.0, -D / 2 + 0.34);
    fridge.castShadow = true;
    fridge.receiveShadow = true;
    this.add(fridge);
    this.fixedBox(
      { x: W / 2 - 0.4, y: 1, z: -D / 2 + 0.34 },
      { x: 0.36, y: 1, z: 0.33 },
    );
    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 0.6, 0.03),
      new THREE.MeshStandardMaterial({ color: 0x2b_2c_2f, roughness: 0.4 }),
    );
    handle.position.set(W / 2 - 0.7, 1.25, -D / 2 + 0.69);
    this.add(handle);
  }

  private dining() {
    const scale = 0.76;
    const tx = 2.6;
    const tz = 0.5;
    this.place(
      "painted_wooden_table",
      { x: tx, z: tz, scale },
      { collide: false },
    );
    // Only the trestle legs reach the floor, so the vacuum can get under the table.
    const size = modelSize("painted_wooden_table").multiplyScalar(scale);
    for (const sx of [-1, 1]) {
      this.fixedBox(
        { x: tx + sx * (size.x / 2 - 0.2), y: 0.35, z: tz },
        { x: 0.06, y: 0.35, z: size.z / 2 - 0.12 },
      );
    }
    for (const [cx, cz, rot] of [
      [tx - 0.45, tz - 0.62, 0],
      [tx + 0.45, tz - 0.62, 0],
      [tx - 0.45, tz + 0.62, Math.PI],
      [tx + 0.45, tz + 0.62, Math.PI],
    ] as const) {
      this.place("dining_chair_02", {
        x: cx,
        z: cz,
        rot: rot + (Math.random() - 0.5) * 0.12,
      });
    }
    this.place(
      "modern_ceiling_lamp_01",
      { x: tx, z: tz, y: H - modelSize("modern_ceiling_lamp_01").y },
      { collide: false },
    );
    const lamp = new THREE.PointLight(0xff_dc_b0, 1.6, 5, 2);
    lamp.position.set(tx, H - 0.95, tz);
    this.add(lamp);
    this.place("potted_plant_02", { x: W / 2 - 0.5, z: D / 2 - 0.5, rot: 0.6 });
  }
}

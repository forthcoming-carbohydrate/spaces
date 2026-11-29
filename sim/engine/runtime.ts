import RAPIER from "@dimforge/rapier3d-compat";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { FRAME_HEIGHT, FRAME_WIDTH } from "../devices/camera";
import { Apartment } from "../spaces/apartment";
import { Woodshop } from "../spaces/woodshop";
import { loadAssets } from "./assets";
import { Gateway } from "./gateway";
import type { SimDevice, SimSpace } from "./space";

const CAPTURE_FPS = 6;
const LETTERBOX = 0xe4_e0_d9;

type Feed = {
  space: SimSpace;
  device: SimDevice;
  camera: THREE.PerspectiveCamera;
  canvas: OffscreenCanvas;
  next: number;
  encoding: boolean;
};

// Owns the renderer and steps every space, visible or not: the spaces keep
// running (and streaming) while you look at the Spaces app in another tab.
export class Runtime {
  readonly renderer: THREE.WebGLRenderer;
  spaces: Array<SimSpace> = [];
  gateways = new Map<string, Gateway>();
  active!: SimSpace;
  // Device id whose camera fills the view, or null for the free orbit view.
  viewing: string | null = null;
  timeScale = 1;

  private camera = new THREE.PerspectiveCamera(40, 1, 0.05, 100);
  private controls: OrbitControls;
  private poses = new Map<
    string,
    { position: THREE.Vector3; target: THREE.Vector3 }
  >();
  private feeds: Array<Feed> = [];
  private last = performance.now();
  private listeners = new Set<() => void>();
  private frameListeners = new Set<
    (deviceId: string, frame: OffscreenCanvas) => void
  >();

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.AgXToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.maxPolarAngle = Math.PI * 0.46;
    this.controls.minDistance = 1.5;
    this.controls.maxDistance = 16;
  }

  async init(onProgress: (fraction: number) => void) {
    await Promise.all([RAPIER.init(), loadAssets(onProgress)]);
    const first = new Woodshop(this.renderer);
    this.spaces = [first, new Apartment(this.renderer)];
    for (const space of this.spaces) {
      space.build();
      // Let objects settle before anyone looks.
      space.step(0.5);
      for (const device of space.devices) {
        if (device.descriptor.video && device.camera) {
          this.feeds.push({
            space,
            device,
            camera: device.camera,
            canvas: new OffscreenCanvas(FRAME_WIDTH, FRAME_HEIGHT),
            next: 0,
            encoding: false,
          });
        }
      }
      this.gateways.set(space.id, new Gateway(space, () => this.emit()));
    }
    this.show(first.id);
    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  start() {
    const frame = (t: number) => {
      if (!document.hidden) {
        this.tick(t);
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    // rAF stops in background tabs; worker timers don't, so the world keeps going.
    const worker = new Worker(
      URL.createObjectURL(
        new Blob(["setInterval(() => postMessage(0), 33)"], {
          type: "text/javascript",
        }),
      ),
    );
    worker.onmessage = () => {
      if (document.hidden) {
        this.tick(performance.now());
      }
    };
    setInterval(() => this.emit(), 250);
  }

  show(spaceId: string) {
    if (this.active) {
      this.poses.set(this.active.id, {
        position: this.camera.position.clone(),
        target: this.controls.target.clone(),
      });
    }
    const next = this.spaces.find((s) => s.id === spaceId) ?? this.spaces[0];
    if (!next) {
      return;
    }
    this.active = next;
    const pose = this.poses.get(this.active.id) ?? this.active.overview;
    this.camera.position.copy(pose.position);
    this.controls.target.copy(pose.target);
    this.controls.update();
    this.viewing = null;
    this.emit();
  }

  view(deviceId: string | null) {
    this.viewing = deviceId;
    this.controls.enabled = deviceId === null;
    this.emit();
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  onFrame(listener: (deviceId: string, frame: OffscreenCanvas) => void) {
    this.frameListeners.add(listener);
    return () => {
      this.frameListeners.delete(listener);
    };
  }

  private emit() {
    for (const listener of this.listeners) {
      listener();
    }
  }

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Centre the room in the space left of the devices panel.
    const panel = w > 760 ? 320 : 0;
    this.camera.setViewOffset(w + panel, h, panel, 0, w, h);
    this.camera.updateProjectionMatrix();
  }

  private tick(now: number) {
    const dt = Math.min((now - this.last) / 1000, 0.1);
    this.last = now;
    for (const space of this.spaces) {
      space.step(dt * this.timeScale);
    }
    this.capture(now);
    if (!document.hidden) {
      this.draw();
    }
  }

  // Render due device cameras into the corner of the canvas and copy the
  // pixels out before the main view paints over them.
  private capture(now: number) {
    const pr = this.renderer.getPixelRatio();
    const r = this.renderer;
    let budget = 3;
    for (const feed of this.feeds) {
      if (now < feed.next || budget === 0) {
        continue;
      }
      budget--;
      feed.next = now + 1000 / CAPTURE_FPS;
      feed.space.cutaway(null);
      r.setScissorTest(true);
      r.setViewport(0, 0, FRAME_WIDTH / pr, FRAME_HEIGHT / pr);
      r.setScissor(0, 0, FRAME_WIDTH / pr, FRAME_HEIGHT / pr);
      r.render(feed.space.scene, feed.camera);
      const ctx = feed.canvas.getContext("2d");
      if (!ctx) {
        continue;
      }
      ctx.drawImage(
        this.canvas,
        0,
        this.canvas.height - FRAME_HEIGHT,
        FRAME_WIDTH,
        FRAME_HEIGHT,
        0,
        0,
        FRAME_WIDTH,
        FRAME_HEIGHT,
      );
      for (const listener of this.frameListeners) {
        listener(feed.device.descriptor.id, feed.canvas);
      }
      this.upload(feed);
    }
    r.setScissorTest(false);
  }

  private upload(feed: Feed) {
    const gateway = this.gateways.get(feed.space.id);
    if (!gateway?.online || feed.encoding) {
      return;
    }
    feed.encoding = true;
    void feed.canvas
      .convertToBlob({ type: "image/jpeg", quality: 0.78 })
      .then((blob) => blob.arrayBuffer())
      .then((buf) =>
        gateway.sendFrame(feed.device.descriptor.id, new Uint8Array(buf)),
      )
      .finally(() => {
        feed.encoding = false;
      });
  }

  private draw() {
    const r = this.renderer;
    const { clientWidth: w, clientHeight: h } = this.canvas;
    const device = this.viewing
      ? this.active.devices.find((d) => d.descriptor.id === this.viewing)
      : undefined;
    if (device?.camera) {
      // Letterboxed, exactly what the device sees.
      this.active.cutaway(null);
      const scale = Math.min(w / FRAME_WIDTH, h / FRAME_HEIGHT) * 0.9;
      const fw = FRAME_WIDTH * scale;
      const fh = FRAME_HEIGHT * scale;
      r.setScissorTest(false);
      r.setViewport(0, 0, w, h);
      r.setClearColor(LETTERBOX);
      r.clear();
      r.setScissorTest(true);
      r.setViewport((w - fw) / 2, (h - fh) / 2, fw, fh);
      r.setScissor((w - fw) / 2, (h - fh) / 2, fw, fh);
      r.render(this.active.scene, device.camera);
      r.setScissorTest(false);
      return;
    }
    this.controls.update();
    this.active.cutaway(this.camera);
    r.setViewport(0, 0, w, h);
    r.render(this.active.scene, this.camera);
  }
}

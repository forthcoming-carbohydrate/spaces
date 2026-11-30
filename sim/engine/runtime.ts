import RAPIER from "@dimforge/rapier3d-compat";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { PANEL_WIDTH } from "@/lib/simulation-support";
import type { ToSimulator } from "@/lib/simulation-support";
import { FRAME_HEIGHT, FRAME_WIDTH } from "../devices/camera";
import { Apartment } from "../spaces/apartment";
import { outbuildingsHub } from "../spaces/outbuildings";
import { Woodshop } from "../spaces/woodshop";
import { loadAssets } from "./assets";
import { Gateway } from "./gateway";
import type { SimDevice, SimSpace } from "./space";

export type SimMode = ToSimulator["mode"];

export type DeviceGroup = {
  id: string;
  name: string;
  blurb: string;
  devices: Array<SimDevice>;
};

const THUMBNAIL_FPS = 6;

const LETTERBOX = 0xe4_e0_d9;

type Feed = {
  space: SimSpace;
  device: SimDevice;
  camera: THREE.PerspectiveCamera;
  canvas: OffscreenCanvas;
  next: number;
};

type CaptureRequest = {
  feed: Feed;
  resolve: (jpeg: Uint8Array) => void;
  reject: (error: Error) => void;
};

export class Runtime {
  readonly renderer: THREE.WebGLRenderer;
  spaces: Array<SimSpace> = [];
  woodshop: Woodshop | null = null;
  apartment: Apartment | null = null;
  groups: Array<DeviceGroup> = [];
  gateways = new Map<string, Gateway>();
  active!: SimSpace;
  viewing: string | null = null;
  timeScale = 1;
  // "panel" shows only the device list, and "hidden" draws nothing but
  // requested camera stills.
  mode: SimMode = "full";

  private camera = new THREE.PerspectiveCamera(40, 1, 0.05, 100);
  private controls: OrbitControls;
  private poses = new Map<
    string,
    { position: THREE.Vector3; target: THREE.Vector3 }
  >();
  private feeds: Array<Feed> = [];
  private captures: Array<CaptureRequest> = [];
  private shownThumbnails = new Set<string>();
  private size = { width: FRAME_WIDTH, height: FRAME_HEIGHT };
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
    this.woodshop = new Woodshop(this.renderer);
    this.apartment = new Apartment(this.renderer);
    this.spaces = [this.woodshop, this.apartment];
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
          });
        }
      }
      this.gateways.set(
        space.id,
        new Gateway(
          space,
          () => this.emit(),
          (deviceId) => this.captureFrame(deviceId),
        ),
      );
    }
    const hub = outbuildingsHub();
    this.gateways.set(hub.id, new Gateway(hub, () => this.emit()));
    this.groups = [
      ...this.spaces.map(({ id, name, blurb, devices }) => ({
        id,
        name,
        blurb,
        devices,
      })),
      {
        id: hub.id,
        name: "Outbuildings",
        blurb: "Garage and greenhouse, not in a space yet",
        devices: hub.devices,
      },
    ];
    this.show(this.woodshop.id);
    new ResizeObserver(() => this.resize()).observe(this.canvas);
  }

  start() {
    // rAF's own timestamp can be older than the worker's last tick.
    const frame = () => {
      this.tick(performance.now());
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    // rAF stops in background tabs and is throttled in hidden iframes; worker
    // timers aren't, so they step the world whenever rAF falls behind.
    const worker = new Worker(
      URL.createObjectURL(
        new Blob(["setInterval(() => postMessage(0), 33)"], {
          type: "text/javascript",
        }),
      ),
    );
    worker.onmessage = () => {
      const now = performance.now();
      if (now - this.last > 50) {
        this.tick(now);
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
    this.controls.enabled = true;
    this.emit();
  }

  setMode(mode: SimMode) {
    this.mode = mode;
    this.resize();
    this.emit();
  }

  showThumbnail(deviceId: string, shown: boolean) {
    if (shown) {
      this.shownThumbnails.add(deviceId);
    } else {
      this.shownThumbnails.delete(deviceId);
    }
  }

  captureFrame(deviceId: string) {
    const feed = this.feeds.find((f) => f.device.descriptor.id === deviceId);
    if (!feed) {
      return Promise.reject(new Error("Device has no camera"));
    }
    return new Promise<Uint8Array>((resolve, reject) => {
      this.captures.push({ feed, resolve, reject });
    });
  }

  view(deviceId: string | null) {
    const space = this.spaces.find((s) =>
      s.devices.some((d) => d.descriptor.id === deviceId),
    );
    if (space && space !== this.active) {
      this.show(space.id);
    }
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
    const { clientWidth, clientHeight } = this.canvas;
    if (clientWidth === 0 || clientHeight === 0) {
      return;
    }
    // Camera stills are read back from the canvas, so its drawing buffer must
    // hold one. Scaling both sides keeps the view's proportions.
    const pr = this.renderer.getPixelRatio();
    const scale = Math.max(
      1,
      FRAME_WIDTH / (clientWidth * pr),
      FRAME_HEIGHT / (clientHeight * pr),
    );
    const w = clientWidth * scale;
    const h = clientHeight * scale;
    this.size = { width: w, height: h };
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Centre the room in the space left of the devices panel.
    const panel = this.mode === "full" ? PANEL_WIDTH * scale : 0;
    this.camera.setViewOffset(w + panel, h, panel, 0, w, h);
    this.camera.updateProjectionMatrix();
  }

  private tick(now: number) {
    const dt = Math.min(Math.max(now - this.last, 0) / 1000, 0.1);
    this.last = now;
    for (const space of this.spaces) {
      space.step(dt * this.timeScale);
    }
    this.takeStills();
    if (this.mode !== "hidden" && !document.hidden) {
      this.renderThumbnails(now);
    }
    if ((this.mode === "full" || this.mode === "world") && !document.hidden) {
      this.draw();
    }
  }

  private takeStills() {
    for (const { feed, resolve, reject } of this.captures.splice(0)) {
      try {
        this.renderFeed(feed);
        // Copy before encoding so the next tick can't change the still.
        const still = new OffscreenCanvas(FRAME_WIDTH, FRAME_HEIGHT);
        const ctx = still.getContext("2d");
        if (!ctx) {
          throw new Error("Couldn't copy the camera image");
        }
        ctx.drawImage(feed.canvas, 0, 0);
        still
          .convertToBlob({ type: "image/jpeg", quality: 0.78 })
          .then((blob) => blob.arrayBuffer())
          .then((buf) => resolve(new Uint8Array(buf)), reject);
      } catch (error) {
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    }
  }

  private renderThumbnails(now: number) {
    let budget = 3;
    for (const feed of this.feeds) {
      if (
        now < feed.next ||
        budget === 0 ||
        !this.shownThumbnails.has(feed.device.descriptor.id)
      ) {
        continue;
      }
      budget--;
      feed.next = now + 1000 / THUMBNAIL_FPS;
      this.renderFeed(feed);
      for (const listener of this.frameListeners) {
        listener(feed.device.descriptor.id, feed.canvas);
      }
    }
  }

  // Render a device camera into the corner of the canvas and copy the pixels
  // out before the main view paints over them.
  private renderFeed(feed: Feed) {
    const pr = this.renderer.getPixelRatio();
    const r = this.renderer;
    feed.space.cutaway(null);
    r.setScissorTest(true);
    r.setViewport(0, 0, FRAME_WIDTH / pr, FRAME_HEIGHT / pr);
    r.setScissor(0, 0, FRAME_WIDTH / pr, FRAME_HEIGHT / pr);
    r.render(feed.space.scene, feed.camera);
    r.setScissorTest(false);
    feed.canvas
      .getContext("2d")
      ?.drawImage(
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
  }

  private draw() {
    const r = this.renderer;
    const { width: w, height: h } = this.size;
    const device = this.viewing
      ? this.active.devices.find((d) => d.descriptor.id === this.viewing)
      : undefined;
    if (device?.camera) {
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

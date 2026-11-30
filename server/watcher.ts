import type { Device } from "../src/lib/device-schema";
import type { Space, WatchStatus } from "../src/lib/space-schema";
import type { HardwareLink } from "./hardware";
import type {
  PhysicalModel,
  PhysicalStream,
  PhysicalTask,
} from "./physical-model";
import type { DeviceStore, SpaceStore } from "./store";

export type FrameLink = Pick<HardwareLink, "liveDevice" | "captureFrame">;

export type WatchOptions = {
  intervalMs: number;
  durationMs: number;
  now: () => number;
};

// Every model call is billed, so a watch samples every few seconds and stops
// on its own after ten minutes unless the owner starts it again.
export const defaultWatchOptions: WatchOptions = {
  intervalMs: 5000,
  durationMs: 10 * 60_000,
  now: Date.now,
};

type CameraStream = {
  deviceName: string;
  instructions: string;
  stream: PhysicalStream;
};

type Watch = {
  startedAt: number;
  stopsAt: number;
  timer: Timer;
  sampling: Promise<void> | undefined;
  streams: Map<string, CameraStream>;
};

const idle: WatchStatus = {
  running: false,
  startedAt: null,
  stopsAt: null,
  streams: [],
};

function taskFor(space: Space, device: Device, link: FrameLink): PhysicalTask {
  const area = link.liveDevice(device.id)?.area;
  return {
    instructions: space.instructions,
    camera: area ? `${device.name} (${area})` : device.name,
  };
}

// Runs a space's physical model: one stream per camera, since the model takes
// a single video stream, with each output stored as a finding.
export function createWatchers(
  store: SpaceStore & DeviceStore,
  model: PhysicalModel,
  link: FrameLink,
  options: WatchOptions = defaultWatchOptions,
) {
  const watches = new Map<string, Watch>();

  function status(spaceId: string): WatchStatus {
    const watch = watches.get(spaceId);
    if (!watch) {
      return idle;
    }
    return {
      running: true,
      startedAt: watch.startedAt,
      stopsAt: watch.stopsAt,
      streams: [...watch.streams].map(([deviceId, s]) => ({
        deviceId,
        deviceName: s.deviceName,
        ...s.stream.stats,
      })),
    };
  }

  function stop(spaceId: string) {
    const watch = watches.get(spaceId);
    if (watch) {
      clearInterval(watch.timer);
      watches.delete(spaceId);
    }
    return idle;
  }

  async function syncStreams(watch: Watch, space: Space) {
    for (const deviceId of watch.streams.keys()) {
      if (!space.deviceIds.includes(deviceId)) {
        watch.streams.delete(deviceId);
      }
    }
    for (const device of await store.listDevices({ spaceId: space.id })) {
      const current = watch.streams.get(device.id);
      // Only the owner's edits reopen a stream, which wipes the model's
      // memory; a camera dropping offline for a moment shouldn't.
      if (
        current?.instructions === space.instructions &&
        current.deviceName === device.name
      ) {
        continue;
      }
      if (current || link.liveDevice(device.id)?.video) {
        watch.streams.set(device.id, {
          deviceName: device.name,
          instructions: space.instructions,
          stream: model.open(taskFor(space, device, link)),
        });
      }
    }
  }

  async function observe(
    spaceId: string,
    watch: Watch,
    deviceId: string,
    camera: CameraStream,
  ) {
    if (!link.liveDevice(deviceId)) {
      return;
    }
    const capture = await link.captureFrame(deviceId);
    if (!capture.ok) {
      return;
    }
    const outputs = await camera.stream.push({
      jpeg: capture.jpeg,
      at: options.now(),
    });
    if (watches.get(spaceId) !== watch) {
      return;
    }
    for (const output of outputs) {
      await store.addFinding(spaceId, {
        deviceId,
        summary: output.summary,
        at: output.at,
      });
    }
  }

  async function sampleOnce(spaceId: string, watch: Watch) {
    const space = await store.getSpace(spaceId);
    if (!space) {
      stop(spaceId);
      return;
    }
    await syncStreams(watch, space);
    await Promise.all(
      [...watch.streams].map(([deviceId, camera]) =>
        observe(spaceId, watch, deviceId, camera),
      ),
    );
  }

  // A sample that starts while another is in flight waits for that one
  // instead, so a slow model call never overlaps the next.
  function sample(spaceId: string): Promise<void> {
    const watch = watches.get(spaceId);
    if (!watch) {
      return Promise.resolve();
    }
    if (options.now() >= watch.stopsAt) {
      stop(spaceId);
      return Promise.resolve();
    }
    if (watch.sampling) {
      return watch.sampling;
    }
    watch.sampling = sampleOnce(spaceId, watch).finally(() => {
      watch.sampling = undefined;
    });
    return watch.sampling;
  }

  async function start(spaceId: string) {
    if (!(await store.getSpace(spaceId))) {
      return undefined;
    }
    const now = options.now();
    const running = watches.get(spaceId);
    if (running) {
      running.stopsAt = now + options.durationMs;
      return status(spaceId);
    }
    watches.set(spaceId, {
      startedAt: now,
      stopsAt: now + options.durationMs,
      timer: setInterval(() => void sample(spaceId), options.intervalMs),
      sampling: undefined,
      streams: new Map(),
    });
    void sample(spaceId);
    return status(spaceId);
  }

  function stopAll() {
    for (const spaceId of watches.keys()) {
      stop(spaceId);
    }
  }

  return { start, stop, status, sample, stopAll };
}

export type Watchers = ReturnType<typeof createWatchers>;

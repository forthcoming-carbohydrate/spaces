import type { Device } from "../src/lib/device-schema";
import { WATCH_DURATION_MS } from "../src/lib/space-schema";
import type { Space, WatchStatus } from "../src/lib/space-schema";
import type { Hardware, HardwareLink } from "./hardware";
import type {
  AvailableAction,
  ChosenAction,
  PhysicalModel,
  PhysicalStream,
  PhysicalTask,
} from "./physical-model";
import { log, logError } from "./log";
import type { DeviceStore, SpaceStore } from "./store";

export type FrameLink = Pick<HardwareLink, "liveDevice" | "captureFrame">;
export type Actuators = Pick<Hardware, "simpleActions" | "callTool">;

export type WatchOptions = {
  intervalMs: number;
  durationMs: number;
  now: () => number;
};

export const defaultWatchOptions: WatchOptions = {
  intervalMs: 5000,
  durationMs: WATCH_DURATION_MS,
  now: Date.now,
};

type CameraStream = {
  deviceName: string;
  instructions: string;
  actions: string;
  stream: PhysicalStream;
};

type Watch = {
  startedAt: number;
  stopsAt: number;
  timer: Timer;
  sampling: Promise<void> | undefined;
  streams: Map<string, CameraStream>;
  // When each device/action last ran, so cameras that see the same event
  // don't repeat it.
  ran: Map<string, number>;
};

const ACTION_COOLDOWN_MS = 60_000;
const MAX_SUMMARY = 2000;

const idle: WatchStatus = {
  running: false,
  startedAt: null,
  stopsAt: null,
  streams: [],
};

function taskFor(
  space: Space,
  device: Device,
  actions: Array<AvailableAction>,
  link: FrameLink,
): PhysicalTask {
  const area = link.liveDevice(device.id)?.area;
  return {
    instructions: space.instructions,
    camera: area ? `${device.name} (${area})` : device.name,
    actions,
  };
}

// Runs a space's physical model: one stream per camera, since the model takes
// a single video stream, with each output stored as a finding.
export function createWatchers(
  store: SpaceStore & DeviceStore,
  model: PhysicalModel,
  link: FrameLink,
  actuators: Actuators,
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
      log("watch", "stopped", { space: spaceId });
    }
    return idle;
  }

  async function syncStreams(watch: Watch, space: Space) {
    for (const deviceId of watch.streams.keys()) {
      if (!space.deviceIds.includes(deviceId)) {
        watch.streams.delete(deviceId);
      }
    }
    const devices = await store.listDevices({ spaceId: space.id });
    const operable = devices.filter((d) =>
      space.operableDeviceIds.includes(d.id),
    );
    const actions = operable.flatMap((d) =>
      actuators.simpleActions(d).map((a) => ({
        deviceId: d.id,
        deviceName: d.name,
        action: a.name,
        description: a.description,
      })),
    );
    const actionsKey = JSON.stringify(actions);
    for (const device of devices) {
      const current = watch.streams.get(device.id);
      // Only the owner's edits reopen a stream, which wipes the model's
      // memory; a camera dropping offline for a moment shouldn't.
      if (
        current?.instructions === space.instructions &&
        current.deviceName === device.name &&
        current.actions === actionsKey
      ) {
        continue;
      }
      if (current || link.liveDevice(device.id)?.video) {
        watch.streams.set(device.id, {
          deviceName: device.name,
          instructions: space.instructions,
          actions: actionsKey,
          stream: model.open(taskFor(space, device, actions, link)),
        });
      }
    }
  }

  async function run(
    spaceId: string,
    watch: Watch,
    { deviceId, action }: ChosenAction,
  ) {
    const space = await store.getSpace(spaceId);
    const device = await store.getDevice(deviceId);
    if (!device || !space?.deviceIds.includes(deviceId)) {
      return `Couldn't ${action}: the device isn't in this space anymore.`;
    }
    if (!space.operableDeviceIds.includes(deviceId)) {
      return `Didn't ${action}: Klaus isn't allowed to operate the ${device.name}.`;
    }
    const key = `${deviceId}/${action}`;
    const now = options.now();
    if (now - (watch.ran.get(key) ?? -Infinity) < ACTION_COOLDOWN_MS) {
      return `${action} on the ${device.name} had already run.`;
    }
    watch.ran.set(key, now);
    const result = await actuators.callTool(device, action, {});
    log("watch", "device action", {
      space: spaceId,
      device: device.name,
      action,
      ok: Boolean(result && !result.isError),
    });
    if (result && !result.isError) {
      return `Ran ${action} on the ${device.name}.`;
    }
    const reason = result?.content.find((c) => c.type === "text");
    return `Tried to ${action} on the ${device.name}, but it failed${
      reason?.type === "text" ? `: ${reason.text}` : ""
    }.`;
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
      const outcomes: Array<string> = [];
      for (const action of output.actions) {
        outcomes.push(await run(spaceId, watch, action));
      }
      const tail = outcomes.map((o) => ` ${o}`).join("").slice(0, MAX_SUMMARY);
      const room = MAX_SUMMARY - tail.length;
      await store.addFinding(spaceId, {
        deviceId,
        summary: output.summary.slice(0, room) + tail,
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
    watch.sampling = sampleOnce(spaceId, watch)
      .catch((error: unknown) => {
        logError("watch", "sample failed", error, { space: spaceId });
      })
      .finally(() => {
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
      ran: new Map(),
    });
    log("watch", "started", { space: spaceId });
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

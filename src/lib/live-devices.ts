import { useEffect, useState, useSyncExternalStore } from "react";
import {
  actionResultSchema,
  decodeFrame,
  isArrayBuffer,
  liveMessageSchema,
} from "@/lib/device-protocol";
import type { ActionResult, LiveDevice } from "@/lib/device-protocol";

// Live view of a space's hardware, via the Spaces device API. One socket per
// space, shared by every component that asks for it.

type Snapshot = {
  connected: boolean; // socket to the Spaces API is open
  online: boolean; // the space's gateway is connected
  devices: Array<LiveDevice>;
};

class LiveSpace {
  snapshot: Snapshot = { connected: false, online: false, devices: [] };
  private frames = new Map<string, string>();
  private listeners = new Set<() => void>();
  private frameListeners = new Set<() => void>();
  private ws: WebSocket | null = null;
  private users = 0;
  private closed = true;
  private retry: ReturnType<typeof setTimeout> | undefined;

  constructor(readonly spaceId: string) {}

  acquire() {
    this.users++;
    if (this.closed) {
      this.closed = false;
      this.connect();
    }
    return () => {
      this.users--;
      if (this.users === 0) {
        this.closed = true;
        clearTimeout(this.retry);
        this.ws?.close();
      }
    };
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  subscribeFrames = (listener: () => void) => {
    this.frameListeners.add(listener);
    return () => {
      this.frameListeners.delete(listener);
    };
  };

  frame(deviceId: string) {
    return this.frames.get(deviceId);
  }

  async run(
    deviceId: string,
    action: string,
    args: Record<string, string | number> = {},
  ): Promise<ActionResult> {
    const res = await fetch(
      `/api/spaces/${encodeURIComponent(this.spaceId)}/devices/${encodeURIComponent(deviceId)}/actions/${encodeURIComponent(action)}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(args),
      },
    );
    return actionResultSchema.parse(await res.json());
  }

  private set(next: Partial<Snapshot>) {
    this.snapshot = { ...this.snapshot, ...next };
    for (const listener of this.listeners) {
      listener();
    }
  }

  private connect() {
    const url = new URL(
      `/api/spaces/${encodeURIComponent(this.spaceId)}/live`,
      location.href,
    );
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(url);
    ws.binaryType = "arraybuffer";
    this.ws = ws;
    ws.addEventListener("open", () => this.set({ connected: true }));
    ws.addEventListener("close", () => {
      this.set({ connected: false });
      if (!this.closed) {
        this.retry = setTimeout(() => this.connect(), 1500);
      }
    });
    ws.addEventListener("message", (event: MessageEvent<unknown>) => {
      if (typeof event.data === "string") {
        this.receive(event.data);
        return;
      }
      if (isArrayBuffer(event.data)) {
        const { deviceId, jpeg } = decodeFrame(event.data);
        const previous = this.frames.get(deviceId);
        this.frames.set(
          deviceId,
          URL.createObjectURL(new Blob([jpeg], { type: "image/jpeg" })),
        );
        if (previous) {
          URL.revokeObjectURL(previous);
        }
        for (const listener of this.frameListeners) {
          listener();
        }
      }
    });
  }

  private receive(data: string) {
    const parsed = liveMessageSchema.safeParse(JSON.parse(data));
    if (!parsed.success) {
      return;
    }
    const msg = parsed.data;
    if (msg.type === "devices") {
      this.set({ online: msg.online, devices: msg.devices });
    } else {
      this.set({
        devices: this.snapshot.devices.map((d) =>
          d.id === msg.deviceId ? { ...d, state: msg.state } : d,
        ),
      });
    }
  }
}

const spaces = new Map<string, LiveSpace>();

function liveSpace(spaceId: string) {
  let space = spaces.get(spaceId);
  if (!space) {
    space = new LiveSpace(spaceId);
    spaces.set(spaceId, space);
  }
  return space;
}

export function useLiveSpace(spaceId: string) {
  const space = liveSpace(spaceId);
  useEffect(() => space.acquire(), [space]);
  const snapshot = useSyncExternalStore(space.subscribe, () => space.snapshot);
  return { ...snapshot, space };
}

export function useFrame(space: LiveSpace, deviceId: string) {
  return useSyncExternalStore(space.subscribeFrames, () =>
    space.frame(deviceId),
  );
}

// Run a device action, tracking whether it's in flight and how it ended.
export function useDeviceAction(space: LiveSpace, deviceId: string) {
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function run(
    action: string,
    args: Record<string, string | number> = {},
  ) {
    setPending(action);
    setError(null);
    try {
      const result = await space.run(deviceId, action, args);
      if (!result.ok) {
        setError(result.error);
      }
    } catch {
      setError("Couldn't reach Spaces");
    } finally {
      setPending(null);
    }
  }
  return { pending, error, run };
}

export type { LiveSpace };

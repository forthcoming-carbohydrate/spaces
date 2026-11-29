import { useEffect, useMemo, useReducer } from "react";
import { liveMessageSchema } from "@/lib/device-protocol";
import type { LiveDevice } from "@/lib/device-protocol";
import type { Device, Space } from "@/lib/space-schema";

type Snapshot = {
  online: boolean;
  devices: Array<LiveDevice>;
};

class LiveSpace {
  snapshot: Snapshot = { online: false, devices: [] };
  private listeners = new Set<() => void>();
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
    this.ws = ws;
    ws.addEventListener("close", () => {
      this.set({ online: false });
      if (!this.closed) {
        this.retry = setTimeout(() => this.connect(), 1500);
      }
    });
    ws.addEventListener("message", (event: MessageEvent<unknown>) => {
      if (typeof event.data === "string") {
        this.receive(event.data);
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

export type DeviceStatus = "online" | "offline";

function liveRef(space: Space, device: Device) {
  return device.source ?? { hub: space.id, deviceId: device.id };
}

function useLiveHubs(hubIds: Array<string>) {
  const key = [...new Set(hubIds)].sort().join("\n");
  const hubs = useMemo(() => (key ? key.split("\n").map((id) => liveSpace(id)) : []), [key]);
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const releases = hubs.flatMap((h) => [h.acquire(), h.subscribe(rerender)]);
    return () => {
      for (const release of releases) {
        release();
      }
    };
  }, [hubs]);
  return new Map(hubs.map((h) => [h.spaceId, h.snapshot]));
}

export function useDeviceStatus(space: Space) {
  const live = useLiveHubs(space.devices.map((d) => liveRef(space, d).hub));
  return (device: Device): DeviceStatus => {
    const { hub, deviceId } = liveRef(space, device);
    const snapshot = live.get(hub);
    return snapshot?.online && snapshot.devices.some((d) => d.id === deviceId)
      ? "online"
      : "offline";
  };
}

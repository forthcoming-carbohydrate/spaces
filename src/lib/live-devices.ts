import { useEffect, useSyncExternalStore } from "react";
import { liveMessageSchema } from "@/lib/device-protocol";
import type { LiveDevice } from "@/lib/device-protocol";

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

export function useLiveSpace(spaceId: string) {
  const space = liveSpace(spaceId);
  useEffect(() => space.acquire(), [space]);
  return useSyncExternalStore(space.subscribe, () => space.snapshot);
}

export type DeviceStatus = "online" | "offline";

export function useDeviceStatus(spaceId: string) {
  const live = useLiveSpace(spaceId);
  return (deviceId: string): DeviceStatus =>
    live.online && live.devices.some((d) => d.id === deviceId)
      ? "online"
      : "offline";
}

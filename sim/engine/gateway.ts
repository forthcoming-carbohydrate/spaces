import { encodeFrame, gatewayCommandSchema } from "@/lib/device-protocol";
import type { GatewayCommand, GatewayMessage } from "@/lib/device-protocol";
import type { SimSpace } from "./space";

// The space's hub: one WebSocket to the Spaces cloud carrying every device's
// state and frames up, and actions down. Real hardware would speak the same
// protocol (src/lib/device-protocol.ts).

const STATE_INTERVAL_MS = 250;

export class Gateway {
  online = false;
  private ws: WebSocket | null = null;
  private sent = new Map<string, string>();
  private retry = 500;

  constructor(
    private space: SimSpace,
    private onChange: () => void,
  ) {
    this.connect();
    setInterval(() => this.pushState(), STATE_INTERVAL_MS);
  }

  sendFrame(deviceId: string, jpeg: Uint8Array) {
    if (
      this.ws?.readyState === WebSocket.OPEN &&
      this.ws.bufferedAmount < 1_000_000
    ) {
      this.ws.send(encodeFrame(deviceId, jpeg));
    }
  }

  private send(message: GatewayMessage) {
    this.ws?.send(JSON.stringify(message));
  }

  private connect() {
    const url = new URL("/api/gateway", location.href);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(url);
    ws.binaryType = "arraybuffer";
    this.ws = ws;
    ws.onopen = () => {
      this.online = true;
      this.retry = 500;
      this.sent.clear();
      this.send({
        type: "hello",
        spaceId: this.space.id,
        devices: this.space.devices.map((d) => d.descriptor),
      });
      this.pushState();
      this.onChange();
    };
    ws.onclose = () => {
      this.online = false;
      this.onChange();
      setTimeout(() => this.connect(), this.retry);
      this.retry = Math.min(this.retry * 2, 5000);
    };
    ws.onmessage = (event) => {
      if (typeof event.data !== "string") {
        return;
      }
      const parsed = gatewayCommandSchema.safeParse(JSON.parse(event.data));
      if (parsed.success) {
        void this.run(parsed.data);
      }
    };
  }

  private async run(command: GatewayCommand) {
    const device = this.space.devices.find(
      (d) => d.descriptor.id === command.deviceId,
    );
    const result = device?.act
      ? await device
          .act(command.action, command.args)
          .catch((error: unknown) => ({
            ok: false as const,
            error: error instanceof Error ? error.message : String(error),
          }))
      : { ok: false as const, error: "Device has no actions" };
    this.send({ type: "result", requestId: command.requestId, ...result });
    this.pushState();
  }

  private pushState() {
    if (this.ws?.readyState !== WebSocket.OPEN) {
      return;
    }
    for (const device of this.space.devices) {
      const state = device.state();
      const json = JSON.stringify(state);
      if (this.sent.get(device.descriptor.id) !== json) {
        this.sent.set(device.descriptor.id, json);
        this.send({ type: "state", deviceId: device.descriptor.id, state });
      }
    }
  }
}

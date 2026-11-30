import {
  encodeCapture,
  GATEWAY_TAKEN,
  gatewayCommandSchema,
  parseMessage,
} from "@/lib/device-protocol";
import type {
  ActionResult,
  GatewayCommand,
  GatewayMessage,
} from "@/lib/device-protocol";
import type { SimSpace } from "./space";

export type GatewaySource = Pick<SimSpace, "id" | "devices">;

const STATE_INTERVAL_MS = 250;
const TAKEN_RETRY_MS = 10_000;

export type Capture = (deviceId: string) => Promise<Uint8Array>;

export class Gateway {
  online = false;
  servedByAnotherBrowser = false;
  private ws: WebSocket | null = null;
  private sent = new Map<string, string>();
  private retry = 500;
  private instanceId = crypto.randomUUID();

  constructor(
    private space: GatewaySource,
    private onChange: () => void,
    private capture?: Capture,
  ) {
    this.connect();
    setInterval(() => this.pushState(), STATE_INTERVAL_MS);
  }

  private send(message: GatewayMessage) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    }
  }

  private connect() {
    const url = new URL("/api/gateway", location.href);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(url);
    ws.binaryType = "arraybuffer";
    this.ws = ws;
    ws.onopen = () => {
      this.sent.clear();
      this.send({
        type: "hello",
        spaceId: this.space.id,
        instanceId: this.instanceId,
        devices: this.space.devices.map((d) => d.descriptor),
      });
    };
    ws.onclose = (event) => {
      this.online = false;
      this.servedByAnotherBrowser = event.code === GATEWAY_TAKEN;
      this.onChange();
      setTimeout(
        () => this.connect(),
        this.servedByAnotherBrowser ? TAKEN_RETRY_MS : this.retry,
      );
      this.retry = Math.min(this.retry * 2, 5000);
    };
    ws.onmessage = (event) => {
      if (typeof event.data !== "string") {
        return;
      }
      const command = parseMessage(gatewayCommandSchema, event.data);
      if (!command) {
        return;
      }
      if (command.type === "welcome") {
        this.online = true;
        this.servedByAnotherBrowser = false;
        this.retry = 500;
        this.pushState();
        this.onChange();
      } else if (command.type === "capture") {
        void this.sendCapture(command.requestId, command.deviceId);
      } else {
        void this.run(command);
      }
    };
  }

  private async sendCapture(requestId: string, deviceId: string) {
    if (!this.capture) {
      this.send({ type: "result", requestId, ok: false, error: "No camera" });
      return;
    }
    try {
      const jpeg = await this.capture(deviceId);
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send(encodeCapture(requestId, jpeg));
      }
    } catch (error) {
      this.send({
        type: "result",
        requestId,
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  private async run(command: Extract<GatewayCommand, { type: "action" }>) {
    const device = this.space.devices.find(
      (d) => d.descriptor.id === command.deviceId,
    );
    let result: ActionResult;
    try {
      result = device?.act
        ? await device.act(command.action, command.args)
        : { ok: false, error: "Device has no actions" };
    } catch (error) {
      result = {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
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

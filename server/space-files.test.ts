import { describe, expect, test } from "bun:test";
import type { DeviceSnapshot } from "../src/lib/device-schema";
import type { Space } from "../src/lib/space-schema";
import { spaceContext } from "./agent";
import { deviceFilePath, SPACE_FILES_DIR, spaceFiles } from "./space-files";

const AT = new Date("2026-11-29T18:00:00Z");

const snapshot = (
  id: string,
  name: string,
  online: boolean,
): DeviceSnapshot => ({
  id,
  name,
  kind: "sensor",
  manufacturer: "Rootwise",
  model: "S2",
  description: "Capacitive soil moisture probe.",
  online,
  serialNumber: online ? "RS2-00000001" : null,
  firmwareVersion: online ? "0.9.6" : null,
  area: online ? "Greenhouse" : null,
  state: online ? { moisture_pct: 41 } : null,
  capabilities: [{ name: "get_state", description: "Read the state." }],
});

const space: Space = {
  id: "greenhouse",
  name: "Greenhouse",
  instructions: "Water when the soil is dry.",
  deviceIds: ["soil", "spare"],
  createdAt: 0,
  updatedAt: 0,
};

const devices = [
  snapshot("soil", "Soil probe", true),
  snapshot("spare", "Spare probe", false),
];

describe("space files", () => {
  test("one JSON file per device under the space folder", () => {
    const files = spaceFiles(devices, AT);
    expect(files.map((f) => [f.mountPath, f.filename])).toEqual([
      ["/space/devices/soil.json", "soil.json"],
      ["/space/devices/spare.json", "spare.json"],
    ]);
    const parsed: unknown = JSON.parse(files[0]?.content ?? "");
    expect(parsed).toEqual({
      ...devices[0],
      capturedAt: "2026-11-29T18:00:00.000Z",
    });
  });

  test("container paths match where the API mounts the files", () => {
    expect(SPACE_FILES_DIR).toBe("/mnt/session/uploads/space");
    expect(deviceFilePath("soil")).toBe(
      "/mnt/session/uploads/space/devices/soil.json",
    );
  });

  test("ids can't escape the devices folder", () => {
    const [file] = spaceFiles([snapshot("../../etc/x", "Odd", false)], AT);
    expect(file?.mountPath).toBe("/space/devices/..%2F..%2Fetc%2Fx.json");
    expect(file?.filename).toBe("..%2F..%2Fetc%2Fx.json");
  });
});

describe("space context", () => {
  test("lists each device with its file and says when to read it", () => {
    const text = spaceContext(space, devices, [], AT);
    expect(text).toContain(
      "- Soil probe (Rootwise S2, online): /mnt/session/uploads/space/devices/soil.json",
    );
    expect(text).toContain(
      "- Spare probe (Rootwise S2, offline): /mnt/session/uploads/space/devices/spare.json",
    );
    expect(text).toContain("2026-11-29T18:00:00.000Z");
    expect(text).toContain("use the live tools");
    expect(text).toContain("Water when the soil is dry.");
  });

  test("says so when the space has no devices", () => {
    expect(spaceContext(space, [], [], AT)).toContain(
      "This space has no devices yet.",
    );
  });
});

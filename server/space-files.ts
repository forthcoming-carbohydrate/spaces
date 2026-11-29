import type { DeviceSnapshot } from "../src/lib/device-schema";

// A file's mount path is relative to the session's uploads directory: the API
// mounts "/space/x.json" at "/mnt/session/uploads/space/x.json".
const UPLOADS_DIR = "/mnt/session/uploads";
const SPACE_DIR = "/space";

export const SPACE_FILES_DIR = `${UPLOADS_DIR}${SPACE_DIR}`;

export type SpaceFile = {
  mountPath: string;
  filename: string;
  content: string;
};

const deviceFilename = (deviceId: string) =>
  `${encodeURIComponent(deviceId)}.json`;

const deviceMountPath = (deviceId: string) =>
  `${SPACE_DIR}/devices/${deviceFilename(deviceId)}`;

export const deviceFilePath = (deviceId: string) =>
  `${UPLOADS_DIR}${deviceMountPath(deviceId)}`;

export function spaceFiles(
  devices: Array<DeviceSnapshot>,
  capturedAt: Date,
): Array<SpaceFile> {
  return devices.map((device) => ({
    mountPath: deviceMountPath(device.id),
    filename: deviceFilename(device.id),
    content: `${JSON.stringify(
      { ...device, capturedAt: capturedAt.toISOString() },
      null,
      2,
    )}\n`,
  }));
}

// Stable per device id, so a device keeps its serial across simulator reloads.
export function serialNumber(prefix: string, deviceId: string) {
  let hash = 2_166_136_261;
  for (const ch of deviceId) {
    hash = Math.imul(hash ^ ch.charCodeAt(0), 16_777_619);
  }
  return `${prefix}-${((hash >>> 0) % 100_000_000).toString().padStart(8, "0")}`;
}

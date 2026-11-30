import { z } from "zod";

const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software|basic render/i;

export function missingSimulationFeatures(): Array<string> {
  const missing: Array<string> = [];
  const gl = document.createElement("canvas").getContext("webgl2");
  if (!gl) {
    missing.push("WebGL 2, to render the simulated spaces");
  } else {
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = info
      ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
      : "";
    if (SOFTWARE_RENDERER.test(renderer)) {
      missing.push(
        "A hardware GPU. This browser is rendering in software, which is too slow to simulate the spaces",
      );
    }
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
  if (typeof WebAssembly === "undefined") {
    missing.push("WebAssembly, to run the physics engine");
  }
  if (
    typeof OffscreenCanvas === "undefined" ||
    !("convertToBlob" in OffscreenCanvas.prototype)
  ) {
    missing.push("OffscreenCanvas, to take camera stills");
  }
  if (typeof Worker === "undefined") {
    missing.push("Web Workers, to keep the simulation running in the background");
  }
  if (!("locks" in navigator)) {
    missing.push("Web Locks, to run one simulation across open tabs");
  }
  return missing;
}

export const SIMULATION_LOCK = "klaus-device-simulation";

// The app embeds the simulator in an iframe and they talk over postMessage.
export const toSimulatorSchema = z.object({
  type: z.literal("klaus-sim:mode"),
  // "world" is the 3D view alone, for phones, where the app shows the device
  // list in its own sheet.
  mode: z.enum(["full", "world", "panel", "hidden"]),
});
export type ToSimulator = z.infer<typeof toSimulatorSchema>;

export const fromSimulatorSchema = z.discriminatedUnion("type", [
  // open: the user picked a device in the docked panel, to see it in the
  // full simulation.
  z.object({
    type: z.enum(["klaus-sim:ready", "klaus-sim:collapse", "klaus-sim:open"]),
  }),
  z.object({
    type: z.literal("klaus-sim:scenario"),
    scenario: z.enum(["mess", "tip-over", "reset"]),
  }),
]);
export type FromSimulator = z.infer<typeof fromSimulatorSchema>;

export const PANEL_WIDTH = 340;

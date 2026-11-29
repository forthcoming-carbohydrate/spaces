import type { ActionResult } from "@/lib/device-protocol";
import { drift, round } from "../devices/sensors";
import type { GatewaySource } from "../engine/gateway";
import type { SimDevice } from "../engine/space";
import { serialNumber } from "../devices/serial";

// Hardware that is online but not in any Klaus space yet, for the new-space
// wizard to find. One hub serves a garage and a greenhouse. There is no 3D
// scene: these devices only report state and run actions.
const ok = (): ActionResult => ({ ok: true });

export function outbuildingsHub(): GatewaySource {
  const started = performance.now();
  const now = () => (performance.now() - started) / 1000;

  let door: "open" | "closed" = "closed";
  let wateringUntil = 0;
  let moistureAt = { t: 0, pct: 31 };
  const moisture = () => {
    const t = now();
    const watering = t < wateringUntil;
    const pct = moistureAt.pct + (t - moistureAt.t) * (watering ? 0.5 : -0.002);
    return Math.min(Math.max(pct, 0), 60);
  };

  const devices: Array<SimDevice> = [
    {
      descriptor: {
        id: "garage-door",
        name: "Garage door opener",
        kind: "switch",
        area: "Garage",
        model: "Wi-Fi garage door controller",
        serialNumber: serialNumber("GD2", "garage-door"),
        firmwareVersion: "1.4.0",
        video: false,
        actions: [
          { name: "open", description: "Open the garage door.", params: {} },
          { name: "close", description: "Close the garage door.", params: {} },
        ],
      },
      state: () => ({ door }),
      act: async (action) => {
        door = action === "open" ? "open" : "closed";
        return ok();
      },
    },
    {
      descriptor: {
        id: "freezer",
        name: "Chest freezer thermometer",
        kind: "sensor",
        area: "Garage",
        model: "Wireless probe thermometer",
        serialNumber: serialNumber("FP1", "freezer"),
        firmwareVersion: "2.0.3",
        video: false,
        actions: [],
      },
      state: () => ({ temperature_c: round(-18.5 + drift(now(), 7) * 1.2) }),
    },
    {
      descriptor: {
        id: "leak",
        name: "Water leak sensor",
        kind: "sensor",
        area: "Garage",
        model: "Floor leak sensor by the water heater",
        serialNumber: serialNumber("AL1", "leak"),
        firmwareVersion: "1.1.2",
        video: false,
        actions: [],
      },
      state: () => ({ leak: false }),
    },
    {
      descriptor: {
        id: "greenhouse-climate",
        name: "Greenhouse climate sensor",
        kind: "sensor",
        area: "Greenhouse",
        model: "Temperature and humidity sensor",
        serialNumber: serialNumber("TH1", "greenhouse-climate"),
        firmwareVersion: "1.8.0",
        video: false,
        actions: [],
      },
      state: () => ({
        temperature_c: round(24 + drift(now(), 8) * 3),
        humidity_pct: round(68 + drift(now(), 9) * 8, 0),
      }),
    },
    {
      descriptor: {
        id: "soil",
        name: "Soil moisture probe",
        kind: "sensor",
        area: "Greenhouse",
        model: "Capacitive soil probe, tomato bed",
        serialNumber: serialNumber("RS2", "soil"),
        firmwareVersion: "0.9.6",
        video: false,
        actions: [],
      },
      state: () => ({ moisture_pct: round(moisture(), 0) }),
    },
    {
      descriptor: {
        id: "irrigation",
        name: "Drip irrigation valve",
        kind: "switch",
        area: "Greenhouse",
        model: "Solenoid valve on the drip line",
        serialNumber: serialNumber("RV1", "irrigation"),
        firmwareVersion: "3.2.1",
        video: false,
        actions: [
          {
            name: "water",
            description: "Open the drip line for a number of minutes.",
            params: {
              minutes: { type: "number", description: "How long to water" },
            },
          },
          { name: "stop", description: "Close the valve now.", params: {} },
        ],
      },
      state: () => ({ valve: now() < wateringUntil ? "open" : "closed" }),
      act: async (action, args) => {
        moistureAt = { t: now(), pct: moisture() };
        wateringUntil =
          action === "water" ? now() + Number(args.minutes ?? 5) * 60 : 0;
        return ok();
      },
    },
  ];

  return { id: "outbuildings", devices };
}

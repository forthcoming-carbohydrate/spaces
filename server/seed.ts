import type { Seed } from "./store";

const HOUR = 60 * 60 * 1000;

// Device ids match what the simulator (sim/) reports, so the gateway's live
// devices line up with stored ones. There are no seeded findings or chats:
// findings come from running a space's physical model on the simulator, and
// chats from the assistant. The outbuildings devices belong to no
// space, for the new space wizard to find. "spare-cam" has no simulated
// hardware, so it shows how an unplaced, offline device looks.
export function demoSeed(now = Date.now()): Seed {
  const device = (
    id: string,
    name: string,
    typeId: string,
    ageHours: number,
  ) => ({
    id,
    name,
    typeId,
    createdAt: now - ageHours * HOUR,
    updatedAt: now - ageHours * HOUR,
  });

  return {
    devices: [
      device("vacuum", "Robot vacuum", "drift-s3", 241),
      device("living-cam", "Living room camera", "lumen-w2", 241),
      device("kitchen-cam", "Kitchen camera", "lumen-w2", 241),
      device("thermostat", "Thermostat", "hearth-t4", 241),
      device("arm", "Bench arm", "kestrel-ra5", 73),
      device("bench-cam", "Bench camera", "lumen-w2", 73),
      device("shop-cam", "Shop camera", "lumen-w2", 73),
      device("air", "Air quality monitor", "aeris-aq1", 73),
      device("garage-door", "Garage door opener", "portal-gd2", 2),
      device("freezer", "Chest freezer thermometer", "frostline-p1", 2),
      device("leak", "Water leak sensor", "aquaguard-l1", 2),
      device("greenhouse-climate", "Greenhouse climate sensor", "aeris-th1", 2),
      device("soil", "Soil moisture probe", "rootwise-s2", 2),
      device("irrigation", "Drip irrigation valve", "rainline-v1", 2),
      device("spare-cam", "Spare camera", "lumen-w2", 1),
    ],
    spaces: [
      {
        id: "workshop",
        name: "Woodshop",
        instructions:
          "Flag anyone at the table saw without eye protection. Keep humidity between 35–50% for stock acclimation.",
        deviceIds: ["arm", "bench-cam", "shop-cam", "air"],
        createdAt: now - 72 * HOUR,
        updatedAt: now - 2 * HOUR,
      },
      {
        id: "home",
        name: "Apartment",
        instructions:
          "Quiet hours 10pm–7am. Don't run the vacuum then. Tell me about crumbs or spills on the floor.",
        deviceIds: ["vacuum", "living-cam", "kitchen-cam", "thermostat"],
        createdAt: now - 240 * HOUR,
        updatedAt: now - 26 * HOUR,
      },
    ],
    findings: [],
    conversations: [],
  };
}

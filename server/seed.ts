import type { Seed } from "./store";

const HOUR = 60 * 60 * 1000;

// Device ids match what the simulator (sim/) reports, so the gateway's live
// devices line up with stored ones. The outbuildings devices belong to no
// space, for the new space wizard to find. "spare-cam" has no simulated
// hardware, so it shows how an unplaced, offline device looks.
export function demoSeed(now = Date.now()): Seed {
  const device = (id: string, name: string, typeId: string, ageHours: number) => ({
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
        instructions: "Quiet hours 10pm–7am. Don't run the vacuum then.",
        deviceIds: ["vacuum", "living-cam", "kitchen-cam", "thermostat"],
        createdAt: now - 240 * HOUR,
        updatedAt: now - 26 * HOUR,
      },
    ],
    findings: [
      {
        id: "f-workshop-1",
        spaceId: "workshop",
        deviceId: "shop-cam",
        at: now - 3 * HOUR,
        summary:
          "Someone used the table saw without eye protection for about 4 minutes.",
        seen: false,
      },
      {
        id: "f-workshop-2",
        spaceId: "workshop",
        deviceId: "air",
        at: now - 20 * HOUR,
        summary: "Humidity reached 54%, above the 35–50% acclimation range.",
        seen: true,
      },
      {
        id: "f-home-1",
        spaceId: "home",
        deviceId: "kitchen-cam",
        at: now - 5 * HOUR,
        summary: "Crumbs under the dining table, mostly around the chairs.",
        seen: false,
      },
    ],
    conversations: [
      {
        id: "c1",
        spaceId: "workshop",
        title: "Why is the planer leaving snipe?",
        createdAt: now - 2 * HOUR,
        updatedAt: now - 2 * HOUR,
        messages: [
          {
            role: "user",
            text: "Why is the planer leaving snipe on the walnut boards?",
          },
          {
            role: "assistant",
            text: "Looking at the shop camera from the last run, the boards are dropping as they leave the outfeed roller. Try supporting the outfeed end level with the bed, and feed boards butted end to end.",
          },
        ],
      },
      {
        id: "c2",
        spaceId: "home",
        title: "Is the floor under the table clean?",
        createdAt: now - 26 * HOUR,
        updatedAt: now - 26 * HOUR,
        messages: [
          {
            role: "user",
            text: "Is the floor under the dining table clean?",
          },
          {
            role: "assistant",
            text: "Not quite. The kitchen camera shows crumbs under the table, mostly around the chairs. The vacuum is docked at 100%, so I can send it to clean the kitchen.",
          },
        ],
      },
    ],
  };
}

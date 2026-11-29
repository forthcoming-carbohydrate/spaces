import type { Seed } from "./store";

const HOUR = 60 * 60 * 1000;

// Space and device ids match what the simulator (sim/) reports, so the live
// gateway's online status lines up with stored devices. The MCP endpoints
// these URLs point at don't exist yet.
export function demoSeed(
  now = Date.now(),
  origin = `http://localhost:${process.env.PORT ?? 3000}`,
): Seed {
  const mcp = (spaceId: string, deviceId: string) =>
    `${origin}/api/spaces/${spaceId}/devices/${deviceId}/mcp`;
  const device = (spaceId: string, id: string, name: string) => ({
    id,
    name,
    mcpUrl: mcp(spaceId, id),
  });

  return {
    spaces: [
      {
        id: "workshop",
        name: "Woodshop",
        instructions:
          "Flag anyone at the table saw without eye protection. Keep humidity between 35–50% for stock acclimation.",
        devices: [
          device("workshop", "arm", "Bench arm"),
          device("workshop", "bench-cam", "Bench camera"),
          device("workshop", "shop-cam", "Shop camera"),
          device("workshop", "air", "Air quality monitor"),
        ],
        createdAt: now - 72 * HOUR,
        updatedAt: now - 2 * HOUR,
      },
      {
        id: "home",
        name: "Apartment",
        instructions: "Quiet hours 10pm–7am. Don't run the vacuum then.",
        devices: [
          device("home", "vacuum", "Robot vacuum"),
          device("home", "living-cam", "Living room camera"),
          device("home", "kitchen-cam", "Kitchen camera"),
          device("home", "thermostat", "Thermostat"),
        ],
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

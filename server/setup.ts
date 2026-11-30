import { Hono } from "hono";
import type { LiveDevice } from "../src/lib/device-protocol";
import {
  setupAnswerSchema,
  setupCreateSchema,
} from "../src/lib/setup-schema";
import type { AvailableDevice, SetupState } from "../src/lib/setup-schema";
import type { Space } from "../src/lib/space-schema";
import { connectedDevice } from "./gateway";
import { spaceGuidelines } from "./policy";
import type { PolicyReviewer } from "./policy";
import { describeAnswer } from "./setup-agent";
import type { SpaceSetupAgent } from "./setup-agent";
import type { DeviceStore, SpaceStore } from "./store";
import { logError } from "./log";
import { validate } from "./validate";

type Setup = SetupState & {
  sessionId: string;
  toolUseIds: Array<string>;
  busy: boolean;
};

type ConnectedLookup = (
  deviceId: string,
) => { hub: string; device: LiveDevice } | undefined;

function claimedDevices(spaces: Array<Space>) {
  return new Set(spaces.flatMap((space) => space.deviceIds));
}

const view = ({ id, devices, step }: Setup): SetupState => ({
  id,
  devices,
  step,
});

function failure(error: unknown) {
  logError("setup", "request failed", error);
  return { error: error instanceof Error ? error.message : "Setup failed." };
}

// In-memory, like the store: a setup in progress is lost on restart.
export function setupRoutes(
  store: SpaceStore & DeviceStore,
  agent: SpaceSetupAgent | undefined,
  reviewer: PolicyReviewer,
  connected: ConnectedLookup = connectedDevice,
) {
  const setups = new Map<string, Setup>();

  async function availableDevices(): Promise<Array<AvailableDevice>> {
    const claimed = claimedDevices(await store.listSpaces());
    return (await store.listDevices()).flatMap((device) => {
      const live = connected(device.id);
      const hardware = live?.device;
      return live && hardware && !claimed.has(device.id)
        ? [
            {
              ref: device.id,
              hub: live.hub,
              name: device.name,
              kind: hardware.kind,
              area: hardware.area,
              model: hardware.model,
              actions: hardware.actions.map(({ name, description }) => ({
                name,
                description,
              })),
            },
          ]
        : [];
    });
  }

  return new Hono()
    .get("/guidelines/spaces", (c) => c.text(spaceGuidelines))
    .post("/setup", async (c) => {
      if (!agent) {
        return c.json(
          {
            error:
              "The setup agent isn't set up. Run `ant apply agents environments skills`.",
          },
          503,
        );
      }
      const devices = await availableDevices();
      const existingSpaces = (await store.listSpaces()).map((s) => s.name);
      try {
        const { sessionId, step, toolUseIds } = await agent.start({
          devices,
          existingSpaces,
        });
        const setup: Setup = {
          id: crypto.randomUUID(),
          devices,
          step,
          sessionId,
          toolUseIds,
          busy: false,
        };
        setups.set(setup.id, setup);
        return c.json(view(setup), 201);
      } catch (error) {
        return c.json(failure(error), 502);
      }
    })
    .post("/setup/:setupId/answer", validate("json", setupAnswerSchema), async (c) => {
      const setup = setups.get(c.req.param("setupId"));
      if (!setup || !agent) {
        return c.json({ error: "Setup not found" }, 404);
      }
      if (setup.busy) {
        return c.json({ error: "Still working on the last answer." }, 409);
      }
      setup.busy = true;
      try {
        const { step, toolUseIds } = await agent.answer(
          setup.sessionId,
          setup.toolUseIds,
          describeAnswer(setup.step, c.req.valid("json")),
        );
        Object.assign(setup, { step, toolUseIds });
        return c.json(view(setup), 200);
      } catch (error) {
        return c.json(failure(error), 502);
      } finally {
        setup.busy = false;
      }
    })
    .post("/setup/:setupId/create", validate("json", setupCreateSchema), async (c) => {
      const setup = setups.get(c.req.param("setupId"));
      if (!setup) {
        return c.json({ error: "Setup not found" }, 404);
      }
      const { name, instructions, deviceRefs, operableDeviceRefs } =
        c.req.valid("json");
      const byRef = new Map(setup.devices.map((d) => [d.ref, d]));
      const unknown = deviceRefs.filter((ref) => !byRef.has(ref));
      if (unknown.length > 0) {
        return c.json(
          { error: `Unknown devices: ${unknown.join(", ")}` },
          400,
        );
      }
      const claimed = claimedDevices(await store.listSpaces());
      const taken = deviceRefs.filter((ref) => claimed.has(ref));
      if (taken.length > 0) {
        return c.json(
          { error: `Already in another space: ${taken.join(", ")}` },
          409,
        );
      }
      const chosen = deviceRefs.flatMap((ref) => byRef.get(ref) ?? []);
      const operable = chosen.filter(
        (device) =>
          device.actions.length > 0 && operableDeviceRefs.includes(device.ref),
      );
      let verdict;
      try {
        verdict = await reviewer.review({
          name,
          instructions,
          devices: chosen.map(({ name, kind, area }) => ({ name, kind, area })),
        });
      } catch (error) {
        return c.json(failure(error), 502);
      }
      if (!verdict.allowed) {
        return c.json({ created: false as const, verdict }, 200);
      }
      const space = await store.createSpace({
        name,
        instructions,
        guidelinesAcceptedAt: Date.now(),
        deviceIds: chosen.map((device) => device.ref),
        operableDeviceIds: operable.map((device) => device.ref),
      });
      setups.delete(setup.id);
      return c.json({ created: true as const, space }, 201);
    });
}

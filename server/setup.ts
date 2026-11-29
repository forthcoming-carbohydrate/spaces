import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { z } from "zod";
import type { LiveDevice } from "../src/lib/device-protocol";
import {
  setupAnswerSchema,
  setupCreateSchema,
} from "../src/lib/setup-schema";
import type { AvailableDevice, SetupState } from "../src/lib/setup-schema";
import type { Space } from "../src/lib/space-schema";
import { connectedDevices } from "./devices";
import { spaceGuidelines } from "./policy";
import type { PolicyReviewer } from "./policy";
import { describeAnswer } from "./setup-agent";
import type { SpaceSetupAgent } from "./setup-agent";
import type { SpaceStore } from "./store";

type Setup = SetupState & {
  sessionId: string;
  toolUseIds: Array<string>;
  busy: boolean;
};

type Inventory = () => Array<{ hub: string; device: LiveDevice }>;

const deviceKey = (hub: string, deviceId: string) => `${hub}/${deviceId}`;

function claimedDevices(spaces: Array<Space>) {
  return new Set(
    spaces.flatMap((space) =>
      space.devices.map((d) =>
        d.source
          ? deviceKey(d.source.hub, d.source.deviceId)
          : deviceKey(space.id, d.id),
      ),
    ),
  );
}

function validate<T extends z.ZodType>(schema: T) {
  return zValidator("json", schema, (result, c) => {
    if (!result.success) {
      return c.json({ error: z.prettifyError(result.error) }, 400);
    }
    return undefined;
  });
}

const view = ({ id, devices, step }: Setup): SetupState => ({
  id,
  devices,
  step,
});

const failure = (error: unknown) => ({
  error: error instanceof Error ? error.message : "Setup failed.",
});

// In-memory, like the store: a setup in progress is lost on restart.
export function setupRoutes(
  store: SpaceStore,
  agent: SpaceSetupAgent | undefined,
  reviewer: PolicyReviewer,
  inventory: Inventory = connectedDevices,
) {
  const setups = new Map<string, Setup>();

  async function availableDevices(): Promise<Array<AvailableDevice>> {
    const claimed = claimedDevices(await store.listSpaces());
    return inventory()
      .filter(({ hub, device }) => !claimed.has(deviceKey(hub, device.id)))
      .map(({ hub, device }) => ({
        ref: deviceKey(hub, device.id),
        hub,
        id: device.id,
        name: device.name,
        kind: device.kind,
        area: device.area,
        model: device.model,
        actions: device.actions.map(({ name, description }) => ({
          name,
          description,
        })),
      }));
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
    .post("/setup/:setupId/answer", validate(setupAnswerSchema), async (c) => {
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
    .post("/setup/:setupId/create", validate(setupCreateSchema), async (c) => {
      const setup = setups.get(c.req.param("setupId"));
      if (!setup) {
        return c.json({ error: "Setup not found" }, 404);
      }
      const { name, instructions, deviceRefs } = c.req.valid("json");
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
      const origin = new URL(c.req.url).origin;
      const space = await store.createSpace({
        name,
        instructions,
        guidelinesAcceptedAt: Date.now(),
        devices: chosen.map((device) => ({
          name: device.name,
          mcpUrl: `${origin}/api/spaces/${device.hub}/devices/${device.id}/mcp`,
          source: { hub: device.hub, deviceId: device.id },
        })),
      });
      setups.delete(setup.id);
      return c.json({ created: true as const, space }, 201);
    });
}

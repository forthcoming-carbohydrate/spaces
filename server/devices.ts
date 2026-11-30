import { Hono } from "hono";
import {
  deviceQuerySchema,
  deviceUpdateSchema,
  newDeviceSchema,
  toolCallSchema,
} from "../src/lib/device-schema";
import type { DeviceStatus } from "../src/lib/device-schema";
import {
  createHardware,
  deviceTypeInfo,
  deviceTypes,
  findDeviceType,
} from "./hardware";
import type { Hardware } from "./hardware";
import type { DeviceStore, SpaceStore } from "./store";
import { notFound, validate } from "./validate";

export function deviceRoutes(
  store: DeviceStore & SpaceStore,
  hardware: Hardware = createHardware(),
) {
  return new Hono()
    .get("/device-types", (c) => c.json(deviceTypes.map(deviceTypeInfo), 200))
    .get("/devices", validate("query", deviceQuerySchema), async (c) => {
      const query = c.req.valid("query");
      if (query.spaceId && !(await store.getSpace(query.spaceId))) {
        return c.json(notFound("Space"), 404);
      }
      return c.json(await store.listDevices(query), 200);
    })
    .post("/devices", validate("json", newDeviceSchema), async (c) => {
      const input = c.req.valid("json");
      if (!findDeviceType(input.typeId)) {
        return c.json({ error: `Unknown device type "${input.typeId}"` }, 400);
      }
      return c.json(await store.createDevice(input), 201);
    })
    .get("/devices/:deviceId", async (c) => {
      const device = await store.getDevice(c.req.param("deviceId"));
      return device ? c.json(device, 200) : c.json(notFound("Device"), 404);
    })
    .patch(
      "/devices/:deviceId",
      validate("json", deviceUpdateSchema),
      async (c) => {
        const device = await store.updateDevice(
          c.req.param("deviceId"),
          c.req.valid("json"),
        );
        return device ? c.json(device, 200) : c.json(notFound("Device"), 404);
      },
    )
    .delete("/devices/:deviceId", async (c) =>
      (await store.deleteDevice(c.req.param("deviceId")))
        ? c.body(null, 204)
        : c.json(notFound("Device"), 404),
    )
    .get("/devices/:deviceId/status", async (c) => {
      const device = await store.getDevice(c.req.param("deviceId"));
      if (!device) {
        return c.json(notFound("Device"), 404);
      }
      const info = hardware.readDeviceInfo(device);
      const status: DeviceStatus = {
        online: info !== null,
        info,
        tools: hardware.listTools(device),
        actions: hardware.simpleActions(device),
      };
      return c.json(status, 200);
    })
    .post(
      "/devices/:deviceId/tools/:tool",
      validate("json", toolCallSchema),
      async (c) => {
        const device = await store.getDevice(c.req.param("deviceId"));
        if (!device) {
          return c.json(notFound("Device"), 404);
        }
        const result = await hardware.callTool(
          device,
          c.req.param("tool"),
          c.req.valid("json").args,
        );
        return result ? c.json(result, 200) : c.json(notFound("Tool"), 404);
      },
    )
    .all("/devices/:deviceId/mcp", async (c) => {
      const device = await store.getDevice(c.req.param("deviceId"));
      const handler = device && hardware.mcpHandler(device);
      return handler
        ? handler.fetch(c.req.raw)
        : c.json(notFound("Device"), 404);
    });
}

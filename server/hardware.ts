import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { ActionParam, LiveDevice } from "../src/lib/device-protocol";
import { deviceInfoSchema } from "../src/lib/device-schema";
import type {
  Device,
  DeviceInfo,
  DeviceSnapshot,
  DeviceType,
  ToolInfo,
  ToolResult,
} from "../src/lib/device-schema";
import { captureFrame, liveDevice, runAction } from "./gateway";

type Args = Record<string, string | number>;

// The connection to physical devices. Tests swap in a fake.
export type HardwareLink = {
  liveDevice: typeof liveDevice;
  captureFrame: typeof captureFrame;
  runAction: typeof runAction;
};

const gatewayLink: HardwareLink = { liveDevice, captureFrame, runAction };

type ToolDef = {
  name: string;
  description: string;
  readOnly: boolean;
  params?: Record<string, ActionParam>;
  // When set, the tool runs this action on the hardware and takes its
  // parameters (including the live enum of rooms or objects) from it.
  action?: string;
  run?: (
    live: LiveDevice,
    link: HardwareLink,
  ) => Promise<ToolResult> | ToolResult;
};

type HardwareType = DeviceType & { tools: Array<ToolDef> };

const text = (value: unknown): ToolResult => ({
  content: [
    {
      type: "text",
      text: typeof value === "string" ? value : JSON.stringify(value),
    },
  ],
});

const failure = (message: string): ToolResult => ({
  ...text(message),
  isError: true,
});

const deviceInfoTool: ToolDef = {
  name: "device_info",
  description:
    "Identify this device: manufacturer, model, serial number and firmware version.",
  readOnly: true,
};

const getState: ToolDef = {
  name: "get_state",
  description: "Read the device's current state and sensor values.",
  readOnly: true,
  run: (live) => ({
    ...text(live.state),
    structuredContent: live.state,
  }),
};

const captureFrameTool: ToolDef = {
  name: "capture_frame",
  description: "Capture a still image from the device's camera (640×360 JPEG).",
  readOnly: true,
  run: async (live, link) => {
    const capture = await link.captureFrame(live.id);
    return capture.ok
      ? {
          content: [
            {
              type: "image",
              data: Buffer.from(capture.jpeg).toString("base64"),
              mimeType: "image/jpeg",
            },
          ],
        }
      : failure(capture.error);
  },
};

const action = (
  name: string,
  description: string,
  params: Record<string, ActionParam> = {},
): ToolDef => ({ name, description, readOnly: false, action: name, params });

const room = (description: string) =>
  ({ room: { type: "string", description } }) satisfies Record<
    string,
    ActionParam
  >;

export const deviceTypes: Array<HardwareType> = [
  {
    id: "lumen-w2",
    kind: "camera",
    manufacturer: "Lumen",
    model: "W2",
    description: "Wall-mounted 1080p camera with a 110° wide-angle lens.",
    tools: [getState, captureFrameTool],
  },
  {
    id: "kestrel-ra5",
    kind: "arm",
    manufacturer: "Kestrel Robotics",
    model: "RA-5",
    description:
      "5-axis benchtop arm with a parallel gripper and wrist camera. 1.5 kg payload.",
    tools: [
      getState,
      captureFrameTool,
      action("pick", "Pick up an object from the bench.", {
        object: { type: "string", description: "Object to pick up" },
      }),
      action(
        "place",
        "Put the held object down at a spot or on top of another object.",
        { on: { type: "string", description: "Where to put it" } },
      ),
      action("home", "Return to the rest pose."),
    ],
  },
  {
    id: "drift-s3",
    kind: "vacuum",
    manufacturer: "Drift",
    model: "S3",
    description:
      "Lidar-navigating robot vacuum with a front camera and self-charging dock.",
    tools: [
      getState,
      captureFrameTool,
      action(
        "clean",
        "Vacuum a room, then return to the dock.",
        room("Room to clean"),
      ),
      action("go_to", "Drive to a room and wait there.", room("Destination")),
      action("dock", "Return to the charging dock."),
      action("stop", "Stop where it is."),
    ],
  },
  {
    id: "aeris-aq1",
    kind: "sensor",
    manufacturer: "Aeris",
    model: "AQ-1",
    description: "Air quality monitor for PM2.5, temperature and humidity.",
    tools: [getState],
  },
  {
    id: "hearth-t4",
    kind: "thermostat",
    manufacturer: "Hearth",
    model: "T4",
    description: "Smart thermostat with a temperature and humidity sensor.",
    tools: [getState],
  },
  {
    id: "portal-gd2",
    kind: "switch",
    manufacturer: "Portal",
    model: "GD-2",
    description: "Wi-Fi garage door controller with open and closed sensing.",
    tools: [
      getState,
      action("open", "Open the garage door."),
      action("close", "Close the garage door."),
    ],
  },
  {
    id: "frostline-p1",
    kind: "sensor",
    manufacturer: "Frostline",
    model: "P1",
    description: "Wireless probe thermometer for freezers and fridges.",
    tools: [getState],
  },
  {
    id: "aquaguard-l1",
    kind: "sensor",
    manufacturer: "Aquaguard",
    model: "L1",
    description: "Floor water leak sensor.",
    tools: [getState],
  },
  {
    id: "aeris-th1",
    kind: "sensor",
    manufacturer: "Aeris",
    model: "TH-1",
    description: "Temperature and humidity sensor for greenhouses and sheds.",
    tools: [getState],
  },
  {
    id: "rootwise-s2",
    kind: "sensor",
    manufacturer: "Rootwise",
    model: "S2",
    description: "Capacitive soil moisture probe.",
    tools: [getState],
  },
  {
    id: "ampwise-cb4",
    kind: "switch",
    manufacturer: "Ampwise",
    model: "CB-4",
    description:
      "Smart breaker panel that can cut and restore power to a workshop's machine circuits.",
    tools: [
      getState,
      action("cut_power", "Cut power to every machine circuit."),
      action("restore_power", "Restore power to the machine circuits."),
    ],
  },
  {
    id: "rainline-v1",
    kind: "switch",
    manufacturer: "Rainline",
    model: "V1",
    description: "Solenoid valve controller for drip irrigation lines.",
    tools: [
      getState,
      action("water", "Open the drip line for a number of minutes.", {
        minutes: { type: "number", description: "How long to water" },
      }),
      action("stop", "Close the valve now."),
    ],
  },
];

export const deviceTypeInfo = (type: HardwareType): DeviceType => ({
  id: type.id,
  kind: type.kind,
  manufacturer: type.manufacturer,
  model: type.model,
  description: type.description,
});

export const findDeviceType = (typeId: string) =>
  deviceTypes.find((t) => t.id === typeId);

function deviceInfo(type: HardwareType, live: LiveDevice): DeviceInfo {
  return {
    manufacturer: type.manufacturer,
    model: type.model,
    serialNumber: live.serialNumber,
    firmwareVersion: live.firmwareVersion,
  };
}

function paramSchema(param: ActionParam) {
  const [first, ...rest] = param.enum ?? [];
  const base =
    first === undefined
      ? param.type === "number"
        ? z.number()
        : z.string()
      : z.enum([first, ...rest]);
  const described = base.describe(param.description);
  return param.optional ? described.optional() : described;
}

function inputSchema(tool: ToolDef, live: LiveDevice | undefined) {
  const params =
    live?.actions.find((a) => a.name === tool.action)?.params ?? tool.params;
  return z.object(
    Object.fromEntries(
      Object.entries(params ?? {}).map(([key, p]) => [key, paramSchema(p)]),
    ),
  );
}

function allTools(type: HardwareType) {
  return [deviceInfoTool, ...type.tools];
}

// Actions that take no parameters, which a physical model can choose.
function simpleActions(device: Device) {
  const type = findDeviceType(device.typeId);
  return (type?.tools ?? [])
    .filter((t) => t.action && Object.keys(t.params ?? {}).length === 0)
    .map(({ name, description }) => ({ name, description }));
}

export function createHardware(link: HardwareLink = gatewayLink) {
  function listTools(device: Device): Array<ToolInfo> {
    const type = findDeviceType(device.typeId);
    const live = link.liveDevice(device.id);
    return type
      ? allTools(type).map((tool) => ({
          name: tool.name,
          description: tool.description,
          inputSchema: z.toJSONSchema(inputSchema(tool, live)),
        }))
      : [];
  }

  function readDeviceInfo(device: Device) {
    const type = findDeviceType(device.typeId);
    const live = link.liveDevice(device.id);
    return type && live ? deviceInfo(type, live) : null;
  }

  async function callTool(
    device: Device,
    toolName: string,
    rawArgs: unknown,
  ): Promise<ToolResult | undefined> {
    const type = findDeviceType(device.typeId);
    const tool = type && allTools(type).find((t) => t.name === toolName);
    if (!type || !tool) {
      return undefined;
    }
    const live = link.liveDevice(device.id);
    if (!live) {
      return failure(`${device.name} is offline`);
    }
    const parsed = inputSchema(tool, live).safeParse(rawArgs);
    if (!parsed.success) {
      return failure(z.prettifyError(parsed.error));
    }
    const args: Args = Object.fromEntries(
      Object.entries(parsed.data).flatMap(([key, value]) =>
        value === undefined ? [] : [[key, value]],
      ),
    );
    if (tool === deviceInfoTool) {
      const info = deviceInfo(type, live);
      return { ...text(info), structuredContent: info };
    }
    if (tool.action) {
      const result = await link.runAction(device.id, tool.action, args);
      return result.ok
        ? {
            ...text(result.result ?? "Done"),
            structuredContent: result.result,
          }
        : failure(result.error);
    }
    return tool.run ? tool.run(live, link) : failure("Not implemented");
  }

  function mcpServer(device: Device, type: HardwareType) {
    const server = new McpServer({
      name: `${type.manufacturer} ${type.model}`,
      version: "1.0.0",
    });
    const live = link.liveDevice(device.id);
    for (const tool of allTools(type)) {
      server.registerTool(
        tool.name,
        {
          description: tool.description,
          inputSchema: inputSchema(tool, live),
          outputSchema: tool === deviceInfoTool ? deviceInfoSchema : undefined,
          annotations: {
            readOnlyHint: tool.readOnly,
            destructiveHint: false,
          },
        },
        async (args: unknown) => {
          const result = await callTool(device, tool.name, args);
          return result ?? failure("Unknown tool");
        },
      );
    }
    return server;
  }

  function mcpHandler(device: Device) {
    const type = findDeviceType(device.typeId);
    return type ? createMcpHandler(() => mcpServer(device, type)) : undefined;
  }

  function snapshot(device: Device): DeviceSnapshot {
    const type = findDeviceType(device.typeId);
    const live = type && link.liveDevice(device.id);
    return {
      id: device.id,
      name: device.name,
      kind: type?.kind ?? null,
      manufacturer: type?.manufacturer ?? null,
      model: type?.model ?? null,
      description: type?.description ?? null,
      online: live !== undefined,
      serialNumber: live?.serialNumber ?? null,
      firmwareVersion: live?.firmwareVersion ?? null,
      area: live?.area ?? null,
      state: live?.state ?? null,
      capabilities: listTools(device).map(({ name, description }) => ({
        name,
        description,
      })),
    };
  }

  return {
    listTools,
    readDeviceInfo,
    callTool,
    mcpHandler,
    snapshot,
    simpleActions,
  };
}

export type Hardware = ReturnType<typeof createHardware>;

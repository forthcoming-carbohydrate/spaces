import { useSyncExternalStore } from "react";
import { z } from "zod";

// UI mock: spaces live in the browser (localStorage) until there is a real API.

export const spaceKinds = [
  "home",
  "workshop",
  "studio",
  "shop",
  "office",
  "garden",
] as const;
export type SpaceKind = (typeof spaceKinds)[number];

export const deviceTypes = [
  "camera",
  "sensor",
  "microphone",
  "speaker",
  "lock",
  "display",
] as const;
export type DeviceType = (typeof deviceTypes)[number];

export const newSpaceSchema = z.object({
  name: z.string().trim().min(1, "Give your space a name"),
  kind: z.enum(spaceKinds),
  location: z.string().trim(),
  description: z.string().trim(),
});
export type NewSpaceInput = z.infer<typeof newSpaceSchema>;

export const newDeviceSchema = z.object({
  name: z.string().trim().min(1, "Name the device"),
  type: z.enum(deviceTypes),
  area: z.string().trim(),
});
export type NewDeviceInput = z.infer<typeof newDeviceSchema>;

export type Device = NewDeviceInput & {
  id: string;
  status: "online" | "offline";
};

export type Message = { role: "user" | "assistant"; text: string };

export type Conversation = {
  id: string;
  title: string;
  updatedAt: number;
  messages: Array<Message>;
};

export type Space = NewSpaceInput & {
  id: string;
  createdAt: number;
  updatedAt: number;
  instructions: string;
  areas: Array<string>;
  devices: Array<Device>;
  conversations: Array<Conversation>;
};

const STORAGE_KEY = "spaces.v1";
const storedSpacesSchema = z.array(
  z.custom<Space>(
    (v) => typeof v === "object" && v !== null && "id" in v && "devices" in v,
  ),
);
const HOUR = 60 * 60 * 1000;

function seed(): Array<Space> {
  const now = Date.now();
  return [
    {
      id: "workshop",
      name: "Woodshop",
      kind: "workshop",
      location: "Detached garage",
      description:
        "Furniture builds and repairs. Table saw, planer, and a finishing corner.",
      instructions:
        "Flag anyone at the table saw without eye protection. Keep humidity between 35–50% for stock acclimation.",
      areas: ["Bench", "Saw station", "Finishing corner"],
      devices: [
        {
          id: "d1",
          name: "Overhead cam",
          type: "camera",
          area: "Bench",
          status: "online",
        },
        {
          id: "d2",
          name: "Saw cam",
          type: "camera",
          area: "Saw station",
          status: "online",
        },
        {
          id: "d3",
          name: "Hygrometer",
          type: "sensor",
          area: "Finishing corner",
          status: "online",
        },
        {
          id: "d4",
          name: "Dust collector plug",
          type: "sensor",
          area: "Saw station",
          status: "offline",
        },
      ],
      conversations: [
        {
          id: "c1",
          title: "Why is the planer leaving snipe?",
          updatedAt: now - 2 * HOUR,
          messages: [
            {
              role: "user",
              text: "Why is the planer leaving snipe on the walnut boards?",
            },
            {
              role: "assistant",
              text: "Looking at the saw cam from the last run, the boards are dropping as they leave the outfeed roller. Try supporting the outfeed end level with the bed, and feed boards butted end to end.",
            },
          ],
        },
      ],
      createdAt: now - 72 * HOUR,
      updatedAt: now - 2 * HOUR,
    },
    {
      id: "home",
      name: "Home",
      kind: "home",
      location: "Oakland, CA",
      description: "The house: kitchen, living room, and the back garden.",
      instructions:
        "Quiet hours 10pm–7am. Don't announce anything on speakers then.",
      areas: ["Kitchen", "Living room", "Entry", "Back garden"],
      devices: [
        {
          id: "d5",
          name: "Front door",
          type: "lock",
          area: "Entry",
          status: "online",
        },
        {
          id: "d6",
          name: "Kitchen speaker",
          type: "speaker",
          area: "Kitchen",
          status: "online",
        },
        {
          id: "d7",
          name: "Garden cam",
          type: "camera",
          area: "Back garden",
          status: "online",
        },
      ],
      conversations: [
        {
          id: "c2",
          title: "Did the tomatoes get watered?",
          updatedAt: now - 26 * HOUR,
          messages: [
            {
              role: "user",
              text: "Did the tomatoes get watered this morning?",
            },
            {
              role: "assistant",
              text: "Yes. The garden cam shows the drip line running from 6:02 to 6:20am, and the soil looks dark around all four plants.",
            },
          ],
        },
      ],
      createdAt: now - 240 * HOUR,
      updatedAt: now - 26 * HOUR,
    },
  ];
}

function load(): Array<Space> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = storedSpacesSchema.safeParse(JSON.parse(raw));
      if (parsed.success) {
        return parsed.data;
      }
    }
  } catch {
    // Fall through to seed data.
  }
  return seed();
}

let spaces = load();
const listeners = new Set<() => void>();

function commit(next: Array<Space>) {
  spaces = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(spaces));
  } catch {
    // Storage unavailable; keep in memory.
  }
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function updateSpace(id: string, fn: (space: Space) => Space) {
  commit(spaces.map((s) => (s.id === id ? fn(s) : s)));
}

const id = () => crypto.randomUUID().slice(0, 8);

export function useSpaces() {
  return useSyncExternalStore(subscribe, () => spaces);
}

export function useSpace(spaceId: string) {
  return useSpaces().find((s) => s.id === spaceId);
}

export function createSpace(input: NewSpaceInput): Space {
  const now = Date.now();
  const space: Space = {
    ...input,
    id: id(),
    instructions: "",
    areas: [],
    devices: [],
    conversations: [],
    createdAt: now,
    updatedAt: now,
  };
  commit([space, ...spaces]);
  return space;
}

export function addDevice(spaceId: string, input: NewDeviceInput) {
  updateSpace(spaceId, (s) => ({
    ...s,
    areas:
      input.area && !s.areas.includes(input.area)
        ? [...s.areas, input.area]
        : s.areas,
    devices: [...s.devices, { ...input, id: id(), status: "online" }],
    updatedAt: Date.now(),
  }));
}

export function removeDevice(spaceId: string, deviceId: string) {
  updateSpace(spaceId, (s) => ({
    ...s,
    devices: s.devices.filter((d) => d.id !== deviceId),
  }));
}

export function addArea(spaceId: string, area: string) {
  updateSpace(spaceId, (s) =>
    s.areas.includes(area) ? s : { ...s, areas: [...s.areas, area] },
  );
}

export function setInstructions(spaceId: string, instructions: string) {
  updateSpace(spaceId, (s) => ({ ...s, instructions }));
}

const MOCK_REPLY =
  "This is a UI mock, so there's no model behind it yet. Once connected, Claude will answer using this space's devices, areas, and instructions.";

export function startConversation(
  spaceId: string,
  prompt: string,
): Conversation {
  const now = Date.now();
  const conversation: Conversation = {
    id: id(),
    title: prompt.length > 60 ? `${prompt.slice(0, 57)}…` : prompt,
    updatedAt: now,
    messages: [
      { role: "user", text: prompt },
      { role: "assistant", text: MOCK_REPLY },
    ],
  };
  updateSpace(spaceId, (s) => ({
    ...s,
    conversations: [conversation, ...s.conversations],
    updatedAt: now,
  }));
  return conversation;
}

export function reply(spaceId: string, conversationId: string, prompt: string) {
  const now = Date.now();
  updateSpace(spaceId, (s) => ({
    ...s,
    updatedAt: now,
    conversations: s.conversations.map((c) =>
      c.id === conversationId
        ? {
            ...c,
            updatedAt: now,
            messages: [
              ...c.messages,
              { role: "user", text: prompt },
              { role: "assistant", text: MOCK_REPLY },
            ],
          }
        : c,
    ),
  }));
}

export function recentConversations(all: Array<Space>, limit = 8) {
  return all
    .flatMap((space) =>
      space.conversations.map((conversation) => ({ space, conversation })),
    )
    .sort((a, b) => b.conversation.updatedAt - a.conversation.updatedAt)
    .slice(0, limit);
}

export function timeAgo(timestamp: number) {
  const minutes = Math.round((Date.now() - timestamp) / 60_000);
  if (minutes < 1) {
    return "just now";
  }
  if (minutes < 60) {
    return `${minutes}m ago`;
  }
  const hours = Math.round(minutes / 60);
  if (hours < 24) {
    return `${hours}h ago`;
  }
  return `${Math.round(hours / 24)}d ago`;
}

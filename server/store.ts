import { z } from "zod";
import type {
  Device,
  DeviceQuery,
  DeviceUpdate,
  NewDeviceInput,
} from "../src/lib/device-schema";
import type {
  Conversation,
  ConversationSummary,
  Finding,
  FindingPage,
  FindingPageQuery,
  FindingQuery,
  Message,
  NewFindingInput,
  NewSpace,
  Space,
  SpaceUpdate,
} from "../src/lib/space-schema";

export interface SpaceStore {
  listSpaces(): Promise<Array<Space>>;
  getSpace(id: string): Promise<Space | undefined>;
  createSpace(input: NewSpace): Promise<Space>;
  updateSpace(id: string, patch: SpaceUpdate): Promise<Space | undefined>;
  deleteSpace(id: string): Promise<boolean>;

  addDeviceToSpace(
    spaceId: string,
    deviceId: string,
  ): Promise<Space | undefined>;
  removeDeviceFromSpace(
    spaceId: string,
    deviceId: string,
  ): Promise<Space | undefined>;

  listFindings(spaceId: string, query?: FindingQuery): Promise<Array<Finding>>;
  // Undefined when the cursor isn't one this store issued.
  findingsPage(
    spaceId: string,
    query: FindingPageQuery,
  ): Promise<FindingPage | undefined>;
  addFinding(spaceId: string, input: NewFindingInput): Promise<Finding>;
  updateFinding(
    spaceId: string,
    findingId: string,
    patch: { seen: boolean },
  ): Promise<Finding | undefined>;
}

export interface DeviceStore {
  listDevices(query?: DeviceQuery): Promise<Array<Device>>;
  getDevice(id: string): Promise<Device | undefined>;
  createDevice(input: NewDeviceInput): Promise<Device>;
  updateDevice(id: string, patch: DeviceUpdate): Promise<Device | undefined>;
  deleteDevice(id: string): Promise<boolean>;
}

export interface ConversationStore {
  listConversations(query?: {
    spaceId?: string;
    limit?: number;
  }): Promise<Array<ConversationSummary>>;
  getConversation(id: string): Promise<Conversation | undefined>;
  createConversation(
    spaceId: string,
    messages: Array<Message>,
    sessionId?: string,
  ): Promise<Conversation>;
  appendMessages(
    id: string,
    messages: Array<Message>,
    sessionId?: string,
  ): Promise<Conversation | undefined>;
}

export type Seed = {
  devices: Array<Device>;
  spaces: Array<Space>;
  findings: Array<Finding>;
  conversations: Array<Conversation>;
};

const newId = () => Bun.randomUUIDv7();

function titleFrom(prompt: string) {
  return prompt.length > 60 ? `${prompt.slice(0, 57)}…` : prompt;
}

function summarize({ messages: _, ...summary }: Conversation) {
  return summary;
}

type FindingKey = Pick<Finding, "at" | "id">;

const newestFirst = (a: FindingKey, b: FindingKey) =>
  b.at - a.at || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0);

const cursorSchema = z.tuple([z.number(), z.string()]);

// A cursor names the last finding of a page, so findings added while a client
// pages through don't shift or repeat the pages after it.
const encodeCursor = ({ at, id }: FindingKey) =>
  Buffer.from(JSON.stringify([at, id])).toString("base64url");

function decodeCursor(cursor: string): FindingKey | undefined {
  try {
    const parsed = cursorSchema.safeParse(
      JSON.parse(Buffer.from(cursor, "base64url").toString()),
    );
    return parsed.success
      ? { at: parsed.data[0], id: parsed.data[1] }
      : undefined;
  } catch {
    return undefined;
  }
}

// In-memory: everything resets when the server restarts. Swap for a Postgres
// implementation of the same interfaces when this deploys.
export class MemoryStore implements SpaceStore, DeviceStore, ConversationStore {
  private devices = new Map<string, Device>();
  private spaces = new Map<string, Space>();
  private findings = new Map<string, Finding>();
  private conversations = new Map<string, Conversation>();

  constructor(
    seed: Seed = { devices: [], spaces: [], findings: [], conversations: [] },
    private now: () => number = Date.now,
  ) {
    for (const d of seed.devices) {
      this.devices.set(d.id, structuredClone(d));
    }
    for (const s of seed.spaces) {
      this.spaces.set(s.id, structuredClone(s));
    }
    for (const f of seed.findings) {
      this.findings.set(f.id, structuredClone(f));
    }
    for (const c of seed.conversations) {
      this.conversations.set(c.id, structuredClone(c));
    }
  }

  async listSpaces() {
    return [...this.spaces.values()]
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((s) => structuredClone(s));
  }

  async getSpace(id: string) {
    const space = this.spaces.get(id);
    return space && structuredClone(space);
  }

  async createSpace(input: NewSpace) {
    const now = this.now();
    const space: Space = {
      id: newId(),
      name: input.name,
      instructions: input.instructions,
      deviceIds: input.deviceIds ?? [],
      guidelinesAcceptedAt: input.guidelinesAcceptedAt,
      createdAt: now,
      updatedAt: now,
    };
    this.spaces.set(space.id, space);
    return structuredClone(space);
  }

  async updateSpace(id: string, patch: SpaceUpdate) {
    return this.mutateSpace(id, (s) => Object.assign(s, patch));
  }

  async deleteSpace(id: string) {
    if (!this.spaces.delete(id)) {
      return false;
    }
    for (const [fid, f] of this.findings) {
      if (f.spaceId === id) {
        this.findings.delete(fid);
      }
    }
    for (const [cid, c] of this.conversations) {
      if (c.spaceId === id) {
        this.conversations.delete(cid);
      }
    }
    return true;
  }

  async addDeviceToSpace(spaceId: string, deviceId: string) {
    const space = this.spaces.get(spaceId);
    if (!space || !this.devices.has(deviceId)) {
      return undefined;
    }
    if (space.deviceIds.includes(deviceId)) {
      return structuredClone(space);
    }
    return this.mutateSpace(spaceId, (s) => s.deviceIds.push(deviceId));
  }

  async removeDeviceFromSpace(spaceId: string, deviceId: string) {
    const space = this.spaces.get(spaceId);
    if (!space?.deviceIds.includes(deviceId)) {
      return undefined;
    }
    return this.mutateSpace(spaceId, (s) => {
      s.deviceIds = s.deviceIds.filter((id) => id !== deviceId);
    });
  }

  async listDevices(query: DeviceQuery = {}) {
    if (query.spaceId === undefined) {
      return [...this.devices.values()]
        .sort((a, b) => a.createdAt - b.createdAt)
        .map((d) => structuredClone(d));
    }
    return (this.spaces.get(query.spaceId)?.deviceIds ?? []).flatMap((id) => {
      const device = this.devices.get(id);
      return device ? [structuredClone(device)] : [];
    });
  }

  async getDevice(id: string) {
    const device = this.devices.get(id);
    return device && structuredClone(device);
  }

  async createDevice(input: NewDeviceInput) {
    const now = this.now();
    const device: Device = {
      id: newId(),
      name: input.name,
      typeId: input.typeId,
      createdAt: now,
      updatedAt: now,
    };
    this.devices.set(device.id, device);
    return structuredClone(device);
  }

  async updateDevice(id: string, patch: DeviceUpdate) {
    const device = this.devices.get(id);
    if (!device) {
      return undefined;
    }
    Object.assign(device, patch, { updatedAt: this.now() });
    return structuredClone(device);
  }

  async deleteDevice(id: string) {
    if (!this.devices.delete(id)) {
      return false;
    }
    for (const space of this.spaces.values()) {
      if (space.deviceIds.includes(id)) {
        this.mutateSpace(space.id, (s) => {
          s.deviceIds = s.deviceIds.filter((d) => d !== id);
        });
      }
    }
    for (const [fid, f] of this.findings) {
      if (f.deviceId === id) {
        this.findings.delete(fid);
      }
    }
    return true;
  }

  async listFindings(spaceId: string, query: FindingQuery = {}) {
    const { deviceId, from, to, unseen } = query;
    return [...this.findings.values()]
      .filter(
        (f) =>
          f.spaceId === spaceId &&
          (deviceId === undefined || f.deviceId === deviceId) &&
          (from === undefined || f.at >= from) &&
          (to === undefined || f.at <= to) &&
          (!unseen || !f.seen),
      )
      .sort(newestFirst)
      .map((f) => structuredClone(f));
  }

  async findingsPage(
    spaceId: string,
    { limit, cursor, ...query }: FindingPageQuery,
  ) {
    const after = cursor === undefined ? undefined : decodeCursor(cursor);
    if (cursor !== undefined && !after) {
      return undefined;
    }
    const all = await this.listFindings(spaceId, query);
    const rest = after ? all.filter((f) => newestFirst(after, f) < 0) : all;
    const findings = rest.slice(0, limit);
    const last = findings.at(-1);
    return {
      findings,
      nextCursor: last && rest.length > limit ? encodeCursor(last) : null,
    };
  }

  async addFinding(spaceId: string, input: NewFindingInput) {
    const finding: Finding = {
      id: newId(),
      spaceId,
      deviceId: input.deviceId,
      summary: input.summary,
      at: input.at ?? this.now(),
      seen: false,
    };
    this.findings.set(finding.id, finding);
    return structuredClone(finding);
  }

  async updateFinding(
    spaceId: string,
    findingId: string,
    patch: { seen: boolean },
  ) {
    const finding = this.findings.get(findingId);
    if (finding?.spaceId !== spaceId) {
      return undefined;
    }
    finding.seen = patch.seen;
    return structuredClone(finding);
  }

  async listConversations(query: { spaceId?: string; limit?: number } = {}) {
    return [...this.conversations.values()]
      .filter((c) => !query.spaceId || c.spaceId === query.spaceId)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, query.limit)
      .map(summarize);
  }

  async getConversation(id: string) {
    const conversation = this.conversations.get(id);
    return conversation && structuredClone(conversation);
  }

  async createConversation(
    spaceId: string,
    messages: Array<Message>,
    sessionId?: string,
  ) {
    const now = this.now();
    const conversation: Conversation = {
      id: newId(),
      spaceId,
      title: titleFrom(messages[0]?.text ?? "New chat"),
      sessionId,
      createdAt: now,
      updatedAt: now,
      messages: structuredClone(messages),
    };
    this.conversations.set(conversation.id, conversation);
    this.touch(spaceId, now);
    return structuredClone(conversation);
  }

  async appendMessages(
    id: string,
    messages: Array<Message>,
    sessionId?: string,
  ) {
    const conversation = this.conversations.get(id);
    if (!conversation) {
      return undefined;
    }
    const now = this.now();
    conversation.messages.push(...structuredClone(messages));
    conversation.updatedAt = now;
    conversation.sessionId = sessionId ?? conversation.sessionId;
    this.touch(conversation.spaceId, now);
    return structuredClone(conversation);
  }

  private mutateSpace(id: string, fn: (space: Space) => void) {
    const space = this.spaces.get(id);
    if (!space) {
      return undefined;
    }
    fn(space);
    space.updatedAt = this.now();
    return structuredClone(space);
  }

  private touch(spaceId: string, at: number) {
    const space = this.spaces.get(spaceId);
    if (space) {
      space.updatedAt = at;
    }
  }
}

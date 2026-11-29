import type {
  Conversation,
  ConversationSummary,
  Device,
  Finding,
  FindingQuery,
  Message,
  NewDeviceInput,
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

  addDevice(
    spaceId: string,
    input: NewDeviceInput,
  ): Promise<Device | undefined>;
  updateDevice(
    spaceId: string,
    deviceId: string,
    patch: Partial<NewDeviceInput>,
  ): Promise<Device | undefined>;
  removeDevice(spaceId: string, deviceId: string): Promise<boolean>;

  listFindings(spaceId: string, query?: FindingQuery): Promise<Array<Finding>>;
  addFinding(spaceId: string, input: NewFindingInput): Promise<Finding>;
  updateFinding(
    spaceId: string,
    findingId: string,
    patch: { seen: boolean },
  ): Promise<Finding | undefined>;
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

// In-memory: everything resets when the server restarts. Swap for a Postgres
// implementation of the same interfaces when this deploys.
export class MemoryStore implements SpaceStore, ConversationStore {
  private spaces = new Map<string, Space>();
  private findings = new Map<string, Finding>();
  private conversations = new Map<string, Conversation>();

  constructor(
    seed: Seed = { spaces: [], findings: [], conversations: [] },
    private now: () => number = Date.now,
  ) {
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
      devices: (input.devices ?? []).map((d) => ({ id: newId(), ...d })),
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

  async addDevice(spaceId: string, input: NewDeviceInput) {
    const device: Device = { id: newId(), ...input };
    const space = this.mutateSpace(spaceId, (s) => s.devices.push(device));
    return space && structuredClone(device);
  }

  async updateDevice(
    spaceId: string,
    deviceId: string,
    patch: Partial<NewDeviceInput>,
  ) {
    const device = this.spaces
      .get(spaceId)
      ?.devices.find((d) => d.id === deviceId);
    if (!device) {
      return undefined;
    }
    this.mutateSpace(spaceId, () => Object.assign(device, patch));
    return structuredClone(device);
  }

  async removeDevice(spaceId: string, deviceId: string) {
    const space = this.spaces.get(spaceId);
    if (!space?.devices.some((d) => d.id === deviceId)) {
      return false;
    }
    this.mutateSpace(spaceId, (s) => {
      s.devices = s.devices.filter((d) => d.id !== deviceId);
    });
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
      .sort((a, b) => b.at - a.at)
      .map((f) => structuredClone(f));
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

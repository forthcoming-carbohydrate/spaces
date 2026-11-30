import { Hono } from "hono";
import { z } from "zod";
import {
  findingQuerySchema,
  newFindingSchema,
  newSpaceSchema,
  promptSchema,
  spaceUpdateSchema,
} from "../src/lib/space-schema";
import type { Message } from "../src/lib/space-schema";
import type { AgentTurn, Assistant } from "./agent";
import { createHardware } from "./hardware";
import type { Hardware } from "./hardware";
import type { ConversationStore, DeviceStore, SpaceStore } from "./store";
import { notFound, validate } from "./validate";

type AgentReply =
  | { ok: true; sessionId: string; messages: Array<Message> }
  | { ok: false; error: string };

export function spaceRoutes(
  store: SpaceStore & DeviceStore & ConversationStore,
  assistant?: Assistant,
  hardware: Hardware = createHardware(),
) {
  async function spaceDevices(spaceId: string) {
    return (await store.listDevices({ spaceId })).map(hardware.snapshot);
  }

  async function ask(turn: AgentTurn): Promise<AgentReply> {
    if (!assistant) {
      return {
        ok: false,
        error: "The agent isn't set up. Run `ant apply agents environments`.",
      };
    }
    try {
      const { sessionId, text, steps } = await assistant.reply(turn);
      return {
        ok: true,
        sessionId,
        messages: [
          { role: "user", text: turn.text },
          steps.length > 0
            ? { role: "assistant", text, steps }
            : { role: "assistant", text },
        ],
      };
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : "The agent failed.",
      };
    }
  }

  return new Hono()
    .get("/spaces", async (c) => c.json(await store.listSpaces(), 200))
    .post("/spaces", validate("json", newSpaceSchema), async (c) =>
      c.json(await store.createSpace(c.req.valid("json")), 201),
    )
    .get("/spaces/:spaceId", async (c) => {
      const space = await store.getSpace(c.req.param("spaceId"));
      return space ? c.json(space, 200) : c.json(notFound("Space"), 404);
    })
    .patch(
      "/spaces/:spaceId",
      validate("json", spaceUpdateSchema),
      async (c) => {
        const space = await store.updateSpace(
          c.req.param("spaceId"),
          c.req.valid("json"),
        );
        return space ? c.json(space, 200) : c.json(notFound("Space"), 404);
      },
    )
    .delete("/spaces/:spaceId", async (c) =>
      (await store.deleteSpace(c.req.param("spaceId")))
        ? c.body(null, 204)
        : c.json(notFound("Space"), 404),
    )

    .put("/spaces/:spaceId/devices/:deviceId", async (c) => {
      const { spaceId, deviceId } = c.req.param();
      const space = await store.addDeviceToSpace(spaceId, deviceId);
      if (space) {
        return c.json(space, 200);
      }
      return (await store.getSpace(spaceId))
        ? c.json(notFound("Device"), 404)
        : c.json(notFound("Space"), 404);
    })
    .delete("/spaces/:spaceId/devices/:deviceId", async (c) => {
      const { spaceId, deviceId } = c.req.param();
      const space = await store.removeDeviceFromSpace(spaceId, deviceId);
      if (space) {
        return c.json(space, 200);
      }
      return (await store.getSpace(spaceId))
        ? c.json(notFound("Device in this space"), 404)
        : c.json(notFound("Space"), 404);
    })

    .get(
      "/spaces/:spaceId/findings",
      validate("query", findingQuerySchema),
      async (c) => {
        const spaceId = c.req.param("spaceId");
        if (!(await store.getSpace(spaceId))) {
          return c.json(notFound("Space"), 404);
        }
        return c.json(
          await store.listFindings(spaceId, c.req.valid("query")),
          200,
        );
      },
    )
    .post(
      "/spaces/:spaceId/findings",
      validate("json", newFindingSchema),
      async (c) => {
        const spaceId = c.req.param("spaceId");
        const input = c.req.valid("json");
        const space = await store.getSpace(spaceId);
        if (!space) {
          return c.json(notFound("Space"), 404);
        }
        if (!space.deviceIds.includes(input.deviceId)) {
          return c.json(
            { error: `Space has no device "${input.deviceId}"` },
            400,
          );
        }
        return c.json(await store.addFinding(spaceId, input), 201);
      },
    )

    .get(
      "/conversations",
      validate(
        "query",
        z.object({
          spaceId: z.string().optional(),
          limit: z.coerce.number().int().positive().max(100).optional(),
        }),
      ),
      async (c) =>
        c.json(await store.listConversations(c.req.valid("query")), 200),
    )
    .post("/conversations", validate("json", promptSchema), async (c) => {
      const reply = await ask({
        space: null,
        devices: [],
        history: [],
        text: c.req.valid("json").text,
      });
      if (!reply.ok) {
        return c.json({ error: reply.error }, 502);
      }
      return c.json(
        await store.createConversation(null, reply.messages, reply.sessionId),
        201,
      );
    })
    .post(
      "/spaces/:spaceId/conversations",
      validate("json", promptSchema),
      async (c) => {
        const space = await store.getSpace(c.req.param("spaceId"));
        if (!space) {
          return c.json(notFound("Space"), 404);
        }
        const reply = await ask({
          space,
          devices: await spaceDevices(space.id),
          history: [],
          text: c.req.valid("json").text,
        });
        if (!reply.ok) {
          return c.json({ error: reply.error }, 502);
        }
        return c.json(
          await store.createConversation(
            space.id,
            reply.messages,
            reply.sessionId,
          ),
          201,
        );
      },
    )
    .get("/conversations/:conversationId", async (c) => {
      const conversation = await store.getConversation(
        c.req.param("conversationId"),
      );
      return conversation
        ? c.json(conversation, 200)
        : c.json(notFound("Conversation"), 404);
    })
    .post(
      "/conversations/:conversationId/messages",
      validate("json", promptSchema),
      async (c) => {
        const conversation = await store.getConversation(
          c.req.param("conversationId"),
        );
        if (!conversation) {
          return c.json(notFound("Conversation"), 404);
        }
        const space =
          conversation.spaceId === null
            ? null
            : await store.getSpace(conversation.spaceId);
        if (space === undefined) {
          return c.json(notFound("Conversation"), 404);
        }
        const reply = await ask({
          space,
          // Device files are only mounted when a session is created.
          devices:
            space && !conversation.sessionId
              ? await spaceDevices(space.id)
              : [],
          history: conversation.messages,
          sessionId: conversation.sessionId,
          text: c.req.valid("json").text,
        });
        if (!reply.ok) {
          return c.json({ error: reply.error }, 502);
        }
        const updated = await store.appendMessages(
          conversation.id,
          reply.messages,
          reply.sessionId,
        );
        return updated
          ? c.json(updated, 200)
          : c.json(notFound("Conversation"), 404);
      },
    );
}

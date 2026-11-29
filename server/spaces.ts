import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { z } from "zod";
import {
  deviceUpdateSchema,
  findingQuerySchema,
  findingUpdateSchema,
  newDeviceSchema,
  newFindingSchema,
  newSpaceSchema,
  promptSchema,
  spaceUpdateSchema,
} from "../src/lib/space-schema";
import type { Message } from "../src/lib/space-schema";
import type { AgentTurn, Assistant } from "./agent";
import type { ConversationStore, SpaceStore } from "./store";

function validate<T extends z.ZodType, Target extends "json" | "query">(
  target: Target,
  schema: T,
) {
  return zValidator(target, schema, (result, c) => {
    if (!result.success) {
      return c.json({ error: z.prettifyError(result.error) }, 400);
    }
    return undefined;
  });
}

const notFound = (what: string) => ({ error: `${what} not found` });

type AgentReply =
  | { ok: true; sessionId: string; messages: Array<Message> }
  | { ok: false; error: string };

export function spaceRoutes(
  store: SpaceStore & ConversationStore,
  assistant?: Assistant,
) {
  async function ask(turn: AgentTurn): Promise<AgentReply> {
    if (!assistant) {
      return {
        ok: false,
        error: "The agent isn't set up. Run `ant apply agents environments`.",
      };
    }
    try {
      const { sessionId, text } = await assistant.reply(turn);
      return {
        ok: true,
        sessionId,
        messages: [
          { role: "user", text: turn.text },
          { role: "assistant", text },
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

    .post(
      "/spaces/:spaceId/devices",
      validate("json", newDeviceSchema),
      async (c) => {
        const device = await store.addDevice(
          c.req.param("spaceId"),
          c.req.valid("json"),
        );
        return device ? c.json(device, 201) : c.json(notFound("Space"), 404);
      },
    )
    .patch(
      "/spaces/:spaceId/devices/:deviceId",
      validate("json", deviceUpdateSchema),
      async (c) => {
        const { spaceId, deviceId } = c.req.param();
        const device = await store.updateDevice(
          spaceId,
          deviceId,
          c.req.valid("json"),
        );
        return device ? c.json(device, 200) : c.json(notFound("Device"), 404);
      },
    )
    .delete("/spaces/:spaceId/devices/:deviceId", async (c) => {
      const { spaceId, deviceId } = c.req.param();
      return (await store.removeDevice(spaceId, deviceId))
        ? c.body(null, 204)
        : c.json(notFound("Device"), 404);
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
        if (!space.devices.some((d) => d.id === input.deviceId)) {
          return c.json(
            { error: `Space has no device "${input.deviceId}"` },
            400,
          );
        }
        return c.json(await store.addFinding(spaceId, input), 201);
      },
    )
    .patch(
      "/spaces/:spaceId/findings/:findingId",
      validate("json", findingUpdateSchema),
      async (c) => {
        const { spaceId, findingId } = c.req.param();
        const finding = await store.updateFinding(
          spaceId,
          findingId,
          c.req.valid("json"),
        );
        return finding
          ? c.json(finding, 200)
          : c.json(notFound("Finding"), 404);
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
        const space =
          conversation && (await store.getSpace(conversation.spaceId));
        if (!conversation || !space) {
          return c.json(notFound("Conversation"), 404);
        }
        const reply = await ask({
          space,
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

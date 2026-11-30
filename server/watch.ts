import { Hono } from "hono";
import type { SpaceStore } from "./store";
import { notFound } from "./validate";
import type { Watchers } from "./watcher";

export function watchRoutes(store: SpaceStore, watchers: Watchers) {
  const exists = async (spaceId: string) =>
    (await store.getSpace(spaceId)) !== undefined;

  return new Hono()
    .get("/spaces/:spaceId/watch", async (c) => {
      const spaceId = c.req.param("spaceId");
      return (await exists(spaceId))
        ? c.json(watchers.status(spaceId), 200)
        : c.json(notFound("Space"), 404);
    })
    .put("/spaces/:spaceId/watch", async (c) => {
      const status = await watchers.start(c.req.param("spaceId"));
      return status ? c.json(status, 200) : c.json(notFound("Space"), 404);
    })
    .delete("/spaces/:spaceId/watch", async (c) => {
      const spaceId = c.req.param("spaceId");
      return (await exists(spaceId))
        ? c.json(watchers.stop(spaceId), 200)
        : c.json(notFound("Space"), 404);
    });
}

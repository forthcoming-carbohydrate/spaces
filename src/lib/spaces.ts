import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { DetailedError, parseResponse } from "hono/client";
import type { ClientResponse } from "hono/client";
import { z } from "zod";
import { api } from "@/lib/api";
import type { SetupAnswer, SetupCreateInput } from "@/lib/setup-schema";
import type {
  FindingQuery,
  NewSpaceInput,
  SpaceUpdate,
} from "@/lib/space-schema";

export type {
  Conversation,
  ConversationSummary,
  Finding,
  Message,
  NewSpaceInput,
  Space,
  Step,
  StreamStatus,
  WatchStatus,
} from "@/lib/space-schema";
export { newSpaceSchema } from "@/lib/space-schema";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const errorBodySchema = z.object({ data: z.object({ error: z.string() }) });

function toApiError(error: unknown) {
  if (!(error instanceof DetailedError)) {
    return error;
  }
  const status = Number(error.statusCode);
  const body = errorBodySchema.safeParse(error.detail);
  return new ApiError(
    status,
    body.success ? body.data.data.error : `Request failed (${status})`,
  );
}

// parseResponse narrows the body to the success statuses; errors come back as
// ApiError carrying the server's `{ error }` message.
export async function data<T extends ClientResponse<unknown>>(request: Promise<T>) {
  try {
    return await parseResponse(request);
  } catch (error) {
    throw toApiError(error);
  }
}

export const isNotFound = (error: unknown) =>
  error instanceof ApiError && error.status === 404;

export const keys = {
  devices: ["devices"] as const,
  device: (id: string) => ["devices", id] as const,
  spaces: ["spaces"] as const,
  space: (id: string) => ["spaces", id] as const,
  findings: (spaceId: string, query: FindingQuery = {}) =>
    ["spaces", spaceId, "findings", query] as const,
  watch: (spaceId: string) => ["spaces", spaceId, "watch"] as const,
  conversations: ["conversations"] as const,
  conversation: (id: string) => ["conversations", id] as const,
};

const spacesQuery = queryOptions({
  queryKey: keys.spaces,
  queryFn: () => data(api.spaces.$get()),
});

const spaceQuery = (spaceId: string) =>
  queryOptions({
    queryKey: keys.space(spaceId),
    queryFn: () => data(api.spaces[":spaceId"].$get({ param: { spaceId } })),
    retry: (count, error) => !isNotFound(error) && count < 3,
  });

export function useSpaces() {
  return useQuery(spacesQuery);
}

export function useSpace(spaceId: string) {
  return useQuery(spaceQuery(spaceId));
}

const WATCH_POLL_MS = 3000;
// Slower while idle, to notice a watch started from another tab.
const IDLE_WATCH_POLL_MS = 15_000;

export function useWatch(spaceId: string) {
  return useQuery({
    queryKey: keys.watch(spaceId),
    queryFn: () =>
      data(api.spaces[":spaceId"].watch.$get({ param: { spaceId } })),
    refetchInterval: (query) =>
      query.state.data?.running ? WATCH_POLL_MS : IDLE_WATCH_POLL_MS,
  });
}

export function useStartWatch(spaceId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () =>
      data(api.spaces[":spaceId"].watch.$put({ param: { spaceId } })),
    onSuccess: (status) => client.setQueryData(keys.watch(spaceId), status),
  });
}

export function useStopWatch(spaceId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () =>
      data(api.spaces[":spaceId"].watch.$delete({ param: { spaceId } })),
    onSuccess: (status) => client.setQueryData(keys.watch(spaceId), status),
  });
}

export function useFindings(spaceId: string) {
  const { data: watch } = useWatch(spaceId);
  return useQuery({
    queryKey: keys.findings(spaceId),
    refetchInterval: watch?.running ? WATCH_POLL_MS : false,
    queryFn: () =>
      data(
        api.spaces[":spaceId"].findings.$get({ param: { spaceId }, query: {} }),
      ),
  });
}

export function useConversations(limit?: number) {
  return useQuery({
    queryKey: [...keys.conversations, { limit }],
    queryFn: () =>
      data(
        api.conversations.$get({
          query: limit ? { limit: String(limit) } : {},
        }),
      ),
  });
}

export function useSpaceConversations(spaceId: string) {
  return useQuery({
    queryKey: [...keys.conversations, { spaceId }],
    queryFn: () => data(api.conversations.$get({ query: { spaceId } })),
  });
}

export function useConversation(conversationId: string) {
  return useQuery({
    queryKey: keys.conversation(conversationId),
    queryFn: () =>
      data(
        api.conversations[":conversationId"].$get({
          param: { conversationId },
        }),
      ),
    retry: (count, error) => !isNotFound(error) && count < 3,
  });
}

// Every mutation refetches the space lists; the data set is small enough that
// precise cache updates aren't worth the bookkeeping.
export function useInvalidate() {
  const client = useQueryClient();
  return (...queryKeys: Array<ReadonlyArray<unknown>>) =>
    Promise.all(
      queryKeys.map((queryKey) => client.invalidateQueries({ queryKey })),
    );
}

export function useCreateSpace() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: NewSpaceInput) =>
      data(api.spaces.$post({ json: input })),
    onSuccess: () => invalidate(keys.spaces),
  });
}

export function useStartSetup() {
  return useMutation({ mutationFn: () => data(api.setup.$post()) });
}

export function useAnswerSetup(setupId: string) {
  return useMutation({
    mutationFn: (answer: SetupAnswer) =>
      data(
        api.setup[":setupId"].answer.$post({
          param: { setupId },
          json: answer,
        }),
      ),
  });
}

export function useCreateFromSetup(setupId: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: SetupCreateInput) =>
      data(
        api.setup[":setupId"].create.$post({
          param: { setupId },
          json: input,
        }),
      ),
    onSuccess: () => invalidate(keys.spaces),
  });
}

export function useUpdateSpace(spaceId: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (patch: SpaceUpdate) =>
      data(api.spaces[":spaceId"].$patch({ param: { spaceId }, json: patch })),
    onSuccess: () => invalidate(keys.spaces),
  });
}

export function useDeleteSpace() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (spaceId: string) =>
      data(api.spaces[":spaceId"].$delete({ param: { spaceId } })),
    onSuccess: (_, spaceId) => {
      client.removeQueries({ queryKey: keys.space(spaceId) });
      return Promise.all([
        client.invalidateQueries({ queryKey: keys.spaces }),
        client.invalidateQueries({ queryKey: keys.conversations }),
      ]);
    },
  });
}

export function useSetFindingSeen(spaceId: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ findingId, seen }: { findingId: string; seen: boolean }) =>
      data(
        api.spaces[":spaceId"].findings[":findingId"].$patch({
          param: { spaceId, findingId },
          json: { seen },
        }),
      ),
    onSuccess: () => invalidate(["spaces", spaceId, "findings"]),
  });
}

export function useStartConversation() {
  const client = useQueryClient();
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ spaceId, text }: { spaceId: string; text: string }) =>
      data(
        api.spaces[":spaceId"].conversations.$post({
          param: { spaceId },
          json: { text },
        }),
      ),
    onSuccess: (conversation) => {
      client.setQueryData(keys.conversation(conversation.id), conversation);
      return invalidate(keys.conversations, keys.spaces);
    },
  });
}

export function useReply(conversationId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (text: string) =>
      data(
        api.conversations[":conversationId"].messages.$post({
          param: { conversationId },
          json: { text },
        }),
      ),
    onSuccess: (conversation) => {
      client.setQueryData(keys.conversation(conversationId), conversation);
      return Promise.all([
        client.invalidateQueries({ queryKey: keys.conversations }),
        client.invalidateQueries({ queryKey: keys.spaces }),
      ]);
    },
  });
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

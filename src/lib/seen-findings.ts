import { useQueries } from "@tanstack/react-query";
import { useEffect, useSyncExternalStore } from "react";
import { z } from "zod";
import { findingsQuery, useSpaces } from "@/lib/spaces";
import type { Finding } from "@/lib/spaces";

// Which findings someone has seen is kept per browser, in localStorage.
const KEY = "klaus-seen-findings";
const listeners = new Set<() => void>();
let snapshot = read();

const seenSchema = z.record(z.string(), z.number());

function read(): Record<string, number> {
  try {
    const parsed = seenSchema.safeParse(
      JSON.parse(localStorage.getItem(KEY) ?? "{}"),
    );
    return parsed.success ? parsed.data : {};
  } catch {
    return {};
  }
}

function markSeen(spaceId: string, at: number) {
  if ((snapshot[spaceId] ?? 0) >= at) {
    return;
  }
  snapshot = { ...snapshot, [spaceId]: at };
  try {
    localStorage.setItem(KEY, JSON.stringify(snapshot));
  } catch {
    // Seen findings just aren't remembered across reloads.
  }
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function useSeen() {
  return useSyncExternalStore(subscribe, () => snapshot);
}

const unseen = (findings: Array<Finding> | undefined, seenAt = 0) =>
  (findings ?? []).filter((f) => f.at > seenAt).length;

// New findings per space, for every space.
export function useNewFindings() {
  const seen = useSeen();
  const { data: spaces = [] } = useSpaces();
  const results = useQueries({
    queries: spaces.map((space) => findingsQuery(space.id)),
  });
  return new Map(
    spaces.map((space, i) => [
      space.id,
      unseen(results[i]?.data, seen[space.id]),
    ]),
  );
}

// Findings showing on a space's page count as seen, including ones that
// arrive while it's open.
export function useMarkFindingsSeen(
  spaceId: string,
  findings: Array<Finding> | undefined,
) {
  const newest = findings?.reduce((max, f) => Math.max(max, f.at), 0) ?? 0;
  useEffect(() => {
    if (newest > 0) {
      markSeen(spaceId, newest);
    }
  }, [spaceId, newest]);
}

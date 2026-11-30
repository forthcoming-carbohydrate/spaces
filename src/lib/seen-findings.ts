import { useQueries } from "@tanstack/react-query";
import { useEffect, useSyncExternalStore } from "react";
import { z } from "zod";
import { findingsQuery, useSpaces } from "@/lib/spaces";
import type { Finding } from "@/lib/spaces";

// Seen findings are kept per browser rather than on the server. Ids, not
// times, since a finding's time is when its frame was taken and a slow model
// call can store it after newer ones.
const KEY = "klaus-seen-findings";
const seenSchema = z.array(z.string());
const listeners = new Set<() => void>();
let snapshot = read();

function read(): ReadonlySet<string> {
  try {
    const parsed = seenSchema.safeParse(
      JSON.parse(localStorage.getItem(KEY) ?? "[]"),
    );
    return new Set(parsed.success ? parsed.data : []);
  } catch {
    return new Set();
  }
}

function notify() {
  for (const listener of listeners) {
    listener();
  }
}

function markSeen(ids: Array<string>) {
  // Re-read so another tab's writes aren't lost.
  const current = read();
  if (ids.every((id) => current.has(id))) {
    return;
  }
  snapshot = new Set([...current, ...ids]);
  try {
    localStorage.setItem(KEY, JSON.stringify([...snapshot]));
  } catch {
    // Seen findings just aren't remembered across reloads.
  }
  notify();
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) {
    window.addEventListener("storage", onStorage);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener("storage", onStorage);
    }
  };
}

function onStorage(event: StorageEvent) {
  if (event.key === KEY) {
    snapshot = read();
    notify();
  }
}

function useSeen() {
  return useSyncExternalStore(subscribe, () => snapshot);
}

export function useNewFindings() {
  const seen = useSeen();
  const { data: spaces = [] } = useSpaces();
  const results = useQueries({
    queries: spaces.map((space) => findingsQuery(space.id)),
  });
  return new Map(
    spaces.map((space, i) => [
      space.id,
      (results[i]?.data ?? []).filter((f) => !seen.has(f.id)).length,
    ]),
  );
}

// Findings showing on a space's page count as seen, including ones that
// arrive while it's open.
export function useMarkFindingsSeen(findings: Array<Finding> | undefined) {
  const ids = findings?.map((f) => f.id).join(",") ?? "";
  useEffect(() => {
    if (ids) {
      markSeen(ids.split(","));
    }
  }, [ids]);
}

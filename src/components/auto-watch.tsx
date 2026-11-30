import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { WATCH_DURATION_MS } from "@/lib/space-schema";
import { useSpaces, useStartWatches } from "@/lib/spaces";

// Every space is watched while the app is open. Watches stop on the server
// after WATCH_DURATION_MS, so the app asks the person to come back rather
// than leaving the cameras unwatched without saying so.
export function AutoWatch() {
  const { data: spaces } = useSpaces();
  const { mutateAsync: startWatches } = useStartWatches();
  const requested = useRef(new Set<string>());
  const [startedAt, setStartedAt] = useState<number>();
  const [expired, setExpired] = useState(false);

  const start = useEffectEvent(async (spaceIds: Array<string>) => {
    for (const id of spaceIds) {
      requested.current.add(id);
    }
    const started = await startWatches(spaceIds).catch((): Array<string> => []);
    for (const id of spaceIds) {
      if (!started.includes(id)) {
        requested.current.delete(id);
      }
    }
    if (started.length > 0) {
      setStartedAt((at) => at ?? Date.now());
    }
  });

  useEffect(() => {
    const fresh = (spaces ?? [])
      .map((space) => space.id)
      .filter((id) => !requested.current.has(id));
    if (!expired && fresh.length > 0) {
      void start(fresh);
    }
  }, [spaces, expired]);

  useEffect(() => {
    if (startedAt === undefined) {
      return;
    }
    const timer = setTimeout(
      () => setExpired(true),
      startedAt + WATCH_DURATION_MS - Date.now(),
    );
    return () => clearTimeout(timer);
  }, [startedAt]);

  function resume() {
    requested.current = new Set();
    setStartedAt(undefined);
    setExpired(false);
  }

  return (
    <Dialog open={expired} disablePointerDismissal>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Klaus stopped watching</DialogTitle>
          <DialogDescription>
            Watching runs a model on every camera, which costs money, so it
            pauses after {WATCH_DURATION_MS / 60_000} minutes. Start it again
            to keep watching your spaces.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button onClick={resume}>Start watching again</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

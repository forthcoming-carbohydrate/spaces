import { useEffect, useRef, useState } from "react";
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
  const start = useStartWatches();
  const started = useRef(new Set<string>());
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    const fresh = (spaces ?? [])
      .map((space) => space.id)
      .filter((id) => !started.current.has(id));
    if (expired || fresh.length === 0) {
      return;
    }
    for (const id of fresh) {
      started.current.add(id);
    }
    start.mutate(fresh);
  }, [spaces, expired, start]);

  useEffect(() => {
    const timer = setTimeout(
      () => setExpired(true),
      startedAt + WATCH_DURATION_MS - Date.now(),
    );
    return () => clearTimeout(timer);
  }, [startedAt]);

  function resume() {
    started.current = new Set(spaces?.map((space) => space.id));
    start.mutate([...started.current]);
    setStartedAt(Date.now());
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

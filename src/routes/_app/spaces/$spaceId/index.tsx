import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  Check,
  Ellipsis,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import { z } from "zod";
import { ChatView } from "@/components/chat-view";
import { Composer } from "@/components/composer";
import { NotFound } from "@/components/not-found";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useDeviceStatus } from "@/lib/live-devices";
import {
  isNotFound,
  newDeviceSchema,
  timeAgo,
  useAddDevice,
  useDeleteSpace,
  useFindings,
  useRemoveDevice,
  useSetFindingSeen,
  useSpace,
  useSpaceConversations,
  useStartConversation,
  useUpdateSpace,
} from "@/lib/spaces";
import type { Finding, NewDeviceInput, Space } from "@/lib/spaces";

export const Route = createFileRoute("/_app/spaces/$spaceId/")({
  component: SpacePage,
});

function SpacePage() {
  const { spaceId } = Route.useParams();
  const { data: space, error } = useSpace(spaceId);

  if (isNotFound(error)) {
    return <NotFound />;
  }
  if (error) {
    return (
      <p className="py-24 text-center text-destructive">
        Couldn&apos;t load this space: {error.message}
      </p>
    );
  }
  if (!space) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-4 px-4 py-12 md:px-8">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-32" />
      </div>
    );
  }
  return <SpaceView space={space} />;
}

function SpaceView({ space }: { space: Space }) {
  const navigate = useNavigate();
  const startConversation = useStartConversation();

  async function ask(text: string) {
    const chat = await startConversation.mutateAsync({
      spaceId: space.id,
      text,
    });
    await navigate({
      to: "/spaces/$spaceId/chat/$chatId",
      params: { spaceId: space.id, chatId: chat.id },
      state: { justAnswered: true },
    });
  }

  if (startConversation.isPending) {
    return (
      <ChatView
        spaceId={space.id}
        spaceName={space.name}
        title={startConversation.variables.text}
        messages={[]}
        pendingText={startConversation.variables.text}
        onSubmit={ask}
      />
    );
  }

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-8 md:px-8 md:py-12 lg:grid-cols-[1fr_20rem]">
      <div className="min-w-0">
        <Link
          to="/spaces"
          className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          All spaces
        </Link>
        <div className="flex items-center gap-2">
          <h1 className="min-w-0 flex-1 truncate font-heading text-3xl tracking-tight">
            {space.name}
          </h1>
          <SpaceMenu space={space} />
        </div>

        <div className="mt-8">
          <Composer
            placeholder={`Ask about ${space.name}…`}
            initialText={
              startConversation.error
                ? startConversation.variables?.text
                : undefined
            }
            onSubmit={ask}
          />
          {startConversation.error && (
            <p className="mt-3 text-sm text-destructive">
              {startConversation.error.message}
            </p>
          )}
        </div>

        <FindingsSection space={space} />
        <ChatsSection spaceId={space.id} />
      </div>

      <aside className="space-y-4">
        <InstructionsCard space={space} />
        <DevicesCard space={space} />
      </aside>
    </div>
  );
}

function SpaceMenu({ space }: { space: Space }) {
  const [dialog, setDialog] = useState<"rename" | "delete" | null>(null);
  const close = () => setDialog(null);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" size="icon" aria-label="Space options" />
          }
        >
          <Ellipsis />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setDialog("rename")}>
            <Pencil />
            Rename
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            onClick={() => setDialog("delete")}
          >
            <Trash2 />
            Delete space
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {dialog === "rename" && <RenameDialog space={space} onClose={close} />}
      {dialog === "delete" && <DeleteDialog space={space} onClose={close} />}
    </>
  );
}

function RenameDialog({
  space,
  onClose,
}: {
  space: Space;
  onClose: () => void;
}) {
  const update = useUpdateSpace(space.id);
  const [name, setName] = useState(space.name);

  function submit(event: FormEvent) {
    event.preventDefault();
    update.mutate({ name }, { onSuccess: onClose });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Rename space</DialogTitle>
        </DialogHeader>
        <form id="rename-space" onSubmit={submit}>
          <Input
            aria-label="Space name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
        </form>
        {update.error && (
          <p className="text-sm text-destructive">{update.error.message}</p>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="rename-space"
            disabled={!name.trim() || update.isPending}
          >
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DeleteDialog({
  space,
  onClose,
}: {
  space: Space;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const deleteSpace = useDeleteSpace();

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete {space.name}?</DialogTitle>
          <DialogDescription>
            This removes the space with its devices, findings and chats. It
            can&apos;t be undone.
          </DialogDescription>
        </DialogHeader>
        {deleteSpace.error && (
          <p className="text-sm text-destructive">
            {deleteSpace.error.message}
          </p>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={deleteSpace.isPending}
            onClick={() =>
              deleteSpace.mutate(space.id, {
                onSuccess: () => {
                  void navigate({ to: "/spaces" });
                },
              })
            }
          >
            Delete space
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function FindingsSection({ space }: { space: Space }) {
  const { data: findings, error } = useFindings(space.id);
  const unseen = findings?.filter((f) => !f.seen).length ?? 0;

  return (
    <section>
      <h2 className="mt-10 mb-2 flex items-baseline gap-2 text-sm font-medium text-muted-foreground">
        Findings
        {unseen > 0 && (
          <span className="text-xs font-normal text-foreground">
            {unseen} new
          </span>
        )}
      </h2>
      {error ? (
        <p className="py-6 text-sm text-destructive">{error.message}</p>
      ) : !findings ? (
        <Skeleton className="h-12" />
      ) : findings.length === 0 ? (
        <p className="py-6 text-sm text-muted-foreground">
          Nothing found yet. Findings show up here when Klaus notices something
          in this space.
        </p>
      ) : (
        <ul className="divide-y border-y">
          {findings.map((f) => (
            <FindingRow key={f.id} space={space} finding={f} />
          ))}
        </ul>
      )}
    </section>
  );
}

function FindingRow({ space, finding }: { space: Space; finding: Finding }) {
  const setSeen = useSetFindingSeen(space.id);
  const device = space.devices.find((d) => d.id === finding.deviceId);

  return (
    <li className="group/finding flex items-start gap-3 px-1 py-3">
      <span
        className={
          finding.seen
            ? "mt-2 size-2 shrink-0 rounded-full"
            : "mt-2 size-2 shrink-0 rounded-full bg-brand"
        }
        aria-label={finding.seen ? undefined : "New"}
      />
      <div className="min-w-0 flex-1">
        <p className={finding.seen ? "text-muted-foreground" : undefined}>
          {finding.summary}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {device?.name ?? "Removed device"} · {timeAgo(finding.at)}
        </p>
      </div>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={finding.seen ? "Mark as new" : "Mark as seen"}
        title={finding.seen ? "Mark as new" : "Mark as seen"}
        className="opacity-0 group-hover/finding:opacity-100 focus-visible:opacity-100"
        disabled={setSeen.isPending}
        onClick={() =>
          setSeen.mutate({ findingId: finding.id, seen: !finding.seen })
        }
      >
        {finding.seen ? <X /> : <Check />}
      </Button>
    </li>
  );
}

function ChatsSection({ spaceId }: { spaceId: string }) {
  const { data: chats } = useSpaceConversations(spaceId);

  return (
    <section>
      <h2 className="mt-10 mb-2 text-sm font-medium text-muted-foreground">
        Chats
      </h2>
      {!chats ? (
        <Skeleton className="h-12" />
      ) : chats.length === 0 ? (
        <p className="py-6 text-sm text-muted-foreground">
          No chats yet. Ask something about this space to start one.
        </p>
      ) : (
        <ul className="divide-y border-y">
          {chats.map((c) => (
            <li key={c.id}>
              <Link
                to="/spaces/$spaceId/chat/$chatId"
                params={{ spaceId, chatId: c.id }}
                className="flex items-baseline gap-4 px-1 py-3 hover:bg-accent/40"
              >
                <span className="min-w-0 flex-1 truncate">{c.title}</span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {timeAgo(c.updatedAt)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function InstructionsCard({ space }: { space: Space }) {
  const update = useUpdateSpace(space.id);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(space.instructions);

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>Instructions</CardTitle>
        <CardAction>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Edit instructions"
            onClick={() => {
              setDraft(space.instructions);
              update.reset();
              setOpen(true);
            }}
          >
            <Pencil />
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <p className="whitespace-pre-wrap text-muted-foreground">
          {space.instructions ||
            "Tell Klaus how this space runs: rules, routines, what to watch for."}
        </p>
      </CardContent>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Instructions for {space.name}</DialogTitle>
            <DialogDescription>
              Klaus follows these in every chat and check in this space.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            aria-label="Instructions"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            autoFocus
          />
          {update.error && (
            <p className="text-sm text-destructive">{update.error.message}</p>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={update.isPending}
              onClick={() =>
                update.mutate(
                  { instructions: draft },
                  { onSuccess: () => setOpen(false) },
                )
              }
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function DevicesCard({ space }: { space: Space }) {
  const [open, setOpen] = useState(false);
  const status = useDeviceStatus(space.id);
  const removeDevice = useRemoveDevice(space.id);
  const online = space.devices.filter((d) => status(d.id) === "online").length;

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>Devices</CardTitle>
        <CardDescription>
          {space.devices.length === 0
            ? "MCP servers for cameras, sensors and other hardware"
            : `${online} of ${space.devices.length} online`}
        </CardDescription>
        <CardAction>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Add device"
            onClick={() => setOpen(true)}
          >
            <Plus />
          </Button>
        </CardAction>
      </CardHeader>
      {space.devices.length > 0 && (
        <CardContent>
          <ul className="-mx-1 space-y-0.5">
            {space.devices.map((d) => (
              <li
                key={d.id}
                className="group/device flex items-center gap-2 rounded-md px-1 py-1 hover:bg-accent/50"
              >
                <span
                  className={
                    status(d.id) === "online"
                      ? "size-2 shrink-0 rounded-full bg-green-500"
                      : "size-2 shrink-0 rounded-full bg-muted-foreground/40"
                  }
                  title={status(d.id)}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{d.name}</span>
                  <span
                    className="block truncate font-mono text-xs text-muted-foreground"
                    title={d.mcpUrl}
                  >
                    {d.mcpUrl}
                  </span>
                </span>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Remove ${d.name}`}
                  className="opacity-0 group-hover/device:opacity-100 focus-visible:opacity-100"
                  disabled={removeDevice.isPending}
                  onClick={() => removeDevice.mutate(d.id)}
                >
                  <X />
                </Button>
              </li>
            ))}
          </ul>
        </CardContent>
      )}
      {open && <AddDeviceDialog space={space} onClose={() => setOpen(false)} />}
    </Card>
  );
}

function AddDeviceDialog({
  space,
  onClose,
}: {
  space: Space;
  onClose: () => void;
}) {
  const addDevice = useAddDevice(space.id);
  const [errors, setErrors] = useState<
    Partial<Record<keyof NewDeviceInput, Array<string>>>
  >({});

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget));
    const parsed = newDeviceSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(z.flattenError(parsed.error).fieldErrors);
      return;
    }
    setErrors({});
    addDevice.mutate(parsed.data, { onSuccess: onClose });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a device</DialogTitle>
          <DialogDescription>
            Connect a device in {space.name} by its MCP server.
          </DialogDescription>
        </DialogHeader>
        <form
          id="add-device"
          onSubmit={submit}
          noValidate
          className="space-y-4"
        >
          <div className="space-y-2">
            <Label htmlFor="device-name">Name</Label>
            <Input
              id="device-name"
              name="name"
              placeholder="e.g. Bench cam"
              autoFocus
              aria-invalid={Boolean(errors.name)}
            />
            {errors.name && (
              <p className="text-sm text-destructive">{errors.name[0]}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="device-mcp-url">MCP URL</Label>
            <Input
              id="device-mcp-url"
              name="mcpUrl"
              type="url"
              placeholder="https://bench-cam.local/mcp"
              aria-invalid={Boolean(errors.mcpUrl)}
            />
            {errors.mcpUrl && (
              <p className="text-sm text-destructive">{errors.mcpUrl[0]}</p>
            )}
          </div>
        </form>
        {addDevice.error && (
          <p className="text-sm text-destructive">{addDevice.error.message}</p>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="add-device"
            disabled={addDevice.isPending}
          >
            Add device
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

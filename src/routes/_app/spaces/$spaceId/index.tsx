import { NotFound } from "@/components/not-found";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, MapPin, Pencil, Plus, X } from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import { z } from "zod";
import { Composer } from "@/components/composer";
import { LiveDevices } from "@/components/live-devices";
import { deviceTypeMeta, spaceKindMeta } from "@/components/space-icons";
import { Badge } from "@/components/ui/badge";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  addArea,
  addDevice,
  deviceTypes,
  newDeviceSchema,
  removeDevice,
  setInstructions,
  startConversation,
  timeAgo,
  useSpace,
} from "@/lib/spaces";
import { useLiveSpace } from "@/lib/live-devices";
import type { Device, DeviceType, NewDeviceInput, Space } from "@/lib/spaces";

export const Route = createFileRoute("/_app/spaces/$spaceId/")({
  component: SpacePage,
});

function SpacePage() {
  const { spaceId } = Route.useParams();
  const space = useSpace(spaceId);
  const navigate = useNavigate();
  if (!space) {
    return <NotFound />;
  }

  const { icon: KindIcon, label: kindLabel } = spaceKindMeta[space.kind];

  function ask(text: string) {
    const chat = startConversation(spaceId, text);
    void navigate({
      to: "/spaces/$spaceId/chat/$chatId",
      params: { spaceId, chatId: chat.id },
    });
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
        <h1 className="font-heading text-3xl tracking-tight">{space.name}</h1>
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <KindIcon className="size-4" />
            {kindLabel}
          </span>
          {space.location && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-4" />
              {space.location}
            </span>
          )}
        </p>
        {space.description && (
          <p className="mt-4 max-w-prose">{space.description}</p>
        )}

        <LiveDevices spaceId={space.id} />

        <div className="mt-8">
          <Composer placeholder={`Ask about ${space.name}…`} onSubmit={ask} />
        </div>

        <h2 className="mt-10 mb-2 text-sm font-medium text-muted-foreground">
          Chats
        </h2>
        {space.conversations.length === 0 ? (
          <p className="py-6 text-sm text-muted-foreground">
            No chats yet. Ask something about this space to start one.
          </p>
        ) : (
          <ul className="divide-y border-y">
            {space.conversations.map((c) => (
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
      </div>

      <aside className="space-y-4">
        <InstructionsCard space={space} />
        <DevicesCard space={space} />
        <AreasCard space={space} />
      </aside>
    </div>
  );
}

function InstructionsCard({ space }: { space: Space }) {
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
            "Tell Claude how this space runs: rules, routines, what to watch for."}
        </p>
      </CardContent>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Instructions for {space.name}</DialogTitle>
            <DialogDescription>
              Claude follows these in every chat in this space.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            autoFocus
          />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                setInstructions(space.id, draft.trim());
                setOpen(false);
              }}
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
  const live = useLiveSpace(space.id);
  // Devices the space's gateway reports are authoritative for status.
  const status = (d: Device) =>
    live.devices.some((l) => l.id === d.id)
      ? live.online
        ? "online"
        : "offline"
      : d.status;
  const online = space.devices.filter((d) => status(d) === "online").length;

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>Devices</CardTitle>
        <CardDescription>
          {space.devices.length === 0
            ? "Cameras, sensors, and other hardware"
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
            {space.devices.map((d) => {
              const Icon = deviceTypeMeta[d.type].icon;
              return (
                <li
                  key={d.id}
                  className="group/device flex items-center gap-2 rounded-md px-1 py-1 hover:bg-accent/50"
                >
                  <Icon className="size-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate">
                    {d.name}
                    {d.area && (
                      <span className="text-muted-foreground"> · {d.area}</span>
                    )}
                  </span>
                  <span
                    className={
                      status(d) === "online"
                        ? "size-2 shrink-0 rounded-full bg-green-500"
                        : "size-2 shrink-0 rounded-full bg-muted-foreground/40"
                    }
                    title={status(d)}
                  />
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`Remove ${d.name}`}
                    className="opacity-0 group-hover/device:opacity-100 focus-visible:opacity-100"
                    onClick={() => removeDevice(space.id, d.id)}
                  >
                    <X />
                  </Button>
                </li>
              );
            })}
          </ul>
        </CardContent>
      )}
      <AddDeviceDialog space={space} open={open} onOpenChange={setOpen} />
    </Card>
  );
}

const deviceItems = deviceTypes.map((t) => ({
  value: t,
  label: deviceTypeMeta[t].label,
}));

function AddDeviceDialog({
  space,
  open,
  onOpenChange,
}: {
  space: Space;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [type, setType] = useState<DeviceType>("camera");
  const [errors, setErrors] = useState<
    Partial<Record<keyof NewDeviceInput, Array<string>>>
  >({});

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget));
    const parsed = newDeviceSchema.safeParse({ ...form, type });
    if (!parsed.success) {
      setErrors(z.flattenError(parsed.error).fieldErrors);
      return;
    }
    addDevice(space.id, parsed.data);
    setErrors({});
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a device</DialogTitle>
          <DialogDescription>
            Connect hardware in {space.name}.
          </DialogDescription>
        </DialogHeader>
        <form
          id="add-device"
          onSubmit={submit}
          noValidate
          className="space-y-4"
        >
          <div className="space-y-2">
            <Label htmlFor="device-type">Type</Label>
            <Select
              items={deviceItems}
              value={type}
              onValueChange={(v) => v && setType(v)}
            >
              <SelectTrigger id="device-type" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {deviceItems.map((item) => {
                  const Icon = deviceTypeMeta[item.value].icon;
                  return (
                    <SelectItem key={item.value} value={item.value}>
                      <Icon />
                      {item.label}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="device-name">Name</Label>
            <Input
              id="device-name"
              name="name"
              placeholder="e.g. Bench cam"
              aria-invalid={Boolean(errors.name)}
            />
            {errors.name && (
              <p className="text-sm text-destructive">{errors.name[0]}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="device-area">Area</Label>
            <Input
              id="device-area"
              name="area"
              placeholder="e.g. Bench"
              list="device-areas"
            />
            <datalist id="device-areas">
              {space.areas.map((a) => (
                <option key={a} value={a} />
              ))}
            </datalist>
          </div>
        </form>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="add-device">
            Add device
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AreasCard({ space }: { space: Space }) {
  const [draft, setDraft] = useState("");

  function submit(event: FormEvent) {
    event.preventDefault();
    const area = draft.trim();
    if (!area) {
      return;
    }
    addArea(space.id, area);
    setDraft("");
  }

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>Areas</CardTitle>
        <CardDescription>Rooms and zones Claude can refer to</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {space.areas.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {space.areas.map((a) => (
              <Badge key={a} variant="secondary">
                {a}
              </Badge>
            ))}
          </div>
        )}
        <form onSubmit={submit}>
          <Input
            placeholder="Add an area…"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            aria-label="New area"
          />
        </form>
      </CardContent>
    </Card>
  );
}

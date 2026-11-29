import { ChevronDown, ExternalLink, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type {
  DeviceAction,
  DeviceState,
  LiveDevice,
} from "@/lib/device-protocol";
import { useDeviceAction, useFrame, useLiveSpace } from "@/lib/live-devices";
import type { LiveSpace } from "@/lib/live-devices";

// What a space's hardware is doing right now: camera feeds, robots you can
// direct, and sensor readings. Everything here goes through the device API.
export function LiveDevices({ spaceId }: { spaceId: string }) {
  const { online, devices, space } = useLiveSpace(spaceId);
  const cameras = devices.filter((d) => d.kind === "camera");
  const robots = devices.filter((d) => d.kind === "vacuum" || d.kind === "arm");
  const sensors = devices.filter((d) => d.kind === "sensor");

  return (
    <section className="mt-8">
      <div className="mb-3 flex items-center gap-2">
        <h2 className="text-sm font-medium text-muted-foreground">Live</h2>
        <span
          className={
            online
              ? "size-1.5 rounded-full bg-green-500"
              : "size-1.5 rounded-full bg-muted-foreground/40"
          }
        />
        {online && sensors.length > 0 && (
          <div className="ml-auto flex flex-wrap justify-end gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
            {sensors.map((s) => (
              <span key={s.id} title={s.name}>
                {sensorSummary(s.state)}
              </span>
            ))}
          </div>
        )}
      </div>

      {!online ? (
        <div className="rounded-xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
          No hardware connected to this space.
          <div className="mt-1">
            In development, the{" "}
            <a
              href="/sim/"
              target="spaces-sim"
              className="inline-flex items-center gap-1 text-foreground underline-offset-4 hover:underline"
            >
              hardware simulator
              <ExternalLink className="size-3" />
            </a>{" "}
            stands in for it.
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {cameras.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              {cameras.map((c) => (
                <Feed key={c.id} space={space} device={c} />
              ))}
            </div>
          )}
          {robots.map((r) => (
            <Robot key={r.id} space={space} device={r} />
          ))}
        </div>
      )}
    </section>
  );
}

function Feed({
  space,
  device,
  compact = false,
}: {
  space: LiveSpace;
  device: LiveDevice;
  compact?: boolean;
}) {
  const src = useFrame(space, device.id);
  return (
    <figure className="relative aspect-video overflow-hidden rounded-xl bg-muted">
      {src && (
        <img
          src={src}
          alt={`Live view from ${device.name}`}
          className="size-full object-cover"
        />
      )}
      {!compact && (
        <figcaption className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-linear-to-t from-black/50 to-transparent px-3 pt-6 pb-2 text-xs text-white">
          <span className="font-medium">{device.name}</span>
          <span className="text-white/70">{device.area}</span>
        </figcaption>
      )}
      <span className="absolute top-2 left-2 rounded bg-black/45 px-1.5 py-px text-[9px] font-semibold tracking-wider text-white">
        LIVE
      </span>
    </figure>
  );
}

function Robot({ space, device }: { space: LiveSpace; device: LiveDevice }) {
  const { pending, error, run } = useDeviceAction(space, device.id);
  return (
    <div className="grid gap-4 rounded-xl border p-3 sm:grid-cols-[14rem_1fr]">
      {device.video && <Feed space={space} device={device} compact />}
      <div className="flex min-w-0 flex-col">
        <div className="flex items-baseline gap-2">
          <span className="font-medium">{device.name}</span>
          <span className="truncate text-xs text-muted-foreground">
            {device.model}
          </span>
        </div>
        <p className="mt-1 text-sm text-muted-foreground tabular-nums">
          {robotSummary(device)}
        </p>
        <div className="mt-auto flex flex-wrap gap-2 pt-3">
          {device.actions.map((action) => (
            <ActionControl
              key={action.name}
              action={action}
              pending={pending}
              onRun={(args) => void run(action.name, args)}
            />
          ))}
        </div>
        {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
      </div>
    </div>
  );
}

// No parameters: a button. One enumerated parameter: a menu of its values.
function ActionControl({
  action,
  pending,
  onRun,
}: {
  action: DeviceAction;
  pending: string | null;
  onRun: (args: Record<string, string>) => void;
}) {
  const label = humanize(action.name);
  const busy = pending === action.name;
  const params = Object.entries(action.params);
  const icon = busy ? <LoaderCircle className="animate-spin" /> : null;
  const [param] = params;

  if (!param) {
    return (
      <Button
        variant="outline"
        size="sm"
        disabled={busy}
        title={action.description}
        onClick={() => onRun({})}
      >
        {icon}
        {label}
      </Button>
    );
  }
  const [name, spec] = param;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            title={action.description}
          />
        }
      >
        {icon}
        {label}
        <ChevronDown data-icon="inline-end" />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {(spec.enum ?? []).map((value) => (
          <DropdownMenuItem
            key={value}
            onClick={() => onRun({ [name]: value })}
          >
            {humanize(value)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function humanize(s: string) {
  const words = s.replaceAll(/[_-]/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function robotSummary(device: LiveDevice) {
  const s = device.state;
  const parts = [humanize(String(s.status ?? "unknown"))];
  if (device.kind === "vacuum") {
    if (s.room) {
      parts.push(String(s.room));
    }
    parts.push(`${s.battery_pct}% battery`, `bin ${s.bin_pct}% full`);
  } else if (device.kind === "arm") {
    parts.push(
      s.holding ? `holding ${humanize(String(s.holding))}` : "gripper empty",
    );
  }
  return parts.join(" · ");
}

function sensorSummary(s: DeviceState) {
  const parts: Array<string> = [];
  if (s.temperature_c !== undefined) {
    parts.push(`${s.temperature_c} °C`);
  }
  if (s.humidity_pct !== undefined) {
    parts.push(`${s.humidity_pct}% RH`);
  }
  if (s.pm25_ugm3 !== undefined) {
    parts.push(`PM2.5 ${s.pm25_ugm3}`);
  }
  return parts.join(" · ");
}

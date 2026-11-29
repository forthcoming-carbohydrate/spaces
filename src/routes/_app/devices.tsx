import { createFileRoute, Link } from "@tanstack/react-router";
import { Page } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { useDeviceStatus } from "@/lib/live-devices";
import { useSpaces } from "@/lib/spaces";
import type { Space } from "@/lib/spaces";

export const Route = createFileRoute("/_app/devices")({
  component: DevicesPage,
});

function DevicesPage() {
  const { data: spaces, error } = useSpaces();
  const withDevices = (spaces ?? []).filter((s) => s.devices.length > 0);

  return (
    <Page title="Devices">
      {error ? (
        <p className="py-16 text-center text-destructive">
          Couldn&apos;t load devices: {error.message}
        </p>
      ) : spaces && withDevices.length === 0 ? (
        <p className="py-16 text-center text-muted-foreground">
          No devices yet. Add MCP devices from a space.
        </p>
      ) : (
        <ul className="divide-y border-y">
          {withDevices.map((space) => (
            <SpaceDevices key={space.id} space={space} />
          ))}
        </ul>
      )}
    </Page>
  );
}

function SpaceDevices({ space }: { space: Space }) {
  const status = useDeviceStatus(space.id);

  return space.devices.map((device) => (
    <li key={device.id} className="flex items-center gap-3 px-1 py-3">
      <div className="min-w-0 flex-1">
        <div className="truncate">{device.name}</div>
        <div className="truncate font-mono text-xs text-muted-foreground">
          {device.mcpUrl}
        </div>
      </div>
      <Link
        to="/spaces/$spaceId"
        params={{ spaceId: space.id }}
        className="text-sm text-muted-foreground hover:text-foreground"
      >
        {space.name}
      </Link>
      <Badge variant={status(device.id) === "online" ? "secondary" : "outline"}>
        {status(device.id)}
      </Badge>
    </li>
  ));
}

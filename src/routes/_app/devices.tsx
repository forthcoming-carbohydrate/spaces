import { createFileRoute, Link } from "@tanstack/react-router";
import { Page } from "@/components/page";
import { deviceTypeMeta } from "@/components/space-icons";
import { Badge } from "@/components/ui/badge";
import { useSpaces } from "@/lib/spaces";

export const Route = createFileRoute("/_app/devices")({
  component: DevicesPage,
});

function DevicesPage() {
  const spaces = useSpaces();
  const rows = spaces.flatMap((space) =>
    space.devices.map((device) => ({ space, device })),
  );

  return (
    <Page title="Devices">
      {rows.length === 0 ? (
        <p className="py-16 text-center text-muted-foreground">
          No devices yet. Add cameras and sensors from a space.
        </p>
      ) : (
        <ul className="divide-y border-y">
          {rows.map(({ space, device }) => {
            const { icon: Icon, label } = deviceTypeMeta[device.type];
            return (
              <li key={device.id} className="flex items-center gap-3 px-1 py-3">
                <Icon className="size-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <div className="truncate">{device.name}</div>
                  <div className="truncate text-xs text-muted-foreground">
                    {label}
                    {device.area && ` · ${device.area}`}
                  </div>
                </div>
                <Link
                  to="/spaces/$spaceId"
                  params={{ spaceId: space.id }}
                  className="text-sm text-muted-foreground hover:text-foreground"
                >
                  {space.name}
                </Link>
                <Badge
                  variant={device.status === "online" ? "secondary" : "outline"}
                >
                  {device.status}
                </Badge>
              </li>
            );
          })}
        </ul>
      )}
    </Page>
  );
}

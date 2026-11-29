import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { Page } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useDevices, useDeviceStatus, useDeviceTypes } from "@/lib/devices";
import type { Device, DeviceType } from "@/lib/devices";
import { useSpaces } from "@/lib/spaces";
import type { Space } from "@/lib/spaces";

export const Route = createFileRoute("/_app/devices")({
  component: DevicesPage,
});

function DevicesPage() {
  const { data: devices, error } = useDevices();
  const { data: spaces = [] } = useSpaces();
  const { data: types = [] } = useDeviceTypes();

  return (
    <Page title="Devices" actions={<AddDeviceButton />}>
      {error ? (
        <p className="py-16 text-center text-destructive">
          Couldn&apos;t load devices: {error.message}
        </p>
      ) : devices && devices.length === 0 ? (
        <p className="py-16 text-center text-muted-foreground">
          No devices yet.
        </p>
      ) : (
        <table className="w-full text-sm">
          <thead className="border-b text-left text-xs text-muted-foreground">
            <tr>
              <th className="py-2 pr-3 font-normal">Name</th>
              <th className="hidden py-2 pr-3 font-normal md:table-cell">
                Hardware
              </th>
              <th className="hidden py-2 pr-3 font-normal lg:table-cell">
                Serial number
              </th>
              <th className="hidden py-2 pr-3 font-normal lg:table-cell">
                Firmware
              </th>
              <th className="py-2 pr-3 font-normal">Spaces</th>
              <th className="py-2 text-right font-normal">
                <span className="sr-only">Status</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {devices?.map((device) => (
              <DeviceRow
                key={device.id}
                device={device}
                type={types.find((t) => t.id === device.typeId)}
                spaces={spaces.filter((s) => s.deviceIds.includes(device.id))}
              />
            ))}
          </tbody>
        </table>
      )}
    </Page>
  );
}

// Adding devices is turned off for the demo, which runs on the seeded set.
function AddDeviceButton() {
  return (
    <Tooltip>
      <TooltipTrigger render={<span tabIndex={0} />}>
        <Button disabled>
          <Plus />
          Add device
        </Button>
      </TooltipTrigger>
      <TooltipContent>Disabled for demo</TooltipContent>
    </Tooltip>
  );
}

function DeviceRow({
  device,
  type,
  spaces,
}: {
  device: Device;
  type: DeviceType | undefined;
  spaces: Array<Space>;
}) {
  const { data: status } = useDeviceStatus(device.id);
  const info = status?.info;
  const hardware = info ?? type;

  return (
    <tr>
      <td className="py-1.5 pr-3">{device.name}</td>
      <td className="hidden py-1.5 pr-3 text-muted-foreground md:table-cell">
        {hardware && `${hardware.manufacturer} ${hardware.model}`}
      </td>
      <td className="hidden py-1.5 pr-3 font-mono text-xs text-muted-foreground lg:table-cell">
        {info?.serialNumber}
      </td>
      <td className="hidden py-1.5 pr-3 text-muted-foreground lg:table-cell">
        {info?.firmwareVersion}
      </td>
      <td className="py-1.5 pr-3">
        <div className="flex flex-wrap gap-1">
          {spaces.map((space) => (
            <Badge
              key={space.id}
              variant="secondary"
              render={
                <Link to="/spaces/$spaceId" params={{ spaceId: space.id }} />
              }
            >
              {space.name}
            </Badge>
          ))}
        </div>
      </td>
      <td className="py-1.5 text-right">
        <span
          className={
            status?.online
              ? "inline-block size-2 rounded-full bg-green-500"
              : "inline-block size-2 rounded-full bg-muted-foreground/40"
          }
          title={status?.online ? "Online" : "Offline"}
          role="img"
          aria-label={status?.online ? "Online" : "Offline"}
        />
      </td>
    </tr>
  );
}

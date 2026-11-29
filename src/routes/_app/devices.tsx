import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import { z } from "zod";
import { Page } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  newDeviceSchema,
  useCreateDevice,
  useDeleteDevice,
  useDevices,
  useDeviceStatus,
  useDeviceTypes,
} from "@/lib/devices";
import type { Device, DeviceType, NewDeviceInput } from "@/lib/devices";
import { useSpaces } from "@/lib/spaces";
import type { Space } from "@/lib/spaces";

export const Route = createFileRoute("/_app/devices")({
  component: DevicesPage,
});

function DevicesPage() {
  const [adding, setAdding] = useState(false);
  const { data: devices, error } = useDevices();
  const { data: spaces = [] } = useSpaces();
  const { data: types = [] } = useDeviceTypes();

  return (
    <Page
      title="Devices"
      actions={
        <Button onClick={() => setAdding(true)}>
          <Plus />
          Add device
        </Button>
      }
    >
      {error ? (
        <p className="py-16 text-center text-destructive">
          Couldn&apos;t load devices: {error.message}
        </p>
      ) : devices && devices.length === 0 ? (
        <p className="py-16 text-center text-muted-foreground">
          No devices yet. Add one from the device library.
        </p>
      ) : (
        <ul className="divide-y border-y">
          {devices?.map((device) => (
            <DeviceRow
              key={device.id}
              device={device}
              type={types.find((t) => t.id === device.typeId)}
              spaces={spaces.filter((s) => s.deviceIds.includes(device.id))}
            />
          ))}
        </ul>
      )}
      {adding && (
        <AddDeviceDialog types={types} onClose={() => setAdding(false)} />
      )}
    </Page>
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
  const deleteDevice = useDeleteDevice();
  const info = status?.info;
  const details = info
    ? [
        `${info.manufacturer} ${info.model}`,
        `SN ${info.serialNumber}`,
        `Firmware ${info.firmwareVersion}`,
      ]
    : type
      ? [`${type.manufacturer} ${type.model}`]
      : [];

  return (
    <li className="group/device flex items-center gap-3 px-1 py-3">
      <div className="min-w-0 flex-1">
        <div className="truncate">{device.name}</div>
        <div className="truncate text-xs text-muted-foreground">
          {details.join(" · ")}
        </div>
      </div>
      <div className="hidden shrink-0 gap-2 text-sm text-muted-foreground sm:flex">
        {spaces.length === 0
          ? "No space"
          : spaces.map((space) => (
              <Link
                key={space.id}
                to="/spaces/$spaceId"
                params={{ spaceId: space.id }}
                className="hover:text-foreground"
              >
                {space.name}
              </Link>
            ))}
      </div>
      <Badge variant={status?.online ? "secondary" : "outline"}>
        {status?.online ? "online" : "offline"}
      </Badge>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Delete ${device.name}`}
        className="opacity-0 group-hover/device:opacity-100 focus-visible:opacity-100"
        disabled={deleteDevice.isPending}
        onClick={() => deleteDevice.mutate(device.id)}
      >
        <Trash2 />
      </Button>
    </li>
  );
}

function AddDeviceDialog({
  types,
  onClose,
}: {
  types: Array<DeviceType>;
  onClose: () => void;
}) {
  const createDevice = useCreateDevice();
  const [typeId, setTypeId] = useState("");
  const [errors, setErrors] = useState<
    Partial<Record<keyof NewDeviceInput, Array<string>>>
  >({});

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = new FormData(event.currentTarget).get("name");
    const parsed = newDeviceSchema.safeParse({ name, typeId });
    if (!parsed.success) {
      setErrors(z.flattenError(parsed.error).fieldErrors);
      return;
    }
    setErrors({});
    createDevice.mutate(parsed.data, { onSuccess: onClose });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a device</DialogTitle>
          <DialogDescription>
            Choose hardware from the device library. You can add it to spaces
            afterwards.
          </DialogDescription>
        </DialogHeader>
        <form
          id="add-device"
          onSubmit={submit}
          noValidate
          className="space-y-4"
        >
          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-medium">Hardware</legend>
            <div className="grid gap-2">
              {types.map((type) => (
                <button
                  key={type.id}
                  type="button"
                  aria-pressed={typeId === type.id}
                  onClick={() => setTypeId(type.id)}
                  className="rounded-md border px-3 py-2 text-left transition-colors hover:bg-accent/50 aria-pressed:border-foreground aria-pressed:bg-accent/50"
                >
                  <div className="text-sm">
                    {type.manufacturer} {type.model}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {type.description}
                  </div>
                </button>
              ))}
            </div>
            {errors.typeId && (
              <p className="text-sm text-destructive">Choose the hardware</p>
            )}
          </fieldset>
          <div className="space-y-2">
            <Label htmlFor="device-name">Name</Label>
            <Input
              id="device-name"
              name="name"
              placeholder="e.g. Garage camera"
              aria-invalid={Boolean(errors.name)}
            />
            {errors.name && (
              <p className="text-sm text-destructive">{errors.name[0]}</p>
            )}
          </div>
        </form>
        {createDevice.error && (
          <p className="text-sm text-destructive">
            {createDevice.error.message}
          </p>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="add-device"
            disabled={createDevice.isPending}
          >
            Add device
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

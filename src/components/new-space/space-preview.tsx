import { cn } from "cn";
import {
  Cctv,
  Disc3,
  Eye,
  Grab,
  Power,
  Thermometer,
  Zap,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { DeviceKind } from "@/lib/device-protocol";
import type { Preview } from "@/lib/setup-preview";
import type { AvailableDevice } from "@/lib/setup-schema";

const kindIcon = {
  camera: Cctv,
  sensor: Thermometer,
  switch: Power,
  vacuum: Disc3,
  arm: Grab,
} as const satisfies Record<DeviceKind, LucideIcon>;

export function SpacePreview({
  preview,
  devices,
}: {
  preview: Preview;
  devices: Array<AvailableDevice>;
}) {
  const inSpace = devices.filter((d) => preview.deviceRefs.includes(d.ref));
  const actors = inSpace.filter((d) => d.actions.length > 0).length;

  return (
    <div className="w-full max-w-md">
      <p className="mb-3 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        Preview
      </p>
      <div className="overflow-hidden rounded-2xl border bg-card shadow-[0_1px_2px_rgb(0_0_0/0.04),0_12px_32px_-12px_rgb(0_0_0/0.12)]">
        <div className="px-6 pt-6 pb-5">
          <h2
            key={preview.name}
            className={cn(
              "animate-in font-heading text-3xl tracking-tight duration-300 fade-in",
              !preview.name && "text-muted-foreground/60",
            )}
          >
            {preview.name || "Untitled space"}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {inSpace.length === 0
              ? "No devices yet"
              : `${inSpace.length} ${inSpace.length === 1 ? "device" : "devices"}${actors ? `, ${actors} Klaus can operate` : ""}`}
          </p>
        </div>

        <Section title="Devices">
          {inSpace.length === 0 ? (
            <Empty>Devices join once you pick the place.</Empty>
          ) : (
            <ul className="space-y-3">
              {inSpace.map((device) => (
                <DeviceRow key={device.ref} device={device} />
              ))}
            </ul>
          )}
        </Section>

        <Section title="What Klaus does here">
          {preview.instructions.length === 0 ? (
            <Empty>Instructions appear as you answer.</Empty>
          ) : (
            <ul className="space-y-2.5">
              {preview.instructions.map((instruction, i) => {
                const Icon = instruction.mode === "act" ? Zap : Eye;
                return (
                  <li
                    key={`${i}-${instruction.text}`}
                    className={cn(
                      "flex animate-in gap-2.5 text-sm duration-300 fade-in slide-in-from-bottom-1",
                      instruction.pending && "opacity-50",
                    )}
                  >
                    <Icon
                      className={cn(
                        "mt-0.5 size-4 shrink-0",
                        instruction.mode === "act"
                          ? "text-brand"
                          : "text-muted-foreground",
                      )}
                    />
                    <span>{instruction.text}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </Section>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t px-6 py-5">
      <h3 className="mb-3 text-xs font-medium text-muted-foreground">{title}</h3>
      {children}
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-muted-foreground/70">{children}</p>;
}

function DeviceRow({ device }: { device: AvailableDevice }) {
  const Icon = kindIcon[device.kind];
  return (
    <li className="flex animate-in items-start gap-3 duration-300 fade-in slide-in-from-bottom-1">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted">
        <Icon className="size-4" strokeWidth={1.75} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="truncate text-sm">{device.name}</span>
          <span className="truncate text-xs text-muted-foreground">
            {device.area}
          </span>
        </div>
        <p className="truncate text-xs text-muted-foreground">
          {device.actions.length > 0
            ? `Can ${device.actions.map((a) => a.name).join(", ")}`
            : "Reports readings"}
        </p>
      </div>
    </li>
  );
}

export function DeviceIcon({ kind, className }: { kind: DeviceKind; className?: string }) {
  const Icon = kindIcon[kind];
  return <Icon className={className} strokeWidth={1.75} />;
}

import {
  Cctv,
  Disc3,
  ExternalLink,
  Grab,
  Power,
  RotateCcw,
  Sparkles,
  Thermometer,
  Wind,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { DeviceKind, DeviceState } from "@/lib/device-protocol";
import { Runtime } from "../engine/runtime";
import type { SimDevice } from "../engine/space";

let runtime: Runtime | null = null;
let version = 0;

function useRuntimeVersion() {
  return useSyncExternalStore(
    (cb) =>
      runtime?.subscribe(() => {
        version++;
        cb();
      }) ?? (() => {}),
    () => version,
  );
}

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (runtime || !canvas.current) {
      return;
    }
    const rt = new Runtime(canvas.current);
    runtime = rt;
    if (import.meta.env.DEV) {
      Object.assign(window, { sim: rt });
    }
    void rt.init(setProgress).then(() => {
      rt.start();
      setReady(true);
    });
  }, []);

  return (
    <div className="sim">
      <canvas ref={canvas} className="stage" />
      {ready && runtime ? (
        <Overlay rt={runtime} />
      ) : (
        <Loading progress={progress} />
      )}
    </div>
  );
}

function Loading({ progress }: { progress: number }) {
  return (
    <div className="loading">
      <div className="eyebrow">Hardware simulator</div>
      <div className="bar">
        <div style={{ width: `${Math.round(progress * 100)}%` }} />
      </div>
    </div>
  );
}

function Overlay({ rt }: { rt: Runtime }) {
  useRuntimeVersion();
  const space = rt.active;
  const gateway = rt.gateways.get(space.id);

  return (
    <>
      <header className="panel brand">
        <div className="eyebrow">Hardware simulator</div>
        <p className="note">
          Stands in for the physical spaces. Spaces talks to it only through the
          device API.
        </p>
        <div className="tabs" role="tablist">
          {rt.spaces.map((s) => (
            <button
              type="button"
              key={s.id}
              role="tab"
              aria-selected={s.id === space.id}
              className={s.id === space.id ? "tab active" : "tab"}
              onClick={() => rt.show(s.id)}
            >
              {s.name}
            </button>
          ))}
        </div>
        <div className="status">
          <span className={gateway?.online ? "dot on" : "dot"} />
          {gateway?.online ? "Gateway connected" : "Gateway offline, retrying"}
          <a className="open" href={`/spaces/${space.id}`} target="spaces-app">
            Open in Spaces <ExternalLink size={12} />
          </a>
        </div>
      </header>

      <aside className="panel devices">
        <div className="panel-title">
          <span>{space.name}</span>
          <span className="muted">{space.blurb}</span>
        </div>
        <ul>
          {space.devices.map((d) => (
            <DeviceRow
              key={d.descriptor.id}
              rt={rt}
              device={d}
              selected={rt.viewing === d.descriptor.id}
            />
          ))}
        </ul>
      </aside>

      <footer className="panel world">
        <span className="eyebrow">World</span>
        <div className="speed" role="group" aria-label="Simulation speed">
          {[1, 4].map((s) => (
            <button
              type="button"
              key={s}
              className={rt.timeScale === s ? "chip active" : "chip"}
              onClick={() => {
                rt.timeScale = s;
              }}
            >
              {s}×
            </button>
          ))}
        </div>
        {space.worldActions().map((action) => {
          const Icon = worldActionIcon.get(action.id);
          return (
            <button
              type="button"
              key={action.id}
              className="chip"
              onClick={action.run}
            >
              {Icon && <Icon size={13} />} {action.label}
            </button>
          );
        })}
        {rt.viewing && (
          <button type="button" className="chip" onClick={() => rt.view(null)}>
            Free view
          </button>
        )}
      </footer>
    </>
  );
}

const worldActionIcon = new Map<string, LucideIcon>([
  ["spill", Sparkles],
  ["reset-bench", RotateCcw],
]);

const kindIcon = {
  camera: Cctv,
  vacuum: Disc3,
  arm: Grab,
  sensor: Thermometer,
  switch: Power,
} as const satisfies Record<DeviceKind, LucideIcon>;

function DeviceRow({
  rt,
  device,
  selected,
}: {
  rt: Runtime;
  device: SimDevice;
  selected: boolean;
}) {
  const { descriptor } = device;
  const Icon = descriptor.id === "air" ? Wind : kindIcon[descriptor.kind];
  return (
    <li className={selected ? "device selected" : "device"}>
      <div className="device-head">
        <Icon size={15} strokeWidth={1.75} />
        <span className="name">{descriptor.name}</span>
        <span className="muted area">{descriptor.area}</span>
      </div>
      <Readout state={device.state()} kind={descriptor.kind} />
      {descriptor.video && (
        <button
          type="button"
          className="feed"
          onClick={() => rt.view(selected ? null : descriptor.id)}
          aria-label={`View through ${descriptor.name}`}
        >
          <Thumbnail rt={rt} deviceId={descriptor.id} />
          <span className="live">LIVE</span>
        </button>
      )}
    </li>
  );
}

function Readout({ state, kind }: { state: DeviceState; kind: string }) {
  const parts: Array<string> = [];
  if (kind === "vacuum") {
    parts.push(String(state.status));
    if (state.room) {
      parts.push(String(state.room));
    }
    parts.push(`${state.battery_pct}% battery`, `bin ${state.bin_pct}%`);
  } else if (kind === "arm") {
    parts.push(
      String(state.status),
      state.holding ? `holding ${state.holding}` : "gripper empty",
    );
  } else if (kind === "sensor") {
    if (state.pm25_ugm3 !== undefined) {
      parts.push(`PM2.5 ${state.pm25_ugm3} µg/m³`);
    }
    if (state.temperature_c !== undefined) {
      parts.push(`${state.temperature_c} °C`);
    }
    if (state.humidity_pct !== undefined) {
      parts.push(`${state.humidity_pct}% RH`);
    }
  } else {
    return null;
  }
  return <div className="readout">{parts.join(" · ")}</div>;
}

function Thumbnail({ rt, deviceId }: { rt: Runtime; deviceId: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(
    () =>
      rt.onFrame((id, frame) => {
        if (id === deviceId) {
          ref.current?.getContext("2d")?.drawImage(frame, 0, 0, 320, 180);
        }
      }),
    [rt, deviceId],
  );
  return <canvas ref={ref} width={320} height={180} />;
}

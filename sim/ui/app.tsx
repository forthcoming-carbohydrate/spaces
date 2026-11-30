import {
  Cctv,
  Disc3,
  Grab,
  Info,
  Power,
  RotateCcw,
  Sparkles,
  Thermometer,
  TriangleAlert,
  Wind,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { DeviceKind, DeviceState } from "@/lib/device-protocol";
import {
  missingSimulationFeatures,
  SIMULATION_LOCK,
  toSimulatorSchema,
} from "@/lib/simulation-support";
import type { FromSimulator } from "@/lib/simulation-support";
import { Runtime } from "../engine/runtime";
import type { SimMode } from "../engine/runtime";
import type { SimDevice, SimSpace } from "../engine/space";

let runtime: Runtime | null = null;
let lockRequested = false;
let version = 0;

// The app runs this page in an iframe so the devices are always online, and
// tells it how much of it is on screen.
const embedded = window.parent !== window;

function tellApp(message: FromSimulator) {
  window.parent.postMessage(message, location.origin);
}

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

function useMode() {
  const [mode, setMode] = useState<SimMode>(embedded ? "hidden" : "full");
  useEffect(() => {
    if (!embedded) {
      return;
    }
    const onMessage = (event: MessageEvent<unknown>) => {
      const message = toSimulatorSchema.safeParse(event.data);
      if (
        event.origin === location.origin &&
        event.source === window.parent &&
        message.success
      ) {
        setMode(message.data.mode);
      }
    };
    window.addEventListener("message", onMessage);
    // The app may have announced the mode before this listener existed.
    tellApp({ type: "klaus-sim:ready" });
    return () => window.removeEventListener("message", onMessage);
  }, []);
  return mode;
}

const missing = missingSimulationFeatures();

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const mode = useMode();
  const modeRef = useRef(mode);
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [waiting, setWaiting] = useState(true);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    modeRef.current = mode;
    runtime?.setMode(mode);
  }, [mode]);

  useEffect(() => {
    if (lockRequested || missing.length > 0) {
      return;
    }
    lockRequested = true;
    // One simulation per browser: two would each claim the same devices. The
    // lock is held until the tab closes, and the next waiting tab takes over.
    // The runtime is only built once the lock is held, since each one holds a
    // WebGL context and browsers cap how many are alive.
    void navigator.locks.request(SIMULATION_LOCK, async () => {
      if (!canvas.current) {
        return;
      }
      const rt = new Runtime(canvas.current);
      runtime = rt;
      rt.mode = modeRef.current;
      if (import.meta.env.DEV) {
        Object.assign(window, { sim: rt });
      }
      setWaiting(false);
      try {
        await rt.init(setProgress);
        rt.start();
        setReady(true);
      } catch (error) {
        setFailure(error instanceof Error ? error.message : String(error));
      }
      // Held even after a failure, so other tabs don't each try and fail.
      await new Promise(() => {});
    });
  }, []);

  let body: ReactNode;
  if (missing.length > 0) {
    body = (
      <Notice title="This browser can't run the simulation">
        <ul>
          {missing.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      </Notice>
    );
  } else if (failure) {
    body = (
      <Notice title="The simulation couldn't start">
        <p>{failure}</p>
      </Notice>
    );
  } else if (ready && runtime) {
    body = <DeviceList rt={runtime} />;
  } else if (waiting) {
    body = (
      <Notice title="Running in another tab">
        <p>
          The simulation runs in one tab at a time. It moves here when that tab
          closes.
        </p>
      </Notice>
    );
  } else {
    body = <Loading progress={progress} />;
  }

  return (
    <div className="sim" data-mode={mode}>
      <canvas ref={canvas} className="stage" />
      {ready && runtime && (mode === "full" || mode === "world") && (
        <WorldBar rt={runtime} />
      )}
      <aside className="devices">
        <Banner
          rt={ready ? runtime : null}
          waiting={waiting}
          collapsible={mode === "panel"}
        />
        {body}
        {ready && runtime && <Scenarios rt={runtime} />}
      </aside>
    </div>
  );
}

function Banner({
  rt,
  waiting,
  collapsible,
}: {
  rt: Runtime | null;
  waiting: boolean;
  collapsible: boolean;
}) {
  useRuntimeVersion();
  const gateways = rt ? [...rt.gateways.values()] : [];
  const online = gateways.length > 0 && gateways.every((g) => g.online);
  const status = online
    ? "Devices connected to Klaus"
    : gateways.some((g) => g.servedByAnotherBrowser)
      ? "Another browser is running the simulation"
      : waiting
        ? "Running in another tab"
        : "Connecting to Klaus";

  return (
    <header className="banner">
      <div className="banner-head">
        <span className="banner-label">Simulator</span>
        <span className="banner-note">Not part of product</span>
        <span className="info" tabIndex={0} aria-describedby="sim-info">
          <Info size={14} />
          <span role="tooltip" id="sim-info" className="tip">
            Stands in for the cameras, sensors and robots a customer would
            connect. It runs here in your browser to keep the prototype simple
            and avoid server cost. Klaus reaches it only through the device
            API, as it would real hardware.
          </span>
        </span>
        {collapsible && (
          <button
            type="button"
            className="collapse"
            aria-label="Hide the simulator"
            title="Hide. The simulation keeps running."
            onClick={() => tellApp({ type: "klaus-sim:collapse" })}
          >
            <X size={15} />
          </button>
        )}
      </div>
      <div className="status">
        <span className={online ? "dot on" : "dot"} />
        {status}
      </div>
    </header>
  );
}

// Below the scrolling device list, so they stay in reach.
function Scenarios({ rt }: { rt: Runtime }) {
  const { apartment, woodshop } = rt;
  const showing = (space: SimSpace, change: () => void) => () => {
    if (rt.mode === "full") {
      rt.show(space.id);
    }
    change();
  };
  return (
    <footer className="scenarios">
      {apartment && (
        <button
          type="button"
          className="scenario"
          onClick={showing(apartment, () => {
            apartment.makeMess("Kitchen");
            tellApp({ type: "klaus-sim:scenario", scenario: "mess" });
          })}
        >
          <Sparkles size={16} /> Make a mess in the kitchen
        </button>
      )}
      {woodshop && (
        <button
          type="button"
          className="scenario"
          onClick={showing(woodshop, () => {
            woodshop.tipOverSaw();
            tellApp({ type: "klaus-sim:scenario", scenario: "tip-over" });
          })}
        >
          <TriangleAlert size={16} /> Tip over machine
        </button>
      )}
      <button
        type="button"
        className="scenario secondary"
        onClick={() => {
          apartment?.cleanFloor();
          woodshop?.reset();
          tellApp({ type: "klaus-sim:scenario", scenario: "reset" });
        }}
      >
        <RotateCcw size={16} /> Reset both
      </button>
    </footer>
  );
}

function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="loading notice">
      <strong>{title}</strong>
      {children}
    </div>
  );
}

function Loading({ progress }: { progress: number }) {
  return (
    <div className="loading">
      <div className="bar">
        <div style={{ width: `${Math.round(progress * 100)}%` }} />
      </div>
    </div>
  );
}

function DeviceList({ rt }: { rt: Runtime }) {
  useRuntimeVersion();
  return (
    <div className="groups">
      {rt.groups.map((group) => (
        <section key={group.id} className="group">
          <div className="group-title">
            <span>{group.name}</span>
            <span className="muted">{group.blurb}</span>
          </div>
          <ul>
            {group.devices.map((d) => (
              <DeviceRow
                key={d.descriptor.id}
                rt={rt}
                device={d}
                selected={rt.mode === "full" && rt.viewing === d.descriptor.id}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function WorldBar({ rt }: { rt: Runtime }) {
  useRuntimeVersion();
  const space = rt.active;
  return (
    <footer className="panel world">
      <div className="tabs" role="tablist" aria-label="Space">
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
  // Hub devices, like the outbuildings', have no 3D space to show.
  const space = rt.spaces.find((s) => s.devices.includes(device));
  const show = () => {
    if (rt.mode === "full" && selected) {
      rt.view(null);
      return;
    }
    if (descriptor.video) {
      rt.view(descriptor.id);
    } else if (space) {
      rt.show(space.id);
    }
    if (rt.mode !== "full") {
      tellApp({ type: "klaus-sim:open" });
    }
  };
  const head = (
    <>
      <Icon size={15} strokeWidth={1.75} />
      <span className="name">{descriptor.name}</span>
      <span className="muted area">{descriptor.area}</span>
    </>
  );
  return (
    <li className={selected ? "device selected" : "device"}>
      {space ? (
        <button
          type="button"
          className="device-head"
          onClick={show}
          aria-label={`Show ${descriptor.name} in the simulation`}
        >
          {head}
        </button>
      ) : (
        <div className="device-head">{head}</div>
      )}
      <Readout state={device.state()} kind={descriptor.kind} />
      {descriptor.video && (
        <button
          type="button"
          className="feed"
          onClick={show}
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
  } else if (kind !== "camera") {
    for (const [key, value] of Object.entries(state)) {
      parts.push(`${key.replaceAll("_", " ")} ${String(value)}`);
    }
  }
  return parts.length > 0 ? (
    <div className="readout">{parts.join(" · ")}</div>
  ) : null;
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
  useEffect(() => {
    if (!ref.current) {
      return;
    }
    const observer = new IntersectionObserver(([entry]) =>
      rt.showThumbnail(deviceId, entry?.isIntersecting ?? false),
    );
    observer.observe(ref.current);
    return () => {
      observer.disconnect();
      rt.showThumbnail(deviceId, false);
    };
  }, [rt, deviceId]);
  return <canvas ref={ref} width={320} height={180} />;
}

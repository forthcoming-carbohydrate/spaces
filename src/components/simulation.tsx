import { useNavigate } from "@tanstack/react-router";
import { cn } from "cn";
import { ChevronUp, PanelRightOpen } from "lucide-react";
import { toast } from "sonner";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { CSSProperties } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  fromSimulatorSchema,
  missingSimulationFeatures,
  PANEL_WIDTH,
} from "@/lib/simulation-support";
import type { FromSimulator, ToSimulator } from "@/lib/simulation-support";

let missing: Array<string> | undefined;
export function useMissingSimulationFeatures() {
  missing ??= missingSimulationFeatures();
  return missing;
}

let page: HTMLElement | null = null;
const pageListeners = new Set<() => void>();
function setPage(element: HTMLElement | null) {
  page = element;
  for (const listener of pageListeners) {
    listener();
  }
}
function useSimulationPage() {
  return useSyncExternalStore(
    (cb) => {
      pageListeners.add(cb);
      return () => pageListeners.delete(cb);
    },
    () => page,
  );
}

const OPEN_KEY = "klaus-simulator-panel";
const RAIL_WIDTH = 40;

function usePanelOpen() {
  const [open, setOpen] = useState(() => {
    try {
      const saved = localStorage.getItem(OPEN_KEY);
      if (saved !== null) {
        return saved === "open";
      }
    } catch {
      // Fall through to the default for the screen size.
    }
    return window.innerWidth >= 1024;
  });
  const set = useCallback((next: boolean) => {
    setOpen(next);
    try {
      localStorage.setItem(OPEN_KEY, next ? "open" : "closed");
    } catch {
      // The choice just isn't remembered.
    }
  }, []);
  return [open, set] as const;
}

// Fixed-position elements don't follow layout, so the iframe is placed over
// the panel (and the simulation page) by measuring them.
function useRect(element: HTMLElement | null) {
  const [rect, setRect] = useState<DOMRect | null>(null);
  useEffect(() => {
    if (!element) {
      return;
    }
    const measure = () => setRect(element.getBoundingClientRect());
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    document.addEventListener("transitionend", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
      document.removeEventListener("transitionend", measure);
    };
  }, [element]);
  return element ? rect : null;
}

// The iframe must keep a real size while hidden: camera stills are rendered
// into its canvas, and an iframe with no layout box stops rendering.
const HIDDEN: CSSProperties = {
  position: "fixed",
  left: -10_000,
  top: 0,
  width: 640,
  height: 360,
  visibility: "hidden",
  pointerEvents: "none",
};

type Scenario = Extract<FromSimulator, { scenario: unknown }>["scenario"];

const DETECTION_DELAY = "It may take up to 30 seconds for the physical model to notice.";

function toastScenario(scenario: Scenario) {
  if (scenario === "mess") {
    toast("Added debris to the kitchen floor", { description: DETECTION_DELAY });
  } else if (scenario === "tip-over") {
    toast("Tipped over the table saw in the woodshop", {
      description: DETECTION_DELAY,
    });
  } else {
    toast("Reset the apartment and woodshop");
  }
}

// Runs the device simulator for as long as the app is open, docked on the
// right. It's mounted once and only restyled, since moving an iframe in the
// DOM reloads it. On the simulation page it also covers the page, to show the
// 3D world beside the same panel.
export function SimulationHost() {
  const unsupported = useMissingSimulationFeatures().length > 0;
  const frame = useRef<HTMLIFrameElement>(null);
  const navigate = useNavigate();
  const [aside, setAside] = useState<HTMLElement | null>(null);
  const mobile = useIsMobile();
  const [desktopOpen, setDesktopOpen] = usePanelOpen();
  // On phones the simulator opens as a full-screen sheet, so it always starts
  // closed rather than remembering the desktop panel.
  const [mobileOpen, setMobileOpen] = useState(false);
  const open = mobile ? mobileOpen : desktopOpen;
  const setOpen = mobile ? setMobileOpen : setDesktopOpen;
  const simulationPage = useSimulationPage();
  const showPanel = !mobile && (open || simulationPage !== null);
  const panelRect = useRect(showPanel ? aside : null);
  const pageRect = useRect(simulationPage);

  let mode: ToSimulator["mode"] = "hidden";
  let style = HIDDEN;
  if (mobile && open) {
    mode = "panel";
    style = { position: "fixed", inset: 0, width: "100%", height: "100svh" };
  } else if (pageRect && (mobile || panelRect)) {
    mode = mobile ? "world" : "full";
    style = {
      position: "fixed",
      left: pageRect.left,
      top: pageRect.top,
      width: (panelRect?.right ?? pageRect.right) - pageRect.left,
      height: pageRect.height,
    };
  } else if (panelRect) {
    mode = "panel";
    style = {
      position: "fixed",
      left: panelRect.left,
      top: panelRect.top,
      width: panelRect.width,
      height: panelRect.height,
    };
  }

  useEffect(() => {
    const announce = () => {
      const message: ToSimulator = { type: "klaus-sim:mode", mode };
      frame.current?.contentWindow?.postMessage(message, location.origin);
    };
    announce();
    const onMessage = (event: MessageEvent<unknown>) => {
      const message = fromSimulatorSchema.safeParse(event.data);
      if (
        event.origin !== location.origin ||
        event.source !== frame.current?.contentWindow ||
        !message.success
      ) {
        return;
      }
      if (message.data.type === "klaus-sim:ready") {
        announce();
      } else if (message.data.type === "klaus-sim:scenario") {
        toastScenario(message.data.scenario);
      } else if (message.data.type === "klaus-sim:open") {
        // On phones the sheet covers the simulation page, so it closes.
        if (mobile) {
          setOpen(false);
        }
        void navigate({ to: "/simulation" });
      } else {
        setOpen(false);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [mode, mobile, navigate, setOpen]);

  if (unsupported) {
    return <UnsupportedNotice />;
  }

  const iframe = (
    <iframe
      ref={frame}
      src="/sim/"
      title="Device simulator"
      aria-hidden={mode === "hidden"}
      tabIndex={mode === "hidden" ? -1 : 0}
      className={cn(
        "border-0",
        mobile && open ? "z-40" : "z-10",
        !mobile && mode === "panel" && "border-l border-black",
      )}
      style={style}
    />
  );

  if (mobile) {
    return (
      <>
        {!open && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="fixed inset-x-0 bottom-0 z-20 flex h-11 items-center gap-2 border-t-4 border-[#d97a45] bg-[#2b2724] px-4 text-sm text-white"
          >
            <span className="text-xs font-semibold tracking-wider text-[#e8915f] uppercase">
              Simulator
            </span>
            <span className="font-medium">Not part of product</span>
            <ChevronUp className="ml-auto size-4" />
          </button>
        )}
        {iframe}
      </>
    );
  }

  return (
    <>
      <aside
        ref={setAside}
        aria-label="Device simulator"
        className="sticky top-0 h-svh shrink-0 border-l border-black bg-[#f4f1ec]"
        style={{ width: showPanel ? PANEL_WIDTH : RAIL_WIDTH }}
      >
        {!showPanel && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex h-full w-full flex-col items-center gap-3 py-4 text-xs font-medium tracking-wide text-muted-foreground uppercase hover:bg-black/5 hover:text-foreground"
          >
            <PanelRightOpen className="size-4" />
            <span className="[writing-mode:vertical-rl]">Simulator</span>
          </button>
        )}
      </aside>
      {iframe}
    </>
  );
}

export function SimulationView({ className }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setPage(ref.current);
    return () => setPage(null);
  }, []);
  return <div ref={ref} className={className} />;
}

const DISMISSED = "klaus-simulation-warning-dismissed";

function UnsupportedNotice() {
  const features = useMissingSimulationFeatures();
  const [open, setOpen] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISSED) === null;
    } catch {
      return true;
    }
  });
  const dismiss = (next: boolean) => {
    setOpen(next);
    if (!next) {
      try {
        sessionStorage.setItem(DISMISSED, "1");
      } catch {
        // Without storage the notice just shows again on the next load.
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={dismiss}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Devices won&apos;t be simulated</DialogTitle>
          <DialogDescription>
            This browser can&apos;t run the device simulation, so the simulated
            cameras, sensors and robots will stay offline. It needs:
          </DialogDescription>
        </DialogHeader>
        <SimulationRequirements features={features} />
        <DialogFooter showCloseButton />
      </DialogContent>
    </Dialog>
  );
}

export function SimulationRequirements({
  features,
}: {
  features: Array<string>;
}) {
  return (
    <ul className="list-disc space-y-1 pl-5">
      {features.map((f) => (
        <li key={f}>{f}</li>
      ))}
    </ul>
  );
}

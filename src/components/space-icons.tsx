import {
  Bot,
  Briefcase,
  Camera,
  Hammer,
  Home,
  Lock,
  Mic,
  Monitor,
  Palette,
  Radio,
  Sprout,
  Store,
  Volume2,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { DeviceType, SpaceKind } from "@/lib/spaces";

export const spaceKindMeta: Record<
  SpaceKind,
  { label: string; icon: LucideIcon }
> = {
  home: { label: "Home", icon: Home },
  workshop: { label: "Workshop", icon: Hammer },
  studio: { label: "Studio", icon: Palette },
  shop: { label: "Shop", icon: Store },
  office: { label: "Office", icon: Briefcase },
  garden: { label: "Garden", icon: Sprout },
};

export const deviceTypeMeta: Record<
  DeviceType,
  { label: string; icon: LucideIcon }
> = {
  camera: { label: "Camera", icon: Camera },
  sensor: { label: "Sensor", icon: Radio },
  microphone: { label: "Microphone", icon: Mic },
  speaker: { label: "Speaker", icon: Volume2 },
  lock: { label: "Lock", icon: Lock },
  display: { label: "Display", icon: Monitor },
  robot: { label: "Robot", icon: Bot },
};

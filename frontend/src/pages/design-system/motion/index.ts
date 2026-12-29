import type { MotionGroup } from "./types";
import { ANN } from "./ann";
import { CHARTS } from "./charts";
import { CONTROLS } from "./controls";
import { FLOWS } from "./flows";
import { NAVIGATION } from "./navigation";
import { NOTIFICATIONS } from "./notifications";
import { RULES } from "./rules";
import { STATES } from "./states";
import { SURFACES } from "./surfaces";
import { TABLES } from "./tables";

/** Every animation and micro-interaction in the app, rules first, then from the smallest control to full pages. */
export const MOTION: MotionGroup[] = [
  ...RULES,
  ...CONTROLS,
  ...SURFACES,
  ...TABLES,
  ...CHARTS,
  ...NAVIGATION,
  ...FLOWS,
  ...NOTIFICATIONS,
  ...ANN,
  ...STATES,
];

import { BEHAVIOR } from "./behavior";
import { LAYOUT } from "./layout";
import { LOOK } from "./look";
import { PARTS } from "./parts";
import type { RuleGroup } from "./types";

/** Every UI rule the app follows, from how things look to how they behave. Numbered by their place in this list. */
export const RULES: RuleGroup[] = [...LOOK, ...LAYOUT, ...PARTS, ...BEHAVIOR];

import { useRef, useState } from "react";

/** Where a menu opened from a page bar group sits: it starts at its own segment (the first segment starts at the
 *  group's outer edge) and runs to the end of the group. So the date menu spans the whole group, Metric's spans
 *  Metric → Group by, and the last segment's spans just that segment. Outside a group there's no fit. */
export interface GroupFit {
  width: number;
  /** Popover `alignOffset` (with align="start") to move the menu from the trigger's left edge to the fitted left. */
  offset: number;
}

export function measureGroupFit(trigger: HTMLElement | null): GroupFit | null {
  const group = trigger?.closest("[data-bar-seg]") as HTMLElement | null;
  if (!trigger || !group || group.children.length < 2) return null;
  const g = group.getBoundingClientRect();
  const t = trigger.getBoundingClientRect();
  const left = trigger === group.firstElementChild ? g.left : t.left;
  return { width: g.right - left, offset: left - t.left };
}

/** A trigger ref plus the fit, measured each time the menu opens. */
export function useGroupFit<T extends HTMLElement = HTMLButtonElement>() {
  const ref = useRef<T>(null);
  const [fit, setFit] = useState<GroupFit | null>(null);
  const measure = () => setFit(measureGroupFit(ref.current));
  return { ref, fit, measure };
}

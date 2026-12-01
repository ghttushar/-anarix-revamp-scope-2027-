/*
  The app's motion tokens (UI/UX guidelines §16–17, §24). One curve for every related UI transition, a 160ms press,
  a short decreasing stagger for first-mount lists, and toast durations that leave time to read.
  CSS twins: --motion-ease / --motion-press in index.css, `ease-ui` / `duration-press` in Tailwind.
  The few signature springs the user asked for (elastic switch, segmented pill, bell toast, hold-to-delete, upload
  morph) keep their own physics on purpose.
*/

/** cubic-bezier(0.65, 0, 0.35, 1) — the one easing curve. */
export const EASE = [0.65, 0, 0.35, 1] as const;
/** Press feedback, seconds (160ms). */
export const PRESS = 0.16;
/** Default UI transition (menus, panels, list moves), seconds. An implementation choice, not a reference value. */
export const UI = 0.24;

export const ui = (duration = UI, delay = 0) => ({ duration, delay, ease: EASE });

/** Entrance start times for the first six items (60, 50, 40, 30, 20ms apart); everything after starts together. */
export const STAGGER_MS = [0, 60, 110, 150, 180, 200] as const;
export const stagger = (index: number) => STAGGER_MS[Math.min(Math.max(index, 0), STAGGER_MS.length - 1)];

/**
 * How long a toast stays: reading time plus a beat. Calibrated to the reference examples — one word ≈ 2s,
 * eight words ≈ 4s — i.e. ~1.7s beat + ~0.29s per word. Actionable toasts (Undo) get a floor of 6s.
 */
export function toastMs(text: string, actionable = false) {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const ms = Math.round(1700 + words * 290);
  return Math.max(actionable ? 6000 : 2000, Math.min(ms, 10000));
}

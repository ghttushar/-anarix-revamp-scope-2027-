/** One animation or micro-interaction in the app, as the code runs it. */
export interface MotionSpec {
  /** What the person sees: "Menu opens". */
  name: string;
  /** What starts it: "Click a dropdown chip". */
  trigger: string;
  /** Where it's used: "Every popover and menu". */
  where: string;
  /** What changes, and by how much. One entry per property, with units: { property: "Move up", from: "4px", to: "0" }. */
  moves: { property: string; from: string; to: string }[];
  /** "160 ms", or "Spring · stiffness 460, damping 36, mass 1" (add how long it takes to settle: "≈ 320 ms"). */
  duration: string;
  /** The curve as the code writes it, in CSS form: "cubic-bezier(0.65, 0, 0.35, 1)". Omit for springs. */
  easing?: string;
  /** Wait before it starts, or the gap between items: "60, 50, 40, 30, 20 ms apart, first six items". */
  delay?: string;
  /** What happens instead when the person asks for less motion. Omit when the code has no special case. */
  reduced?: string;
  /** "src/index.css:1176" */
  source: string;
  /** A small playable copy. Omit it only when a simple shape can't show the idea. */
  demo?: MotionDemo;
}

export interface MotionDemo {
  /**
   * The shape that moves:
   *  panel (120×72 card), chip (72×28), row (full-width 12px line, use with `count`), dot (12px), bar (120×6),
   *  square (28×28), knob (a 14px knob in a 32×18 track), check (a tick drawn with stroke-dashoffset 1 → 0), text ("1,284").
   */
  shape: "panel" | "chip" | "row" | "dot" | "bar" | "square" | "knob" | "check" | "text";
  /** How many copies (staggered lists). */
  count?: number;
  /** Gap between copies' starts, ms: one number, or one start time per copy. */
  stagger?: number | number[];
  /** Web Animations keyframes, with the real distances. */
  keyframes: Keyframe[];
  /** ms. For a spring, use `spring` instead of duration and easing. */
  duration?: number;
  easing?: string;
  spring?: { stiffness: number; damping: number; mass?: number };
  /** Transform origin, when it isn't the center. */
  origin?: string;
  /** Loops while on screen (spinners, pulses). Everything else plays once and replays on click. */
  loop?: boolean;
}

export interface MotionGroup {
  title: string;
  note?: string;
  items: MotionSpec[];
}

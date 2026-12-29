import type { MotionGroup } from "./types";

const EASE = "cubic-bezier(0.65, 0, 0.35, 1)";

/** The shared times and curve. Everything else is built from these. */
export const RULES: MotionGroup[] = [
  {
    title: "Motion rules",
    note:
      "One curve does nearly everything: cubic-bezier(0.65, 0, 0.35, 1), slow at both ends. The same kind of movement always takes the same time: 160 ms for a press, a hover or anything that opens over the page, 120 ms for it to close, 200 ms for an arrow, 240 ms for a list that opens in place, 320 ms for an editor or a card. A few playful pieces use springs on purpose: the switch, the selected pill, the bell, toasts and uploads. There's no single switch for people who ask for less motion. Each piece decides, and an entry that doesn't mention it keeps moving.",
    items: [
      {
        name: "The standard curve",
        trigger: "Any change of state",
        where: "Buttons, menus, tabs, rows and panels",
        moves: [{ property: "Speed", from: "Starts slowly", to: "Stops slowly" }],
        duration: "240 ms",
        easing: EASE,
        source: "src/lib/motion.ts:11",
        demo: { shape: "dot", keyframes: [{ transform: "translateX(-46px)" }, { transform: "translateX(46px)" }], duration: 240, easing: EASE },
      },
      {
        name: "Press and hover feedback",
        trigger: "Hover, press or focus",
        where: "Buttons, chips, tabs, links, cards, table head tools. Also anything that sets no time of its own",
        moves: [
          { property: "Color, border and shadow", from: "Resting", to: "Hovered" },
          { property: "Scale while pressed", from: "1", to: "0.97" },
        ],
        duration: "160 ms",
        easing: EASE,
        source: "src/lib/motion.ts:13",
        demo: { shape: "chip", keyframes: [{ opacity: 0.55 }, { opacity: 1 }], duration: 160, easing: EASE },
      },
      {
        name: "Bigger changes",
        trigger: "A section arrives, opens or fills",
        where: "Page sections, table rows, settings that unfold, step progress",
        moves: [{ property: "Position, height or width", from: "Start", to: "End" }],
        duration: "320 ms",
        easing: EASE,
        source: "src/index.css:357",
        demo: { shape: "panel", keyframes: [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "translateY(0)" }], duration: 320, easing: EASE },
      },
      {
        name: "List rhythm",
        trigger: "A list appears for the first time",
        where: "Table rows and region figures",
        moves: [{ property: "Start time", from: "First item at 0 ms", to: "Sixth item and later at 200 ms" }],
        duration: "320 ms each",
        easing: EASE,
        delay: "Items start at 0, 60, 110, 150, 180 and 200 ms. The gap shrinks each time",
        source: "src/lib/motion.ts:31",
        demo: {
          shape: "row",
          count: 6,
          stagger: [0, 60, 110, 150, 180, 200],
          keyframes: [{ opacity: 0, transform: "translateY(3px)" }, { opacity: 1, transform: "translateY(0)" }],
          duration: 320,
          easing: EASE,
        },
      },
      {
        name: "Spinner",
        trigger: "Something is loading",
        where: "Buttons, uploads, recalculating costs, toasts",
        moves: [{ property: "Turn", from: "0°", to: "360°" }],
        duration: "1,000 ms, loops",
        easing: "linear",
        source: "src/components/ui/button.tsx:66",
        demo: { shape: "square", keyframes: [{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], duration: 1000, easing: "linear", loop: true },
      },
      {
        name: "Waiting pulse",
        trigger: "Content is loading or Ann is busy",
        where: "Placeholder blocks, log rows, Ann's ready dot and the “I'm on it” tag",
        moves: [{ property: "Opacity", from: "100%", to: "50% and back" }],
        duration: "2,000 ms, loops",
        easing: "cubic-bezier(0.4, 0, 0.6, 1)",
        source: "src/components/ui/skeleton.tsx:4",
        demo: {
          shape: "bar",
          keyframes: [{ opacity: 1 }, { opacity: 0.5 }, { opacity: 1 }],
          duration: 2000,
          easing: "cubic-bezier(0.4, 0, 0.6, 1)",
          loop: true,
        },
      },
      {
        name: "Live dot",
        trigger: "Something is running right now",
        where: "Loading toasts, sync and loading labels",
        moves: [
          { property: "Ring scale", from: "1", to: "2" },
          { property: "Ring opacity", from: "50 to 60%", to: "0% at three quarters of the way" },
        ],
        duration: "1,000 ms, loops",
        easing: "cubic-bezier(0, 0, 0.2, 1)",
        source: "src/components/states/parts.tsx:25",
        demo: {
          shape: "dot",
          keyframes: [
            { transform: "scale(1)", opacity: 0.6 },
            { transform: "scale(2)", opacity: 0, offset: 0.75 },
            { transform: "scale(2)", opacity: 0 },
          ],
          duration: 1000,
          easing: "cubic-bezier(0, 0, 0.2, 1)",
          loop: true,
        },
      },
    ],
  },
];

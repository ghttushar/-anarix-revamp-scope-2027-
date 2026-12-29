import { useEffect, useRef } from "react";
import { MOTION } from "../motion";
import { installMotionPlayer } from "../motion/play";
import { springCurve } from "../motion/spring";
import type { MotionDemo, MotionSpec } from "../motion/types";

/** What moves. Plain shapes in the app's own surfaces, at the sizes the distances were written for. */
function Shape({ demo }: { demo: MotionDemo }) {
  const origin = { transformOrigin: demo.origin };
  switch (demo.shape) {
    case "panel": return <span data-motion-shape style={origin} className="block h-[72px] w-[120px] rounded-lg border border-border bg-card shadow-card" />;
    case "chip": return <span data-motion-shape style={origin} className="block h-7 w-[72px] rounded-md border border-border bg-card" />;
    case "row": return <span data-motion-shape style={origin} className="block h-2.5 w-full rounded-full bg-primary/25" />;
    case "dot": return <span data-motion-shape style={origin} className="block h-3 w-3 rounded-full bg-primary" />;
    case "bar": return <span data-motion-shape style={origin} className="block h-1.5 w-[120px] rounded-full bg-primary" />;
    case "square": return <span data-motion-shape style={origin} className="block h-7 w-7 rounded-md bg-primary/80" />;
    case "knob": return <span className="flex h-[18px] w-8 items-center rounded-full bg-primary/30 px-0.5"><span data-motion-shape style={origin} className="block h-3.5 w-3.5 rounded-full bg-primary" /></span>;
    case "check": return <svg viewBox="0 0 16 16" className="h-7 w-7 text-primary" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path data-motion-shape d="M3 8.5l3.2 3.2L13 5" pathLength={1} strokeDasharray={1} strokeDashoffset={0} /></svg>;
    case "text": return <span data-motion-shape style={origin} className="block font-heading text-lg font-semibold tabular-nums text-foreground">1,284</span>;
  }
}

function Demo({ name, demo }: { name: string; demo: MotionDemo }) {
  const curve = demo.spring ? springCurve(demo.spring) : { duration: demo.duration ?? 200, easing: demo.easing ?? "ease" };
  const motion = JSON.stringify({ keyframes: demo.keyframes, ...curve, stagger: demo.stagger, loop: demo.loop });
  return (
    <button
      type="button"
      data-motion={motion}
      data-motion-loop={demo.loop || undefined}
      aria-label={`Play: ${name}`}
      title={demo.loop ? undefined : "Click to play"}
      className={`flex h-24 w-full items-center justify-center overflow-hidden rounded-md bg-background px-6 ${demo.shape === "row" ? "flex-col gap-2" : "gap-2"}`}
    >
      {Array.from({ length: demo.count ?? 1 }, (_, i) => <Shape key={i} demo={demo} />)}
    </button>
  );
}

const COLUMNS = "grid grid-cols-[176px_minmax(0,1.5fr)_minmax(0,1.4fr)_minmax(0,1.6fr)_minmax(0,1.3fr)] gap-x-6 px-4";

function Row({ m }: { m: MotionSpec }) {
  return (
    <li data-motion-row={m.name} className={`${COLUMNS} items-start border-t border-border py-4 text-xs text-foreground first:border-t-0`}>
      {m.demo ? <Demo name={m.name} demo={m.demo} /> : <span className="flex h-24 items-center text-2xs text-faint">No sample</span>}
      <div className="min-w-0">
        <p className="text-sm font-medium">{m.name}</p>
        <p className="mt-1 text-muted-foreground">{m.trigger}</p>
        <p className="mt-1 text-2xs text-faint">{m.where}</p>
      </div>
      <dl className="min-w-0 space-y-1">
        {m.moves.map((x) => (
          <div key={x.property} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-baseline gap-3">
            <dt className="text-muted-foreground">{x.property}</dt>
            <dd className="break-words tabular-nums">{x.from} <span className="text-faint">→</span> {x.to}</dd>
          </div>
        ))}
      </dl>
      <div className="min-w-0 space-y-1 break-words">
        <p className="font-medium">{m.duration}</p>
        {m.easing && <p className="font-mono text-2xs text-muted-foreground">{m.easing}</p>}
        {m.delay && <p className="text-muted-foreground">{m.delay}</p>}
      </div>
      <div className="min-w-0 space-y-1 break-words">
        <p className="text-muted-foreground">{m.reduced ?? "Plays the same."}</p>
        <p className="font-mono text-2xs text-faint">{m.source}</p>
      </div>
    </li>
  );
}

/** Every animation and micro-interaction, with its trigger, distances, time and curve, and a sample to play. */
export default function Motion() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => (root.current ? installMotionPlayer(root.current) : undefined), []);
  return (
    <div ref={root} data-motion-root className="space-y-14">
      {MOTION.map((g) => (
        <section key={g.title} data-ds-group={g.title}>
          <h3 className="font-heading text-base font-semibold text-foreground">{g.title}</h3>
          {g.note && <p className="mt-0.5 max-w-[72ch] text-xs text-muted-foreground">{g.note}</p>}
          <div className="mt-4 rounded-lg border border-border bg-card">
            <div aria-hidden className={`${COLUMNS} border-b border-border py-2.5 text-2xs font-medium text-muted-foreground`}>
              <span>Sample</span><span>Motion</span><span>What moves</span><span>Time and curve</span><span>With reduced motion</span>
            </div>
            <ul>{g.items.map((m) => <Row key={m.name} m={m} />)}</ul>
          </div>
        </section>
      ))}
    </div>
  );
}

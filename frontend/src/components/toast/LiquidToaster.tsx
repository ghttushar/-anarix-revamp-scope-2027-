import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, stagger, useAnimate, usePresence, useReducedMotion } from "framer-motion";
import { AlertCircle, ArrowRight, Check, ChevronDown, Info, Loader2, TriangleAlert, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSpecimen } from "@/components/design-system/specimen-context";
import { NotchFrame, NOTCH_TOAST, NOTCH_DISC_CLASS, notchDisc } from "@/components/kit/NotchFrame";
import { dismiss, expire, subscribe, type ToastItem, type ToastKind } from "@/lib/toast/store";
import { UNFOLD, ui } from "@/lib/motion";

/*
  Liquid toasts. Every toast in the app comes out of the action island like a drop of liquid and goes back into it:
  1. the island's top edge swells and a droplet buds off it;
  2. the droplet is drawn up, trailing a thinning neck of liquid (a chain of beads that lag and shrink) until it pinches off;
  3. before it has even stopped it spreads into the card, and the words surface.
  Closing runs it backwards: the card draws into a drop that falls, pouring a tail back down, and the island swallows it.
  Liquid and card share one fill and one soft shadow and neither has a border, so the hand-over between them is invisible.
  The liquid is a gooey SVG filter (blur + alpha threshold) over plain shapes, used only while a toast is moving;
  at rest the card is an ordinary crisp element. Stacks up to 3, newest nearest the island. With no island on screen,
  toasts rise from the bottom centre. Reduced motion: a plain fade.
*/

const W = 344; // card width
const GAP = 8; // between cards
const BASE = 14; // island top → first card
const PAD = 30; // room for the goo blur
const DROP = 18; // droplet size
const R = 14; // card radius
const MAX = 3;
const FILL = "hsl(var(--card))";
const BEADS = 4; // the neck
/** One shadow for the liquid and the card, so the hand-over doesn't flicker. */
const SHADOW = "drop-shadow(0 12px 22px rgb(16 20 60 / 0.16)) drop-shadow(0 1px 3px rgb(16 20 60 / 0.10))";
const wait = (s: number) => new Promise((r) => setTimeout(r, s * 1000));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

type Anchor = { x: number; top: number; bellX: number; vw: number; vh: number; island: boolean };

/** Where the island is, every frame while toasts are up (it can be dragged). */
function useIslandAnchor(active: boolean): Anchor {
  const read = (): Anchor => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const el = document.querySelector<HTMLElement>("[data-island]");
    const r = el?.getBoundingClientRect();
    if (r && r.width > 0 && r.bottom > 0 && r.top < vh) {
      const b = document.querySelector<HTMLElement>("[data-island-bell]")?.getBoundingClientRect();
      const x = r.left + r.width / 2;
      return { x, top: r.top, bellX: b && b.width > 0 ? b.left + b.width / 2 : x, vw, vh, island: true };
    }
    return { x: vw / 2, top: vh - 20, bellX: vw / 2, vw, vh, island: false };
  };
  const [a, setA] = useState<Anchor>(read);
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    const tick = () => {
      const n = read();
      setA((p) => (Math.abs(p.x - n.x) < 0.5 && Math.abs(p.top - n.top) < 0.5 && Math.abs(p.bellX - n.bellX) < 0.5 && p.vw === n.vw && p.vh === n.vh && p.island === n.island ? p : n));
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);
  return a;
}

/** The island reacts: squeezes as a drop leaves it, swells as one comes back. */
function pulseIsland(kind: "out" | "in") {
  const el = document.querySelector<HTMLElement>("[data-island]");
  if (!el?.animate) return;
  const o = "50% 0%";
  el.animate(
    [
      { transform: "scale(1, 1)", transformOrigin: o },
      { transform: kind === "out" ? "scale(1.03, 0.92)" : "scale(0.98, 1.07)", transformOrigin: o },
      { transform: "scale(1, 1)", transformOrigin: o },
    ],
    { duration: 420, easing: "cubic-bezier(0.3, 1.4, 0.5, 1)" },
  );
}

export function LiquidToaster() {
  const [list, setList] = useState<ToastItem[]>([]);
  useEffect(() => subscribe(setList), []);
  // more than three: the oldest makes room
  useEffect(() => {
    if (list.length > MAX) list.slice(0, list.length - MAX).forEach((t) => expire(t.id));
  }, [list]);
  const visible = list.slice(-MAX);
  const anchor = useIslandAnchor(visible.length > 0);
  const [heights, setHeights] = useState<Record<string, number>>({});

  // newest nearest the island
  const ordered = [...visible].reverse();
  let acc = BASE;
  const offsets = ordered.map((t) => {
    const o = acc;
    acc += (heights[String(t.id)] ?? 60) + GAP;
    return o;
  });

  return createPortal(
    <>
      <svg aria-hidden width="0" height="0" style={{ position: "absolute" }}>
        <defs>
          <filter id="anx-goo" x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB">
            {/* metaball: blur the shapes together, then cut the alpha back to a hard edge — they flow into one surface */}
            <feGaussianBlur in="SourceGraphic" stdDeviation="7" result="blur" />
            <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -10" result="goo" />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" result="body" />
            {/* dark mode only (--toast-rim is 0 in light): a 1px primary rim (the action island's) round the liquid, like the card's */}
            <feMorphology in="goo" operator="dilate" radius="1" result="fat" />
            <feFlood style={{ floodColor: "hsl(var(--primary))", floodOpacity: "var(--toast-rim)" as unknown as number }} result="ink" />
            <feComposite in="ink" in2="fat" operator="in" result="rim" />
            <feMerge>
              <feMergeNode in="rim" />
              <feMergeNode in="body" />
            </feMerge>
          </filter>
        </defs>
      </svg>
      <section aria-label="Notifications" aria-live="polite" className="pointer-events-none fixed inset-0 z-[55]" data-liquid-toaster>
        <AnimatePresence>
          {ordered.map((t, i) => (
            <LiquidToast
              key={t.id}
              t={t}
              offset={offsets[i]}
              anchor={anchor}
              onHeight={(h) => setHeights((p) => (p[String(t.id)] === h ? p : { ...p, [String(t.id)]: h }))}
            />
          ))}
        </AnimatePresence>
      </section>
    </>,
    document.body,
  );
}

const ICONS: Record<ToastKind, ReactNode> = {
  success: (
    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-success/[0.12] text-success">
      <Check className="h-3 w-3" strokeWidth={3} />
    </span>
  ),
  error: (
    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-destructive/[0.12] text-destructive">
      <AlertCircle className="h-3.5 w-3.5" />
    </span>
  ),
  warning: (
    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-warning/15 text-warning">
      <TriangleAlert className="h-3 w-3" />
    </span>
  ),
  info: (
    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-info-500/[0.12] text-info-500">
      <Info className="h-3.5 w-3.5" />
    </span>
  ),
  loading: (
    <span className="flex h-5 w-5 items-center justify-center text-primary-text">
      <Loader2 className="h-3.5 w-3.5 animate-spin" />
    </span>
  ),
  notification: (
    <span className="relative flex h-5 w-5 items-center justify-center">
      <span className="absolute h-2 w-2 animate-ping rounded-full bg-primary/50" />
      <span className="relative h-2 w-2 rounded-full bg-primary" />
    </span>
  ),
  default: (
    <span className="flex h-5 w-5 items-center justify-center">
      <span className="h-1.5 w-1.5 rounded-full bg-primary" />
    </span>
  ),
};

/** One toast. On the design system page it is a still card, laid out in place. */
export function LiquidToast({ t, offset, anchor, onHeight }: { t: ToastItem; offset: number; anchor: Anchor; onHeight: (h: number) => void }) {
  const still = !!useSpecimen();
  const reducedMotion = useReducedMotion();
  const reduce = still || reducedMotion;
  const [isPresent, safeToRemove] = usePresence();
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const cardRef = useRef<HTMLDivElement>(null);
  const pointRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const stubRef = useRef<HTMLDivElement>(null);
  const beadRefs = useRef<{ p: HTMLDivElement | null; b: HTMLDivElement | null }[]>(Array.from({ length: BEADS }, () => ({ p: null, b: null })));
  const [h, setH] = useState(60);
  const [phase, setPhase] = useState<"measure" | "emerge" | "idle" | "exit">("measure");
  const [paused, setPaused] = useState(false);
  const [open, setOpen] = useState(false);
  const leaving = useRef(false);
  const remaining = useRef<{ v: number; ms: number } | null>(null);

  // geometry (viewport px); the stack offset is fixed while the toast moves, so exits fall from where they were
  const w = Math.min(W, anchor.vw - 16);
  const left = Math.min(Math.max(8, anchor.x - w / 2), anchor.vw - w - 8);
  const baseBottom = anchor.vh - anchor.top; // CSS bottom of the island's top edge
  const originX = Math.min(Math.max(PAD + 10, PAD + ((t.origin === "bell" ? anchor.bellX : anchor.x) - left)), PAD + w - 10);
  const target = { x: PAD + w / 2, y: -(offset + h / 2) };
  const geo = useRef({ originX, target, w, h });
  geo.current = { originX, target, w, h };

  // measure the card before it shows, and keep the stack told about its height
  useLayoutEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const report = () => {
      const nh = Math.round(el.offsetHeight);
      setH(nh);
      onHeight(nh);
    };
    report();
    const ro = new ResizeObserver(report);
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // emerge
  useEffect(() => {
    if (phase !== "measure") return;
    let cancelled = false;
    const run = async () => {
      const card = cardRef.current!;
      if (reduce) {
        setPhase("idle");
        await animate(card, { opacity: [0, 1] }, { duration: 0.16 });
        return;
      }
      setPhase("emerge");
      const { originX: ox, target: tg, w: cw, h: ch } = geo.current;
      const point = pointRef.current!;
      const body = bodyRef.current!;
      const stub = stubRef.current!;
      const beads = beadRefs.current;
      animate(card, { opacity: 0 }, { duration: 0 });
      animate(point, { x: ox, y: -2 }, { duration: 0 });
      animate(body, { width: 0, height: 0, borderRadius: DROP }, { duration: 0 });
      animate(stub, { scaleX: 0, scaleY: 0 }, { duration: 0 });
      beads.forEach((bd) => {
        animate(bd.p!, { x: ox, y: -2 }, { duration: 0 });
        animate(bd.b!, { width: 0, height: 0 }, { duration: 0 });
      });
      if (anchor.island) pulseIsland("out");
      // 1 · the island's edge swells and a droplet buds off it
      animate(stub, { scaleX: [0, 1], scaleY: [0, 1] }, { duration: 0.24, ease: [0.22, 1, 0.36, 1] });
      await animate(body, { width: [0, DROP], height: [0, DROP] }, { duration: 0.18, ease: [0.22, 1, 0.36, 1] });
      if (cancelled || leaving.current) return;
      // 2 · drawn up, trailing a neck that thins and pinches off
      const RISE = 0.44;
      const path = { duration: RISE, ease: [0.36, 0, 0.18, 1] as [number, number, number, number] };
      animate(point, { x: tg.x, y: tg.y }, path);
      animate(body, { width: [DROP, DROP * 0.78, DROP * 1.15], height: [DROP, DROP * 1.55, DROP * 1.15] }, { duration: RISE * 0.62, ease: "easeInOut" });
      beads.forEach((bd, n) => {
        const lag = (n + 1) / (BEADS + 1); // further down the neck = lags more, ends lower, thinner
        const size = DROP * (0.92 - 0.12 * n);
        animate(bd.b!, { width: [size, size * 0.85, 0], height: [size, size * 0.85, 0] }, { duration: RISE * 0.9, delay: 0.025 * (n + 1), times: [0, 0.55, 1], ease: "easeIn" });
        animate(bd.p!, { x: lerp(ox, tg.x, 1 - lag * 0.45), y: tg.y * (1 - lag * 0.6) }, { ...path, delay: 0.025 * (n + 1) });
      });
      animate(stub, { scaleX: [1, 0.7, 0], scaleY: [1, 1.25, 0] }, { duration: RISE * 0.75, delay: 0.05, ease: "easeIn" });
      // 3 · spreads into the card while still arriving
      await wait(RISE * 0.58);
      if (cancelled || leaving.current) return;
      await animate(body, { width: cw, height: ch, borderRadius: R }, { type: "spring", duration: 0.5, bounce: 0.22 });
      if (cancelled || leaving.current) return;
      // the same surface, now crisp; the words surface
      setPhase("idle");
      animate(card, { opacity: 1 }, { duration: 0.1 });
      animate(card.querySelectorAll("[data-tc]"), { opacity: [0, 1], y: [3, 0] }, { duration: 0.26, delay: stagger(0.05), ease: [0.65, 0, 0.35, 1] });
    };
    // wait one frame so the measured height is in
    const raf = requestAnimationFrame(() => void run());
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // exit: gather into a droplet, fall back, merge into the island
  useEffect(() => {
    if (isPresent) return;
    leaving.current = true;
    const run = async () => {
      const card = cardRef.current;
      if (!card) return safeToRemove?.();
      if (reduce || !pointRef.current) {
        await animate(card, { opacity: 0 }, { duration: 0.16 });
        return safeToRemove?.();
      }
      const { originX: ox, target: tg, w: cw, h: ch } = geo.current;
      const point = pointRef.current!;
      const body = bodyRef.current!;
      const stub = stubRef.current!;
      const beads = beadRefs.current;
      animate(point, { x: tg.x, y: tg.y }, { duration: 0 });
      animate(body, { width: cw, height: ch, borderRadius: R }, { duration: 0 });
      animate(stub, { scaleX: 0, scaleY: 0 }, { duration: 0 });
      beads.forEach((bd) => {
        animate(bd.p!, { x: tg.x, y: tg.y }, { duration: 0 });
        animate(bd.b!, { width: 0, height: 0 }, { duration: 0 });
      });
      setPhase("exit");
      // the words sink, the surface goes liquid
      animate(card.querySelectorAll("[data-tc]"), { opacity: 0 }, { duration: 0.1 });
      await animate(card, { opacity: 0 }, { duration: 0.1 });
      // draws into a drop…
      animate(body, { width: DROP * 1.2, height: DROP * 1.2, borderRadius: DROP }, { duration: 0.3, ease: [0.5, 0, 0.2, 1] });
      await wait(0.2);
      // …that falls, pouring a tail down ahead of it; the island reaches up to take it
      const FALL = 0.4;
      const fall = { duration: FALL, ease: [0.5, 0, 0.75, 0.45] as [number, number, number, number] };
      beads.forEach((bd, n) => {
        const size = DROP * (0.85 - 0.12 * n);
        const d = Math.max(0, 0.1 - 0.05 * (BEADS - n)) + 0.02 * n; // the tail leads, thinning towards the island
        animate(bd.b!, { width: [0, size, size * 0.7, 0], height: [0, size, size * 0.7, 0] }, { duration: FALL + 0.1, delay: d, times: [0, 0.25, 0.8, 1] });
        animate(bd.p!, { x: ox, y: -2 }, { ...fall, delay: d });
      });
      animate(stub, { scaleX: [0, 1.1], scaleY: [0, 1.2] }, { duration: 0.28, delay: 0.12, ease: [0.22, 1, 0.36, 1] });
      animate(body, { width: [DROP * 1.2, DROP * 0.82, DROP], height: [DROP * 1.2, DROP * 1.5, DROP] }, { duration: FALL, delay: 0.1, ease: "easeIn" });
      await animate(point, { x: ox, y: -2 }, { ...fall, delay: 0.1 });
      // swallowed
      if (anchor.island) pulseIsland("in");
      await Promise.all([
        animate(body, { width: 0, height: 0 }, { duration: 0.18, ease: "easeIn" }),
        animate(stub, { scaleX: [1.1, 1.3, 0], scaleY: [1.2, 0.6, 0] }, { duration: 0.32, ease: [0.65, 0, 0.35, 1] }),
      ]);
      safeToRemove?.();
    };
    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPresent]);

  // time left, paused while hovered or focused; restarts when the toast is updated (loading → success)
  useEffect(() => {
    if (phase !== "idle" || !Number.isFinite(t.duration) || paused || open) return;
    const left = remaining.current?.v === t.version ? remaining.current.ms : t.duration;
    const started = Date.now();
    const v = t.version;
    const id = window.setTimeout(() => expire(t.id), left);
    return () => {
      window.clearTimeout(id);
      remaining.current = { v, ms: Math.max(400, left - (Date.now() - started)) };
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, paused, open, t.version]);

  const moving = phase === "emerge" || phase === "exit";
  const hideWords = !reduce && (phase === "measure" || phase === "emerge");
  const clickable = !!t.onClick && !t.details && !t.link;
  // Toasts carry their kind as a light tint over the whole card: red failure, green success, amber warning,
  // primary for notifications and information.
  const tint =
    t.kind === "error" ? "bg-destructive/[0.09]"
    : t.kind === "success" ? "bg-success/[0.10]"
    : t.kind === "warning" ? "bg-warning/[0.11]"
    : t.kind === "notification" || t.kind === "info" || t.kind === "default" ? "bg-primary/[0.08]"
    : null;
  const go = (to: string) => {
    window.history.pushState({}, "", to);
    window.dispatchEvent(new PopStateEvent("popstate"));
    dismiss(t.id);
  };
  const Tag = clickable ? "button" : "div";

  return (
    <div ref={scope}>
      {/* the liquid: only while it moves */}
      {!reduce && (
        <div
          aria-hidden
          className="fixed"
          style={{
            left: left - PAD,
            width: w + PAD * 2,
            bottom: baseBottom - PAD,
            height: offset + h + PAD * 3,
            filter: `url(#anx-goo) ${SHADOW}`,
            visibility: moving ? "visible" : "hidden",
            zIndex: 0,
          }}
        >
          {/* the bulge on the island's top edge */}
          <div ref={stubRef} className="absolute rounded-full" style={{ left: originX - 26, bottom: PAD - 9, width: 52, height: 22, background: FILL, transformOrigin: "50% 100%" }} />
          {beadRefs.current.map((_, n) => (
            <div key={n} ref={(el) => (beadRefs.current[n].p = el)} className="absolute left-0" style={{ bottom: PAD, width: 0, height: 0 }}>
              <div ref={(el) => (beadRefs.current[n].b = el)} className="absolute left-0 top-0 rounded-full" style={{ background: FILL, transform: "translate(-50%, -50%)", width: 0, height: 0 }} />
            </div>
          ))}
          <div ref={pointRef} className="absolute left-0" style={{ bottom: PAD, width: 0, height: 0 }}>
            <div ref={bodyRef} className="absolute left-0 top-0" style={{ background: FILL, transform: "translate(-50%, -50%)", width: 0, height: 0 }} />
          </div>
        </div>
      )}

      {/* the card */}
      <motion.div
        className={still ? "relative" : "fixed"}
        style={still ? { width: W } : { left, width: w, bottom: baseBottom, zIndex: 10 }}
        initial={false}
        animate={{ y: still ? 0 : -offset }}
        transition={{ duration: 0.26, ease: [0.65, 0, 0.35, 1] }}
      >
        <div
          ref={cardRef}
          role={t.kind === "error" ? "alert" : "status"}
          style={{ opacity: 0, filter: SHADOW }}
          className="pointer-events-auto group relative isolate overflow-hidden"
          onPointerEnter={() => setPaused(true)}
          onPointerLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setPaused(false)}
          onKeyDown={(e) => e.key === "Escape" && dismiss(t.id)}
          data-toast={t.kind}
        >
          {/* The card: top-right corner scooped around the dismiss disc, like every popup. */}
          <NotchFrame geometry={NOTCH_TOAST} fill={FILL} stroke="hsl(var(--border) / 0.7)" tintClassName={tint ? cn("transition-opacity duration-200", tint, hideWords && "opacity-0") : undefined} />
          <Tag
            {...(clickable ? { type: "button" as const, onClick: () => { t.onClick?.(); dismiss(t.id); } } : {})}
            className={cn("flex w-full items-start gap-2.5 py-3 pl-3.5 pr-8 text-left", clickable && "cursor-pointer hover:bg-hover/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring")}
          >
            <span data-tc className={cn("mt-px shrink-0", hideWords && "opacity-0")}>{t.icon ?? ICONS[t.kind]}</span>
            <span className="min-w-0 flex-1">
              <span data-tc className={cn("flex items-baseline gap-2", hideWords && "opacity-0")}>
                <span className="min-w-0 flex-1 text-sm font-medium leading-snug text-foreground">{t.title}</span>
                {t.meta && <span className="shrink-0 text-2xs text-muted-foreground">{t.meta}</span>}
              </span>
              {t.description && (
                <span data-tc className={cn("mt-0.5 block text-xs leading-relaxed text-muted-foreground", hideWords && "opacity-0")}>
                  {t.description}
                </span>
              )}
              {t.media && (
                <span data-tc className={cn("mt-2 block overflow-hidden rounded-lg border border-primary/15 bg-surface", hideWords && "opacity-0")}>
                  {t.media}
                </span>
              )}
              {(t.details || t.link) && (
                <span data-tc className={cn("mt-1.5 flex items-center gap-3", hideWords && "opacity-0")}>
                  {t.details && (
                    <span
                      role="button"
                      tabIndex={0}
                      aria-expanded={open}
                      onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen((o) => !o); } }}
                      className="inline-flex cursor-pointer items-center gap-1 rounded text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {open ? "Hide details" : "Show details"}
                      <ChevronDown className={cn("h-3 w-3 transition-transform duration-turn", open && "rotate-180")} />
                    </span>
                  )}
                  {t.link && (
                    <span
                      role="link"
                      tabIndex={0}
                      onClick={(e) => { e.stopPropagation(); go(t.link!.to); }}
                      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); go(t.link!.to); } }}
                      className="inline-flex cursor-pointer items-center gap-0.5 rounded text-xs font-semibold text-primary-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {t.link.label} <ArrowRight className="h-3 w-3" />
                    </span>
                  )}
                </span>
              )}
              {t.details && (
                <AnimatePresence initial={false}>
                  {open && (
                    <motion.span
                      key="details"
                      className="block overflow-hidden"
                      initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                      animate={reduce ? { opacity: 1 } : { height: "auto", opacity: 1 }}
                      exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                      transition={ui(UNFOLD)}
                    >
                      <span className="mt-2 block max-h-48 overflow-auto whitespace-pre-line rounded-md bg-muted/70 px-2.5 py-2 text-xs leading-relaxed text-body">
                        {t.details}
                      </span>
                    </motion.span>
                  )}
                </AnimatePresence>
              )}
            </span>
            {t.action && (
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.stopPropagation();
                  t.action!.onClick(e as unknown as React.MouseEvent<HTMLButtonElement>);
                  dismiss(t.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    (e.currentTarget as HTMLElement).click();
                  }
                }}
                className="shrink-0 self-center rounded-md px-2 py-1 text-xs font-semibold text-primary-text transition-colors duration-press hover:bg-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                data-toast-action
              >
                {t.action.label}
              </span>
            )}
          </Tag>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => dismiss(t.id)}
            className={NOTCH_DISC_CLASS}
            style={notchDisc(NOTCH_TOAST)}
          >
            <X className="h-3 w-3" />
          </button>
          {/* time left */}
          {Number.isFinite(t.duration) && phase === "idle" && (
            <span
              key={t.version}
              aria-hidden
              className="absolute inset-x-0 bottom-0 h-[2px] origin-left bg-primary/25"
              style={{ animation: `k-toast-time ${t.duration}ms linear forwards`, animationPlayState: paused || open ? "paused" : "running" }}
            />
          )}
        </div>
      </motion.div>
    </div>
  );
}

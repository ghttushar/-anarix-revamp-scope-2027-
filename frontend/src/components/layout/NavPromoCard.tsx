import { useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion, type Variants } from "framer-motion";
import { ArrowRight, X } from "lucide-react";
import { AanGlyph } from "@/components/aan/AanGlyph";
import { ClaudeLogo, ChatGptLogo, SlackLogo } from "@/components/integrations/BrandLogos";
import { cn } from "@/lib/utils";

// × used to hide the card for good; it now hides it only until the next page load, so clear the old saved flag.
localStorage.removeItem("anx:nav-promo-dismissed");
/** Closed with × on this page load (kept outside the component: the card remounts when the collapsed nav opens). */
let closedThisLoad = false;
const SLIDE_KEY = "anx:nav-promo-slide";
const ROTATE_MS = 6000;
const SPRING = { type: "spring", stiffness: 380, damping: 22 } as const;

type Slide = { key: "mcp" | "workspace"; title: string; body: string; cta: string; art: (first: boolean) => ReactNode };

/** A brand tile: a logo on a white chip with a soft lift. */
function Tile({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("flex h-9 w-9 items-center justify-center rounded-[11px] border border-border bg-surface shadow-[0_2px_6px_rgba(30,40,90,0.08)]", className)}>{children}</span>;
}

/** A 4-point sparkle. */
function Sparkle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 10 10" className={className} aria-hidden>
      <path d="M5 0 C5.4 3.2 6.8 4.6 10 5 C6.8 5.4 5.4 6.8 5 10 C4.6 6.8 3.2 5.4 0 5 C3.2 4.6 4.6 3.2 5 0Z" fill="currentColor" />
    </svg>
  );
}

// Each piece has its own entrance and a small hover pose. Every hover pose also sets the piece visible, so hovering
// mid-entrance never leaves it hidden.
const d = (first: boolean, t: number) => (first ? t : 0);
const fromLeft: Variants = { enter: { opacity: 0, x: -26, rotate: -18 }, rest: (f: boolean) => ({ opacity: 1, x: 0, rotate: -8, transition: { ...SPRING, delay: d(f, 0.12) } }), hover: { opacity: 1, x: 5, rotate: -2, transition: SPRING } };
const fromRight: Variants = { enter: { opacity: 0, x: 26, rotate: 18 }, rest: (f: boolean) => ({ opacity: 1, x: 0, rotate: 8, transition: { ...SPRING, delay: d(f, 0.2) } }), hover: { opacity: 1, x: -5, rotate: 2, transition: SPRING } };
const pop: Variants = { enter: { opacity: 0, scale: 0.4, y: 6 }, rest: (f: boolean) => ({ opacity: 1, scale: 1, y: 0, rotate: 0, transition: { ...SPRING, delay: d(f, 0.3) } }), hover: { opacity: 1, y: -4, scale: 1.08, rotate: [0, -6, 6, 0], transition: { ...SPRING, rotate: { duration: 0.5 } } } };
const twinkle = (delay: number): Variants => ({ enter: { opacity: 0, scale: 0 }, rest: (f: boolean) => ({ opacity: 0.9, scale: 1, rotate: 0, transition: { ...SPRING, delay: d(f, 0.45 + delay) } }), hover: { opacity: 0.9, scale: [1, 1.5, 1], rotate: 90, transition: { duration: 0.5, delay } } });
const wire: Variants = { enter: { pathLength: 0 }, rest: (f: boolean) => ({ pathLength: 1, transition: { duration: 0.5, delay: d(f, 0.35) } }), hover: { pathLength: 1 } };
const sticker: Variants = { enter: { opacity: 0, scale: 0.5, rotate: 30 }, rest: (f: boolean) => ({ opacity: 1, scale: 1, rotate: 12, transition: { ...SPRING, delay: d(f, 0.55) } }), hover: { opacity: 1, rotate: -6, scale: 1.1, transition: SPRING } };

/** The whole slide scrolls in from the right as the banners cycle (the old one scrolls out left). */
const slideIn: Variants = { enter: { opacity: 0, x: 28 }, rest: { opacity: 1, x: 0, transition: { duration: 0.32, ease: [0.22, 1, 0.36, 1] } }, hover: { opacity: 1, x: 0 } };

function Wires({ first }: { first: boolean }) {
  return (
    <svg viewBox="0 0 200 64" className="pointer-events-none absolute inset-0 h-full w-full text-primary/40" aria-hidden preserveAspectRatio="none">
      <motion.path custom={first} d="M48 34 C70 14, 84 14, 96 30" fill="none" stroke="currentColor" strokeWidth="1.4" strokeDasharray="3 3" variants={wire} />
      <motion.path custom={first} d="M152 34 C130 14, 116 14, 104 30" fill="none" stroke="currentColor" strokeWidth="1.4" strokeDasharray="3 3" variants={wire} />
    </svg>
  );
}

const SLIDES: Slide[] = [
  {
    key: "mcp",
    title: "Claude & ChatGPT, meet Aan",
    body: "Ask them about your marketplace. Real numbers through MCP.",
    cta: "Connect MCP",
    art: (first) => (
      <>
        <Wires first={first} />
        <motion.span custom={first} variants={fromLeft} className="absolute left-[14%] top-[34%]"><Tile><ClaudeLogo size={20} /></Tile></motion.span>
        <motion.span custom={first} variants={fromRight} className="absolute right-[14%] top-[34%]"><Tile><ChatGptLogo size={20} /></Tile></motion.span>
        <span className="absolute left-1/2 top-[22%] -translate-x-1/2"><motion.span custom={first} variants={pop} className="block"><AanGlyph size={34} staticEyes /></motion.span></span>
      </>
    ),
  },
  {
    key: "workspace",
    title: "Aan, now in Slack",
    body: "Alerts, answers and approvals right in your channels.",
    cta: "Add to Slack",
    art: (first) => (
      <>
        <motion.span custom={first} variants={fromLeft} className="absolute left-[12%] top-[30%]"><Tile><SlackLogo size={20} /></Tile></motion.span>
        {/* A tiny thread: Aan posts, a teammate reacts. */}
        <motion.span custom={first} variants={fromRight} className="absolute right-[8%] top-[16%] flex items-center gap-1 rounded-[10px] rounded-bl-[3px] border border-border bg-surface px-2 py-1 text-[10px] font-medium text-foreground shadow-[0_2px_6px_rgba(30,40,90,0.08)]">
          ROAS <span className="text-positive-600">+0.4</span>
        </motion.span>
        <motion.span custom={first} variants={pop} className="absolute left-[44%] top-[40%]"><AanGlyph size={30} staticEyes /></motion.span>
        <motion.span custom={first} variants={sticker} className="absolute right-[18%] top-[58%] rounded-full border border-border bg-surface px-1.5 text-[10px] shadow-sm">👏 3</motion.span>
      </>
    ),
  },
];

/** Each page load shows the next banner (the last one shown is remembered), so a refresh cycles through them. Picked
 *  once per load: the card remounts whenever the collapsed nav opens on hover, and that mustn't move it on. */
let pageSlide: number | null = null;
function loadSlide(): number {
  if (pageSlide !== null) return pageSlide;
  const raw = localStorage.getItem(SLIDE_KEY);
  const last = Number(raw);
  pageSlide = raw !== null && Number.isInteger(last) ? (last + 1) % SLIDES.length : 0;
  localStorage.setItem(SLIDE_KEY, String(pageSlide));
  return pageSlide;
}

/**
 * The nav's promo card: a small vertical card above the profile, on every page. The whole card opens the page it
 * promotes; a small CTA says where it goes; × hides it until the next refresh (a page reload or the action island's Refresh). It moves once on load and a little on hover.
 */
export function NavPromoCard() {
  const navigate = useNavigate();
  const reduce = !!useReducedMotion();
  const [hidden, setHidden] = useState(() => closedThisLoad);
  // The action island's Refresh counts as a refresh too: a closed card comes back, showing the next banner.
  useEffect(() => {
    const onRefresh = () => {
      closedThisLoad = false;
      pageSlide = null;
      setI(loadSlide());
      setHidden(false);
      setFirst(true);
      window.setTimeout(() => setFirst(false), 1100);
    };
    window.addEventListener("anx:app-refresh", onRefresh);
    return () => window.removeEventListener("anx:app-refresh", onRefresh);
  }, []);
  const [i, setI] = useState(loadSlide);
  const [hover, setHover] = useState(false);
  const [first, setFirst] = useState(true);
  useEffect(() => { const t = window.setTimeout(() => setFirst(false), 1100); return () => window.clearTimeout(t); }, []);
  // The banners keep cycling (Slack ↔ MCP) every few seconds, paused while the pointer is on the card.
  useEffect(() => {
    if (hidden || hover) return;
    const t = window.setInterval(() => {
      setI((n) => {
        const next = (n + 1) % SLIDES.length;
        pageSlide = next;
        localStorage.setItem(SLIDE_KEY, String(next));
        return next;
      });
      setFirst(true);
      window.setTimeout(() => setFirst(false), 1100);
    }, ROTATE_MS);
    return () => window.clearInterval(t);
  }, [hidden, hover]);
  if (hidden) return null;
  const s = SLIDES[i];
  const go = () => navigate("/settings/integrations", { state: { connect: s.key } });
  const close = (e: React.MouseEvent) => {
    e.stopPropagation();
    closedThisLoad = true;
    setHidden(true);
  };

  return (
    <div className="shrink-0 px-2 pb-1 pt-2">
      <motion.div
        role="link"
        tabIndex={0}
        aria-label={`${s.title}. ${s.cta}`}
        onClick={go}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } }}
        onHoverStart={() => setHover(true)}
        onHoverEnd={() => setHover(false)}
        className="group relative cursor-pointer overflow-hidden rounded-xl border border-primary/15 bg-primary/[0.05] outline-none transition-colors hover:border-primary/30 focus-visible:ring-2 focus-visible:ring-ring"
      >
        <button
          type="button"
          onClick={close}
          aria-label="Hide this card"
          className="absolute right-1.5 top-1.5 z-10 flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" />
        </button>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={s.key} custom={first} variants={slideIn} initial={reduce ? false : "enter"} animate={hover && !reduce ? "hover" : "rest"} exit={reduce ? { opacity: 0 } : { opacity: 0, x: -28, transition: { duration: 0.22, ease: [0.4, 0, 1, 1] } }}>
            {/* The scene: a dotted stage with the pieces. */}
            <div className="relative h-[76px] [@media(max-height:700px)]:hidden [background-image:radial-gradient(hsl(var(--primary)/0.18)_1px,transparent_1px)] [background-size:10px_10px]">
              {s.art(first)}
              <motion.span custom={first} variants={twinkle(0)} className="absolute left-[30%] top-[12%] text-primary/70"><Sparkle className="h-2.5 w-2.5" /></motion.span>
              <motion.span custom={first} variants={twinkle(0.08)} className="absolute right-[30%] top-[70%] text-[hsl(var(--caution-400))]"><Sparkle className="h-2 w-2" /></motion.span>
              <motion.span custom={first} variants={twinkle(0.16)} className="absolute left-[8%] top-[72%] text-primary/50"><Sparkle className="h-1.5 w-1.5" /></motion.span>
              {s.key === "mcp" && (
                <motion.span custom={first} variants={sticker} className="absolute left-2 top-2 z-[1] rounded-[5px] bg-primary px-1.5 py-px text-[9px] font-bold uppercase tracking-wider text-primary-foreground">New</motion.span>
              )}
            </div>

            <div className="space-y-1 px-3 pb-3 pt-1.5">
              <p className="pr-5 text-xs font-semibold leading-snug text-foreground">{s.title}</p>
              <p className="text-2xs leading-snug text-muted-foreground">{s.body}</p>
              <div className="flex items-center justify-between pt-1">
                <span className="inline-flex items-center gap-1 text-2xs font-semibold text-primary-text">
                  {s.cta}
                  <ArrowRight className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5" />
                </span>
                <span className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                  {SLIDES.map((x, n) => (
                    <button
                      key={x.key}
                      type="button"
                      aria-label={`Show ${x.title}`}
                      aria-current={n === i}
                      onClick={() => { setFirst(true); setI(n); window.setTimeout(() => setFirst(false), 1100); }}
                      className={cn("h-1.5 rounded-full transition-all", n === i ? "w-3.5 bg-primary" : "w-1.5 bg-primary/25 hover:bg-primary/50")}
                    />
                  ))}
                </span>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

import { useState, type ReactNode } from "react";
import { motion, useReducedMotion, type Variants } from "framer-motion";
import { AanGlyph } from "@/components/aan/AanGlyph";
import { ClaudeLogo, ChatGptLogo, SlackLogo } from "@/components/integrations/BrandLogos";
import { cn } from "@/lib/utils";

/**
 * What's new: the product announcements (they used to be the banner card in the left nav). Each one arrives as a
 * notification, sits in the notification drawer's What's new tab as a card with its graphic, and opens the page it
 * announces.
 */
export type WhatsNewKey = "mcp" | "workspace";
export interface WhatsNewItem {
  key: WhatsNewKey;
  title: string;
  body: string;
  cta: string;
  /** Where the card goes; the integrations page reads `state.connect` to open that integration. */
  path: string;
}

export const WHATS_NEW: WhatsNewItem[] = [
  { key: "mcp", title: "Claude & ChatGPT, meet Ann", body: "Ask them about your marketplace. Real numbers through MCP.", cta: "Connect MCP", path: "/settings/integrations" },
  { key: "workspace", title: "Ann, now in Slack", body: "Alerts, answers and approvals right in your channels.", cta: "Add to Slack", path: "/settings/integrations" },
];

const SPRING = { type: "spring", stiffness: 380, damping: 22 } as const;

/** A brand tile: a logo on a white chip with a soft lift. */
function Tile({ children }: { children: ReactNode }) {
  return <span className="flex h-9 w-9 items-center justify-center rounded-[11px] border border-border bg-surface shadow-[0_2px_6px_rgba(30,40,90,0.08)]">{children}</span>;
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
const fromLeft: Variants = { enter: { opacity: 0, x: -26, rotate: -18 }, rest: { opacity: 1, x: 0, rotate: -8, transition: { ...SPRING, delay: 0.12 } }, hover: { opacity: 1, x: 5, rotate: -2, transition: SPRING } };
const fromRight: Variants = { enter: { opacity: 0, x: 26, rotate: 18 }, rest: { opacity: 1, x: 0, rotate: 8, transition: { ...SPRING, delay: 0.2 } }, hover: { opacity: 1, x: -5, rotate: 2, transition: SPRING } };
const pop: Variants = { enter: { opacity: 0, scale: 0.4, y: 6 }, rest: { opacity: 1, scale: 1, y: 0, rotate: 0, transition: { ...SPRING, delay: 0.3 } }, hover: { opacity: 1, y: -4, scale: 1.08, rotate: [0, -6, 6, 0], transition: { ...SPRING, rotate: { duration: 0.5 } } } };
const twinkle = (delay: number): Variants => ({ enter: { opacity: 0, scale: 0 }, rest: { opacity: 0.9, scale: 1, rotate: 0, transition: { ...SPRING, delay: 0.45 + delay } }, hover: { opacity: 0.9, scale: [1, 1.5, 1], rotate: 90, transition: { duration: 0.5, delay } } });
const wire: Variants = { enter: { pathLength: 0 }, rest: { pathLength: 1, transition: { duration: 0.5, delay: 0.35 } }, hover: { pathLength: 1 } };
const sticker: Variants = { enter: { opacity: 0, scale: 0.5, rotate: 30 }, rest: { opacity: 1, scale: 1, rotate: 12, transition: { ...SPRING, delay: 0.55 } }, hover: { opacity: 1, rotate: -6, scale: 1.1, transition: SPRING } };

function Wires() {
  return (
    <svg viewBox="0 0 200 64" className="pointer-events-none absolute inset-0 h-full w-full text-primary/40" aria-hidden preserveAspectRatio="none">
      <motion.path d="M48 34 C70 14, 84 14, 96 30" fill="none" stroke="currentColor" strokeWidth="1.4" strokeDasharray="3 3" variants={wire} />
      <motion.path d="M152 34 C130 14, 116 14, 104 30" fill="none" stroke="currentColor" strokeWidth="1.4" strokeDasharray="3 3" variants={wire} />
    </svg>
  );
}

const ART: Record<WhatsNewKey, () => ReactNode> = {
  mcp: () => (
    <>
      <Wires />
      <motion.span variants={fromLeft} className="absolute left-[24%] top-[30%]"><Tile><ClaudeLogo size={20} /></Tile></motion.span>
      <motion.span variants={fromRight} className="absolute right-[24%] top-[30%]"><Tile><ChatGptLogo size={20} /></Tile></motion.span>
      <span className="absolute left-1/2 top-[20%] -translate-x-1/2"><motion.span variants={pop} className="block"><AanGlyph size={34} staticEyes /></motion.span></span>
    </>
  ),
  workspace: () => (
    <>
      <motion.span variants={fromLeft} className="absolute left-[24%] top-[28%]"><Tile><SlackLogo size={20} /></Tile></motion.span>
      {/* A tiny thread: Ann posts, a teammate reacts. */}
      <motion.span variants={fromRight} className="absolute right-[22%] top-[16%] flex items-center gap-1 rounded-[10px] rounded-bl-[3px] border border-border bg-surface px-2 py-1 text-[10px] font-medium text-foreground shadow-[0_2px_6px_rgba(30,40,90,0.08)]">
        ROAS <span className="text-positive-600">+0.4</span>
      </motion.span>
      <motion.span variants={pop} className="absolute left-[46%] top-[38%]"><AanGlyph size={30} staticEyes /></motion.span>
      <motion.span variants={sticker} className="absolute right-[28%] top-[58%] rounded-full border border-border bg-surface px-1.5 text-[10px] shadow-sm">👏 3</motion.span>
    </>
  ),
};

/**
 * The announcement's graphic: a dotted stage with brand tiles, Ann and sparkles. The pieces fly in when it mounts and
 * strike a small pose while `hover` is on (the parent card passes its hover).
 */
export function WhatsNewStage({ item, hover, badge, className }: { item: WhatsNewKey; hover?: boolean; badge?: boolean; className?: string }) {
  const reduce = !!useReducedMotion();
  return (
    <motion.div
      initial={reduce ? false : "enter"}
      animate={hover && !reduce ? "hover" : "rest"}
      className={cn("relative h-[84px] overflow-hidden [background-image:radial-gradient(hsl(var(--primary)/0.18)_1px,transparent_1px)] [background-size:10px_10px]", className)}
      aria-hidden
    >
      {ART[item]()}
      <motion.span variants={twinkle(0)} className="absolute left-[36%] top-[12%] text-primary/70"><Sparkle className="h-2.5 w-2.5" /></motion.span>
      <motion.span variants={twinkle(0.08)} className="absolute right-[36%] top-[72%] text-[hsl(var(--caution-400))]"><Sparkle className="h-2 w-2" /></motion.span>
      <motion.span variants={twinkle(0.16)} className="absolute left-[16%] top-[70%] text-primary/50"><Sparkle className="h-1.5 w-1.5" /></motion.span>
      {badge && (
        <motion.span variants={sticker} className="absolute left-2 top-2 z-[1] rounded-[5px] bg-primary px-1.5 py-px text-[9px] font-bold uppercase tracking-wider text-primary-foreground">New</motion.span>
      )}
    </motion.div>
  );
}

/** A What's new card for the drawer's What's new tab: the graphic on top, then the title, text and where it goes. */
export function WhatsNewCard({ item, unread, onOpen }: { item: WhatsNewItem; unread?: boolean; onOpen: () => void }) {
  const [hover, setHover] = useState(false);
  return (
    <button
      type="button"
      onClick={onOpen}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className="group block w-full overflow-hidden rounded-xl border border-primary/15 bg-primary/[0.04] text-left outline-none transition-colors hover:border-primary/30 hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring"
    >
      <WhatsNewStage item={item.key} hover={hover} badge={unread} />
      <span className="block space-y-1 px-4 pb-3.5 pt-2">
        <span className="block text-sm font-semibold leading-snug text-foreground">{item.title}</span>
        <span className="block text-xs leading-snug text-muted-foreground">{item.body}</span>
        <span className="inline-flex items-center gap-1 pt-1 text-xs font-semibold text-primary-text">
          {item.cta}
          <svg viewBox="0 0 16 16" className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M3 8h10M9 4l4 4-4 4" /></svg>
        </span>
      </span>
    </button>
  );
}

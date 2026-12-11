import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionValue, type Variants } from "framer-motion";
import {
  AnxCampaignManager, AnxColumns, AnxTag, AnxTargeting, AnxCatalog, AnxSearch, AnxDashboard, AnxIntegrations,
  AnxPlus, AnxEdit, AnxDelta, AnxSort, AnxFilter, AnxExport, AnxChevronDown, type AnxIcon,
} from "@/components/icons";
import { RollingNumber } from "@/components/motion/RollingNumber";
import { cn } from "@/lib/utils";

/*
  Tabs lab: ten ways to show Campaign Manager's eight views without spelling every option out on the face, while still
  making it clear what's there. Each demo is live: click, hover, and (with focus inside the demo) ←/→ or 1–8.
  Pick one by number; the winner replaces UnderlineTabs app-wide.
*/

type Tab = { value: string; label: string; short: string; icon: AnxIcon; count: number; metric: string; group: "Structure" | "Targeting" | "Insights" };

const TABS: Tab[] = [
  { value: "campaigns", label: "Campaigns", short: "Campaigns", icon: AnxCampaignManager, count: 45, metric: "$109K spend · 4.04 ROAS", group: "Structure" },
  { value: "ad-groups", label: "Ad Groups", short: "Ad groups", icon: AnxColumns, count: 120, metric: "$96K spend · 3.9 ROAS", group: "Structure" },
  { value: "product-ads", label: "Product Ads", short: "Ads", icon: AnxTag, count: 310, metric: "$88K spend · 3.7 ROAS", group: "Structure" },
  { value: "keywords", label: "Keyword Targeting", short: "Keywords", icon: AnxTargeting, count: 1284, metric: "$61K spend · 24.7% ACOS", group: "Targeting" },
  { value: "product-targeting", label: "Product Targeting", short: "Products", icon: AnxCatalog, count: 412, metric: "$27K spend · 22.1% ACOS", group: "Targeting" },
  { value: "search-terms", label: "Search Terms", short: "Terms", icon: AnxSearch, count: 3906, metric: "3,906 terms · 212 converting", group: "Insights" },
  { value: "page-type", label: "Page Type", short: "Page type", icon: AnxDashboard, count: 6, metric: "Top of search leads", group: "Insights" },
  { value: "platform", label: "Platform", short: "Platform", icon: AnxIntegrations, count: 4, metric: "Mobile 71% of clicks", group: "Insights" },
];
const GROUPS = ["Structure", "Targeting", "Insights"] as const;
const SINGULAR: Record<string, string> = {
  campaigns: "campaign", "ad-groups": "ad group", "product-ads": "product ad", keywords: "keyword", "product-targeting": "product target",
};
const fmt = (n: number) => n.toLocaleString();
const idx = (v: string) => TABS.findIndex((t) => t.value === v);

type DemoProps = { value: string; onChange: (v: string) => void };

/* ───────────── shared pieces ───────────── */

/** Where an element sits inside a container, kept fresh while things around it animate (labels unfurling etc.). */
function useRectIn(container: RefObject<HTMLElement>, target: () => HTMLElement | null | undefined, deps: unknown[]) {
  const [r, setR] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  useLayoutEffect(() => {
    let raf = 0;
    let until = performance.now() + 520;
    const tick = () => {
      const c = container.current;
      const el = target();
      if (c && el) {
        const a = c.getBoundingClientRect();
        const b = el.getBoundingClientRect();
        const n = { left: b.left - a.left, top: b.top - a.top, width: b.width, height: b.height };
        setR((p) => (p && Math.abs(p.left - n.left) < 0.5 && Math.abs(p.width - n.width) < 0.5 && Math.abs(p.top - n.top) < 0.5 && Math.abs(p.height - n.height) < 0.5 ? p : n));
      }
      if (performance.now() < until) raf = requestAnimationFrame(tick);
    };
    tick();
    const ro = new ResizeObserver(() => {
      until = performance.now() + 520;
      cancelAnimationFrame(raf);
      tick();
    });
    if (container.current) ro.observe(container.current);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return r;
}

/**
 * Two blobs under a gooey filter: a quick leader and a lazy follower. When the target moves they separate and the
 * filter stretches the gap into a liquid bridge — a teardrop that flows across and snaps back into one drop.
 */
function LiquidBlobs({ rect, className, radius = 999, follower = true }: { rect: { left: number; top: number; width: number; height: number } | null; className: string; radius?: number; follower?: boolean }) {
  const reduce = useReducedMotion();
  if (!rect) return null;
  const lead = reduce ? { duration: 0 } : { type: "spring" as const, stiffness: 520, damping: 38 };
  const lag = reduce ? { duration: 0 } : { type: "spring" as const, stiffness: 150, damping: 20 };
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0" style={{ filter: "url(#lab-goo)" }}>
      <motion.div
        className={cn("absolute", className)}
        style={{ borderRadius: radius }}
        initial={false}
        animate={{ x: rect.left, y: rect.top, width: rect.width, height: rect.height }}
        transition={lead}
      />
      {follower && (
        <motion.div
          className={cn("absolute", className)}
          style={{ borderRadius: radius }}
          initial={false}
          animate={{ x: rect.left + rect.width * 0.18, y: rect.top + rect.height * 0.12, width: rect.width * 0.64, height: rect.height * 0.76 }}
          transition={lag}
        />
      )}
    </div>
  );
}

/** Close on outside press or Escape. */
function useDismiss(open: boolean, ref: RefObject<HTMLElement>, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && close();
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open, ref, close]);
}

/** A liquid menu that drips out of its trigger: grows from a drop at the top edge into the panel. */
function DripMenu({ open, children, className, align = "left" }: { open: boolean; children: ReactNode; className?: string; align?: "left" | "right" | "center" }) {
  const reduce = useReducedMotion();
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="menu"
          className={cn(
            "absolute top-full z-40 mt-1.5 overflow-hidden bg-card p-1 shadow-[0_18px_40px_-18px_rgb(16_20_60/0.4),0_2px_6px_-2px_rgb(16_20_60/0.12)] ring-1 ring-border",
            align === "left" && "left-0 origin-top-left",
            align === "right" && "right-0 origin-top-right",
            align === "center" && "left-1/2 origin-top -translate-x-1/2",
            className,
          )}
          initial={reduce ? { opacity: 0 } : { opacity: 0, clipPath: "inset(0 75% 92% 0 round 999px)", borderRadius: 999 }}
          animate={reduce ? { opacity: 1 } : { opacity: 1, clipPath: "inset(0 0% 0% 0 round 12px)", borderRadius: 12 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, clipPath: "inset(0 75% 92% 0 round 999px)", borderRadius: 999 }}
          transition={{ duration: 0.32, ease: [0.65, 0, 0.35, 1] }}
        >
          <motion.div initial="h" animate="s" variants={{ s: { transition: { staggerChildren: 0.03, delayChildren: 0.08 } } }}>{children}</motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
const itemV: Variants = { h: { opacity: 0, y: -4 }, s: { opacity: 1, y: 0, transition: { duration: 0.2, ease: [0.65, 0, 0.35, 1] } } };

function MenuItem({ tab, active, onPick }: { tab: Tab; active: boolean; onPick: () => void }) {
  const Icon = tab.icon;
  return (
    <motion.button
      variants={itemV}
      role="menuitemradio"
      aria-checked={active}
      onClick={onPick}
      className={cn(
        "flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors duration-press",
        active ? "bg-tint text-primary-text" : "text-foreground hover:bg-hover",
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0 opacity-80" />
      <span className="flex-1 truncate">{tab.label}</span>
      <span className="tabular-nums text-2xs text-muted-foreground">{fmt(tab.count)}</span>
    </motion.button>
  );
}

/** The table card every demo sits on: toolbar (Create far left, tools right) and a few rows that change with the view. */
function MockCard({ value, toolbarLeft, header, side, className, children }: { value: string; toolbarLeft?: ReactNode; header?: ReactNode; side?: ReactNode; className?: string; children?: ReactNode }) {
  const tab = TABS[idx(value)];
  const noun = SINGULAR[value];
  return (
    <div className={cn("relative rounded-lg border border-border bg-card", className)}>
      {children}
      {header}
      <div className="flex">
        {side}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 border-b border-border px-3 py-2">
            {noun && (
              <span className="inline-flex h-7 items-center gap-1.5 rounded-md bg-primary px-2.5 text-xs font-medium text-primary-foreground">
                <AnxPlus className="h-3 w-3" /> Create {noun}
              </span>
            )}
            {toolbarLeft}
            <span className="ml-auto inline-flex items-center gap-0.5 rounded-md bg-muted p-0.5 text-2xs text-muted-foreground">
              {[AnxEdit, AnxDelta, AnxSort, AnxFilter, AnxColumns, AnxExport].map((I, i) => (
                <span key={i} className="flex h-6 w-6 items-center justify-center"><I className="h-3 w-3" /></span>
              ))}
            </span>
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={value}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18, ease: [0.65, 0, 0.35, 1] }}
            >
              <div className="grid grid-cols-[1fr_90px_90px_70px] border-b border-border px-3 py-1.5 text-2xs font-medium uppercase tracking-wider text-muted-foreground">
                <span>{tab.label}</span><span className="text-right">Spend</span><span className="text-right">Sales</span><span className="text-right">ROAS</span>
              </div>
              {[0, 1, 2].map((r) => (
                <div key={r} className="grid grid-cols-[1fr_90px_90px_70px] border-b border-border/60 px-3 py-2 text-xs last:border-0">
                  <span className="truncate text-primary-text">{tab.short} · {["Brand Awareness", "Summer Sale", "Holiday Specials"][r]}</span>
                  <span className="text-right tabular-nums">${[2847, 1523, 8756][r].toLocaleString()}</span>
                  <span className="text-right tabular-nums">${[12453, 5678, 34521][r].toLocaleString()}</span>
                  <span className="text-right tabular-nums">{["4.37", "3.73", "3.94"][r]}</span>
                </div>
              ))}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

/* ───────────── 1 · Liquid lens rail ───────────── */
function LensRail({ value, onChange }: DemoProps) {
  const rail = useRef<HTMLDivElement>(null);
  const btns = useRef<Record<string, HTMLButtonElement | null>>({});
  const [open, setOpen] = useState(false);
  const [peek, setPeek] = useState<string | null>(null);
  const timer = useRef<number>();
  const rect = useRectIn(rail, () => btns.current[value], [value, open]);
  return (
    <div className="space-y-3">
      <div className="relative inline-block">
        <div
          ref={rail}
          role="tablist"
          aria-label="Views"
          onPointerEnter={() => setOpen(true)}
          onPointerLeave={() => { setOpen(false); setPeek(null); window.clearTimeout(timer.current); }}
          className="relative flex items-center gap-0.5 rounded-full bg-muted p-1"
        >
          <LiquidBlobs rect={rect} className="bg-card shadow-sm" />
          {TABS.map((t, i) => {
            const active = t.value === value;
            const Icon = t.icon;
            const showLabel = active || open;
            return (
              <div key={t.value} className="relative flex items-center">
                {i > 0 && TABS[i - 1].group !== t.group && <span aria-hidden className="mx-1 h-4 w-px bg-border" />}
                <button
                  ref={(el) => (btns.current[t.value] = el)}
                  role="tab"
                  aria-selected={active}
                  aria-label={`${t.label}, ${fmt(t.count)}`}
                  onClick={() => onChange(t.value)}
                  onPointerEnter={() => { window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setPeek(t.value), 380); }}
                  onPointerLeave={() => { window.clearTimeout(timer.current); setPeek(null); }}
                  className={cn(
                    "relative z-10 flex h-7 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium transition-colors duration-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className={cn("h-3.5 w-3.5 shrink-0", active && "text-primary-text")} />
                  <span
                    className="overflow-hidden whitespace-nowrap transition-[max-width,opacity] duration-300 ease-ui"
                    style={{ maxWidth: showLabel ? 160 : 0, opacity: showLabel ? 1 : 0 }}
                  >
                    {t.label}
                  </span>
                  <span className={cn("tabular-nums text-2xs", active ? "text-primary-text" : "text-faint")}>
                    {active ? <RollingNumber value={t.count} /> : t.count > 999 ? `${Math.round(t.count / 100) / 10}k` : t.count}
                  </span>
                </button>
                <AnimatePresence>
                  {peek === t.value && !active && (
                    <motion.div
                      initial={{ opacity: 0, y: 4, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 4, scale: 0.96 }}
                      transition={{ duration: 0.18, ease: [0.65, 0, 0.35, 1] }}
                      className="pointer-events-none absolute bottom-full left-1/2 z-40 mb-2 w-48 -translate-x-1/2 rounded-lg bg-card p-2.5 text-xs shadow-[0_14px_30px_-14px_rgb(16_20_60/0.4)] ring-1 ring-border"
                    >
                      <div className="flex items-baseline justify-between"><span className="font-medium">{t.label}</span><span className="tabular-nums text-muted-foreground">{fmt(t.count)}</span></div>
                      <div className="mt-0.5 text-2xs text-muted-foreground">{t.metric}</div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
      <MockCard value={value} />
    </div>
  );
}

/* ───────────── 2 · Grouped level dial ───────────── */
function GroupedDial({ value, onChange }: DemoProps) {
  const [open, setOpen] = useState<string | null>(null);
  const [last, setLast] = useState<Record<string, string>>({ Structure: "campaigns", Targeting: "keywords", Insights: "search-terms" });
  const wrap = useRef<HTMLDivElement>(null);
  const btns = useRef<Record<string, HTMLButtonElement | null>>({});
  const activeGroup = TABS[idx(value)].group;
  useEffect(() => setLast((p) => ({ ...p, [activeGroup]: value })), [value, activeGroup]);
  useDismiss(!!open, wrap, () => setOpen(null));
  const rect = useRectIn(wrap, () => btns.current[activeGroup], [value]);
  return (
    <div className="space-y-3">
      <div ref={wrap} role="tablist" className="relative inline-flex items-center gap-1 rounded-xl bg-muted p-1">
        <LiquidBlobs rect={rect} className="bg-card shadow-sm" radius={9} />
        {GROUPS.map((g) => {
          const member = TABS[idx(last[g])];
          const active = g === activeGroup;
          const Icon = member.icon;
          return (
            <div key={g} className="relative">
              <button
                ref={(el) => (btns.current[g] = el)}
                role="tab"
                aria-selected={active}
                aria-haspopup="menu"
                aria-expanded={open === g}
                onClick={() => setOpen(open === g ? null : g)}
                className="relative z-10 flex h-10 items-center gap-2 rounded-lg px-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Icon className={cn("h-4 w-4", active ? "text-primary-text" : "text-muted-foreground")} />
                <span className="flex flex-col leading-tight">
                  <span className="text-2xs uppercase tracking-wider text-muted-foreground">{g}</span>
                  <span className={cn("text-xs font-medium", active ? "text-foreground" : "text-muted-foreground")}>
                    {member.label} <span className="tabular-nums text-2xs text-faint">{fmt(member.count)}</span>
                  </span>
                </span>
                <AnxChevronDown className={cn("h-3 w-3 text-muted-foreground transition-transform duration-press", open === g && "rotate-180")} />
              </button>
              <DripMenu open={open === g} className="w-56">
                {TABS.filter((t) => t.group === g).map((t) => (
                  <MenuItem key={t.value} tab={t} active={t.value === value} onPick={() => { onChange(t.value); setOpen(null); }} />
                ))}
              </DripMenu>
            </div>
          );
        })}
      </div>
      <MockCard value={value} />
    </div>
  );
}

/* ───────────── 3 · Title switcher ───────────── */
function TitleSwitcher({ value, onChange }: DemoProps) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const wrap = useRef<HTMLDivElement>(null);
  useDismiss(open, wrap, () => setOpen(false));
  const tab = TABS[idx(value)];
  const list = TABS.filter((t) => t.label.toLowerCase().includes(q.toLowerCase()));
  const reduce = useReducedMotion();
  return (
    <MockCard
      value={value}
      header={
        <div ref={wrap} className="relative flex items-center gap-3 border-b border-border px-3 py-2.5">
          <button
            onClick={() => { setOpen((o) => !o); setQ(""); }}
            aria-haspopup="dialog"
            aria-expanded={open}
            className="group flex items-baseline gap-2 rounded-md px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span key={value} initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -10, opacity: 0 }} transition={{ duration: 0.22, ease: [0.65, 0, 0.35, 1] }} className="text-base font-semibold">
                {tab.label}
              </motion.span>
            </AnimatePresence>
            <span className="tabular-nums text-xs text-muted-foreground"><RollingNumber value={tab.count} /></span>
            <AnxChevronDown className={cn("h-3.5 w-3.5 self-center text-muted-foreground transition-transform duration-press group-hover:text-foreground", open && "rotate-180")} />
          </button>
          <div className="flex items-center gap-1.5" aria-label="Views">
            {TABS.map((t) => (
              <button
                key={t.value}
                title={t.label}
                aria-label={t.label}
                onClick={() => onChange(t.value)}
                className="group/dot relative flex h-4 items-center justify-center focus-visible:outline-none"
              >
                <motion.span
                  className={cn("block h-1.5 rounded-full", t.value === value ? "bg-primary" : "bg-border group-hover/dot:bg-muted-foreground")}
                  initial={false}
                  animate={{ width: t.value === value ? 16 : 6 }}
                  transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 500, damping: 32 }}
                />
              </button>
            ))}
          </div>
          <AnimatePresence>
            {open && (
              <motion.div
                role="dialog"
                aria-label="Switch view"
                className="absolute left-2 top-full z-40 mt-1 w-[440px] bg-card p-2 shadow-[0_22px_50px_-20px_rgb(16_20_60/0.45)] ring-1 ring-border"
                initial={reduce ? { opacity: 0 } : { opacity: 0, clipPath: "circle(0px at 60px 0px)", borderRadius: 14 }}
                animate={reduce ? { opacity: 1 } : { opacity: 1, clipPath: "circle(640px at 60px 0px)" }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, clipPath: "circle(0px at 60px 0px)" }}
                transition={{ duration: 0.36, ease: [0.65, 0, 0.35, 1] }}
              >
                <input
                  autoFocus
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && list[0]) { onChange(list[0].value); setOpen(false); } }}
                  placeholder="Jump to a view…"
                  aria-label="Filter views"
                  className="mb-2 h-8 w-full rounded-md bg-muted px-2.5 text-xs outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-primary/15"
                />
                {GROUPS.map((g) => {
                  const items = list.filter((t) => t.group === g);
                  if (!items.length) return null;
                  return (
                    <div key={g} className="mb-1">
                      <div className="px-2 pb-1 pt-1.5 text-2xs uppercase tracking-wider text-muted-foreground">{g}</div>
                      <div className="grid grid-cols-2 gap-1">
                        {items.map((t) => {
                          const Icon = t.icon;
                          return (
                            <button
                              key={t.value}
                              onClick={() => { onChange(t.value); setOpen(false); }}
                              className={cn("flex items-start gap-2 rounded-lg p-2 text-left transition-colors duration-press", t.value === value ? "bg-tint" : "hover:bg-hover")}
                            >
                              <Icon className={cn("mt-0.5 h-3.5 w-3.5", t.value === value ? "text-primary-text" : "text-muted-foreground")} />
                              <span className="min-w-0">
                                <span className="flex items-baseline gap-1.5 text-xs font-medium">{t.label}<span className="tabular-nums text-2xs text-faint">{fmt(t.count)}</span></span>
                                <span className="block truncate text-2xs text-muted-foreground">{t.metric}</span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      }
    />
  );
}

/* ───────────── 4 · Ink-drop underline + overflow bubble ───────────── */
function InkDrop({ value, onChange }: DemoProps) {
  const VISIBLE = 4;
  const row = useRef<HTMLDivElement>(null);
  const btns = useRef<Record<string, HTMLButtonElement | null>>({});
  const [open, setOpen] = useState(false);
  const more = useRef<HTMLDivElement>(null);
  useDismiss(open, more, () => setOpen(false));
  const ai = idx(value);
  // the active view always shows: if it lives in the overflow, it takes the last visible slot
  const shown = ai < VISIBLE ? TABS.slice(0, VISIBLE) : [...TABS.slice(0, VISIBLE - 1), TABS[ai]];
  const hidden = TABS.filter((t) => !shown.includes(t));
  const r = useRectIn(row, () => btns.current[value], [value]);
  const drop = r ? { left: r.left + 8, top: r.top + r.height - 3, width: r.width - 16, height: 6 } : null;
  return (
    <div className="space-y-3">
      <div ref={row} role="tablist" className="relative flex items-end gap-4 pb-2">
        <LiquidBlobs rect={drop} className="bg-primary" />
        {shown.map((t) => (
          <motion.button
            layout="position"
            key={t.value}
            ref={(el) => (btns.current[t.value] = el)}
            role="tab"
            aria-selected={t.value === value}
            onClick={() => onChange(t.value)}
            className={cn(
              "relative z-10 pb-2 text-sm transition-colors duration-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              t.value === value ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </motion.button>
        ))}
        <div ref={more} className="relative pb-1.5">
          <button
            onClick={() => setOpen((o) => !o)}
            aria-haspopup="menu"
            aria-expanded={open}
            aria-label={`${hidden.length} more views`}
            className="flex h-6 items-center gap-1 rounded-full bg-muted px-2 text-2xs font-medium text-muted-foreground transition-colors duration-press hover:bg-hover hover:text-foreground"
          >
            +{hidden.length}
            <span className="flex -space-x-1">
              {hidden.slice(0, 3).map((t) => { const I = t.icon; return <I key={t.value} className="h-3 w-3 rounded-full bg-muted" />; })}
            </span>
          </button>
          <DripMenu open={open} className="w-56">
            {hidden.map((t) => <MenuItem key={t.value} tab={t} active={false} onPick={() => { onChange(t.value); setOpen(false); }} />)}
          </DripMenu>
        </div>
      </div>
      <MockCard value={value} />
    </div>
  );
}

/* ───────────── 5 · Hierarchy path ───────────── */
function HierarchyPath({ value, onChange }: DemoProps) {
  const reduce = useReducedMotion();
  const [hoverBranch, setHoverBranch] = useState<string | null>(null);
  const Node = ({ t, label }: { t: Tab; label: boolean }) => {
    const active = t.value === value;
    return (
      <button
        role="tab"
        aria-selected={active}
        aria-label={t.label}
        onClick={() => onChange(t.value)}
        className="group relative flex flex-col items-center gap-1 focus-visible:outline-none"
      >
        <span className="relative flex h-5 w-5 items-center justify-center">
          <span className={cn("h-2.5 w-2.5 rounded-full border-2 transition-colors duration-press", active ? "border-primary" : "border-border bg-card group-hover:border-muted-foreground")} />
          {active && (
            <motion.span
              layoutId="path-knob"
              transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 26 }}
              className="absolute inset-0 rounded-full bg-primary shadow-[0_0_0_4px_hsl(var(--primary)/0.15)]"
            />
          )}
        </span>
        <span
          className={cn(
            "whitespace-nowrap text-2xs transition-opacity duration-press",
            active ? "font-medium text-foreground" : "text-muted-foreground",
            !label && !active && "opacity-0 group-hover:opacity-100",
          )}
        >
          {t.short} <span className="tabular-nums text-faint">{fmt(t.count)}</span>
        </span>
      </button>
    );
  };
  const structure = TABS.filter((t) => t.group === "Structure");
  return (
    <div className="space-y-3">
      <div className="inline-flex items-start gap-8 rounded-xl bg-muted px-5 pb-2 pt-3">
        {/* the main line: the account's structure, top → bottom level */}
        <div className="relative flex items-start gap-10">
          <span aria-hidden className="absolute left-2.5 right-2.5 top-2.5 h-px bg-border" />
          {structure.map((t) => <Node key={t.value} t={t} label />)}
        </div>
        {(["Targeting", "Insights"] as const).map((g) => (
          <div
            key={g}
            onPointerEnter={() => setHoverBranch(g)}
            onPointerLeave={() => setHoverBranch(null)}
            className="relative flex flex-col"
          >
            <span className="mb-1 flex items-center gap-1 text-2xs uppercase tracking-wider text-muted-foreground">
              <span aria-hidden className="h-px w-4 bg-border" /> {g}
            </span>
            <div className="relative flex items-start gap-6">
              <span aria-hidden className="absolute left-2.5 right-2.5 top-2.5 h-px border-t border-dashed border-border" />
              {TABS.filter((t) => t.group === g).map((t) => <Node key={t.value} t={t} label={hoverBranch === g} />)}
            </div>
          </div>
        ))}
      </div>
      <MockCard value={value} />
    </div>
  );
}

/* ───────────── 6 · Folder deck ───────────── */
function FolderDeck({ value, onChange }: DemoProps) {
  const [fan, setFan] = useState(false);
  const reduce = useReducedMotion();
  const ai = idx(value);
  return (
    <div className="pt-2">
      <div
        role="tablist"
        onPointerEnter={() => setFan(true)}
        onPointerLeave={() => setFan(false)}
        onFocus={() => setFan(true)}
        onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setFan(false)}
        className="relative z-10 -mb-px h-9"
      >
        {TABS.map((t, i) => {
          const active = i === ai;
          const Icon = t.icon;
          // stacked: tucked behind each other; fanned: laid out side by side
          const x = fan ? i * 132 : active ? 0 : 140 + i * 16;
          return (
            <motion.button
              key={t.value}
              role="tab"
              aria-selected={active}
              onClick={() => onChange(t.value)}
              initial={false}
              animate={{ x, y: active ? 0 : fan ? 2 : 4, rotate: fan || active ? 0 : (i - ai) * 0.6 }}
              transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 360, damping: 30 }}
              style={{ zIndex: active ? 20 : 10 - Math.abs(i - ai) }}
              className={cn(
                "absolute left-0 top-0 flex h-9 w-[128px] items-center gap-1.5 rounded-t-lg border border-b-0 px-2.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active ? "border-border bg-card font-medium text-foreground" : "border-border/70 bg-muted text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className={cn("h-3.5 w-3.5 shrink-0", active && "text-primary-text")} />
              <span className={cn("truncate transition-opacity duration-press", !active && !fan && "opacity-0")}>{t.short}</span>
              <span className={cn("ml-auto tabular-nums text-2xs text-faint", !active && !fan && "opacity-0")}>{t.count > 999 ? `${Math.round(t.count / 100) / 10}k` : t.count}</span>
            </motion.button>
          );
        })}
      </div>
      <MockCard value={value} className="rounded-tl-none" />
    </div>
  );
}

/* ───────────── 7 · Magnify dock ───────────── */
function DockIcon({ t, mouseX, active, onPick, setRef }: { t: Tab; mouseX: MotionValue<number>; active: boolean; onPick: () => void; setRef: (el: HTMLButtonElement | null) => void }) {
  const ref = useRef<HTMLButtonElement | null>(null);
  const reduce = useReducedMotion();
  const dist = useTransform(mouseX, (x) => {
    const r = ref.current?.getBoundingClientRect();
    return r ? x - (r.left + r.width / 2) : 999;
  });
  const sizeT = useTransform(dist, [-110, 0, 110], [32, reduce ? 32 : 50, 32]);
  const size = useSpring(sizeT, { stiffness: 400, damping: 28 });
  const [hover, setHover] = useState(false);
  const Icon = t.icon;
  return (
    <motion.button
      ref={(el) => { ref.current = el; setRef(el); }}
      role="tab"
      aria-selected={active}
      aria-label={`${t.label}, ${fmt(t.count)}`}
      onClick={onPick}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      style={{ width: size, height: size }}
      className="relative z-10 flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Icon className={cn("h-[45%] w-[45%]", active ? "text-primary-text" : "text-muted-foreground")} />
      <AnimatePresence>
        {hover && (
          <motion.span
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.14 }}
            className="pointer-events-none absolute bottom-full mb-1.5 whitespace-nowrap rounded-md bg-foreground px-2 py-0.5 text-2xs font-medium text-background"
          >
            {t.label} · {fmt(t.count)}
          </motion.span>
        )}
      </AnimatePresence>
      {active && <span className="absolute -bottom-1 h-1 w-1 rounded-full bg-primary" />}
    </motion.button>
  );
}
function MagnifyDock({ value, onChange }: DemoProps) {
  const mouseX = useMotionValue(Infinity);
  const dock = useRef<HTMLDivElement>(null);
  const btns = useRef<Record<string, HTMLButtonElement | null>>({});
  const [tick, setTick] = useState(0);
  const r = useRectIn(dock, () => btns.current[value], [value, tick]);
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <div
          ref={dock}
          role="tablist"
          onPointerMove={(e) => { mouseX.set(e.clientX); setTick((n) => (n + 1) % 1000); }}
          onPointerLeave={() => { mouseX.set(Infinity); setTick((n) => n + 1); }}
          className="relative flex h-14 items-end gap-1 rounded-2xl bg-muted px-2 pb-2"
        >
          <LiquidBlobs rect={r} className="bg-card shadow-sm" />
          {TABS.map((t) => (
            <DockIcon key={t.value} t={t} mouseX={mouseX} active={t.value === value} onPick={() => onChange(t.value)} setRef={(el) => (btns.current[t.value] = el)} />
          ))}
        </div>
        <div className="text-sm"><span className="font-medium">{TABS[idx(value)].label}</span> <span className="tabular-nums text-muted-foreground">{fmt(TABS[idx(value)].count)}</span></div>
      </div>
      <MockCard value={value} />
    </div>
  );
}

/* ───────────── 8 · Scroll roller ───────────── */
function ScrollRoller({ value, onChange }: DemoProps) {
  const ai = idx(value);
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const last = useRef(0);
  useDismiss(open, wrap, () => setOpen(false));
  const reduce = useReducedMotion();
  const ROW = 22;
  const go = (d: number) => onChange(TABS[(ai + d + TABS.length) % TABS.length].value);
  return (
    <MockCard
      value={value}
      toolbarLeft={
        <div ref={wrap} className="relative flex items-center gap-1.5">
          <span className="text-2xs uppercase tracking-wider text-muted-foreground">View</span>
          <div
            role="listbox"
            aria-label="View (scroll to change)"
            tabIndex={0}
            onWheel={(e) => {
              const now = Date.now();
              if (now - last.current < 160) return;
              last.current = now;
              go(e.deltaY > 0 ? 1 : -1);
            }}
            onClick={() => setOpen((o) => !o)}
            className="relative h-[66px] w-44 cursor-ns-resize overflow-hidden rounded-md bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            style={{ maskImage: "linear-gradient(transparent, #000 30%, #000 70%, transparent)", WebkitMaskImage: "linear-gradient(transparent, #000 30%, #000 70%, transparent)" }}
          >
            <span aria-hidden className="absolute inset-x-1 top-1/2 h-[22px] -translate-y-1/2 rounded bg-card shadow-sm" />
            <motion.div
              drag="y"
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={0.6}
              onDragEnd={(_, info) => { if (Math.abs(info.offset.y) > 10) go(info.offset.y < 0 ? 1 : -1); }}
              initial={false}
              animate={{ y: 22 - ai * ROW }}
              transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 32 }}
              className="relative"
            >
              {TABS.map((t, i) => (
                <div key={t.value} role="option" aria-selected={i === ai} className={cn("flex h-[22px] items-center justify-between px-2.5 text-xs transition-colors duration-press", i === ai ? "font-medium text-foreground" : "text-muted-foreground")}>
                  <span>{t.label}</span>
                  <span className="tabular-nums text-2xs text-faint">{fmt(t.count)}</span>
                </div>
              ))}
            </motion.div>
          </div>
          <DripMenu open={open} className="w-56">
            {TABS.map((t) => <MenuItem key={t.value} tab={t} active={t.value === value} onPick={() => { onChange(t.value); setOpen(false); }} />)}
          </DripMenu>
        </div>
      }
    />
  );
}

/* ───────────── 9 · Command lens ───────────── */
function CommandLens({ value, onChange }: DemoProps) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hi, setHi] = useState(0);
  const [recent, setRecent] = useState<string[]>(["ad-groups", "keywords", "search-terms"]);
  const wrap = useRef<HTMLDivElement>(null);
  useDismiss(open, wrap, () => setOpen(false));
  const reduce = useReducedMotion();
  const pick = (v: string) => {
    if (v !== value) setRecent((r) => [value, ...r.filter((x) => x !== value && x !== v)].slice(0, 3));
    onChange(v);
    setOpen(false);
    setQ("");
  };
  // fuzzy: every typed letter appears in order
  const list = useMemo(() => {
    const s = q.toLowerCase().replace(/\s/g, "");
    return TABS.filter((t) => {
      let k = 0;
      for (const ch of t.label.toLowerCase()) if (ch === s[k]) k++;
      return k === s.length;
    });
  }, [q]);
  const tab = TABS[idx(value)];
  return (
    <MockCard
      value={value}
      toolbarLeft={
        <div className="flex items-center gap-1.5">
          <div ref={wrap} className="relative">
            <motion.div
              layout
              transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 34 }}
              className={cn("flex h-7 items-center gap-1.5 overflow-hidden rounded-full px-2.5 text-xs", open ? "w-64 bg-card ring-2 ring-primary/20" : "bg-muted")}
            >
              {open ? (
                <input
                  autoFocus
                  value={q}
                  onChange={(e) => { setQ(e.target.value); setHi(0); }}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown") { e.preventDefault(); e.stopPropagation(); setHi((h) => Math.min(h + 1, list.length - 1)); }
                    if (e.key === "ArrowUp") { e.preventDefault(); e.stopPropagation(); setHi((h) => Math.max(h - 1, 0)); }
                    if (e.key === "ArrowLeft" || e.key === "ArrowRight" || /^[1-8]$/.test(e.key)) e.stopPropagation();
                    if (e.key === "Enter" && list[hi]) pick(list[hi].value);
                  }}
                  placeholder={`Type a view… (${tab.label})`}
                  aria-label="Find a view"
                  className="w-full bg-transparent outline-none placeholder:text-muted-foreground"
                />
              ) : (
                <button onClick={() => setOpen(true)} className="flex items-center gap-1.5 focus-visible:outline-none">
                  <span className="text-muted-foreground">View</span>
                  <span className="font-medium">{tab.label}</span>
                  <span className="tabular-nums text-2xs text-faint">{fmt(tab.count)}</span>
                  <kbd className="rounded border border-border px-1 text-[10px] text-muted-foreground">V</kbd>
                </button>
              )}
            </motion.div>
            <DripMenu open={open} className="w-64">
              {list.length ? list.map((t, i) => (
                <div key={t.value} onPointerEnter={() => setHi(i)} className={cn("rounded-md", i === hi && "ring-1 ring-primary/30")}>
                  <MenuItem tab={t} active={t.value === value} onPick={() => pick(t.value)} />
                </div>
              )) : <div className="px-2.5 py-2 text-xs text-muted-foreground">No view matches “{q}”</div>}
            </DripMenu>
          </div>
          <AnimatePresence initial={false}>
            {recent.filter((v) => v !== value).map((v) => {
              const t = TABS[idx(v)];
              const I = t.icon;
              return (
                <motion.button
                  key={v}
                  layout
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ duration: 0.2, ease: [0.65, 0, 0.35, 1] }}
                  onClick={() => pick(v)}
                  title={`Back to ${t.label}`}
                  className="flex h-6 items-center gap-1 rounded-full border border-border px-2 text-2xs text-muted-foreground transition-colors duration-press hover:bg-hover hover:text-foreground"
                >
                  <I className="h-3 w-3" /> {t.short}
                </motion.button>
              );
            })}
          </AnimatePresence>
        </div>
      }
    />
  );
}

/* ───────────── 10 · Edge rail ───────────── */
function EdgeRail({ value, onChange }: DemoProps) {
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();
  const rail = useRef<HTMLDivElement>(null);
  const btns = useRef<Record<string, HTMLButtonElement | null>>({});
  const r = useRectIn(rail, () => btns.current[value], [value, open]);
  return (
    <MockCard
      value={value}
      side={
        <div className="relative w-11 shrink-0 border-r border-border">
          <motion.div
            ref={rail}
            role="tablist"
            aria-orientation="vertical"
            onPointerEnter={() => setOpen(true)}
            onPointerLeave={() => setOpen(false)}
            onFocus={() => setOpen(true)}
            onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOpen(false)}
            initial={false}
            animate={{ width: open ? 208 : 44 }}
            transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 36 }}
            className={cn("absolute inset-y-0 left-0 z-30 flex flex-col gap-0.5 overflow-hidden rounded-l-lg bg-card p-1.5", open && "shadow-[12px_0_30px_-18px_rgb(16_20_60/0.4)] ring-1 ring-border")}
          >
            <LiquidBlobs rect={r} className="bg-tint" radius={8} />
            {TABS.map((t, i) => {
              const active = t.value === value;
              const Icon = t.icon;
              return (
                <div key={t.value}>
                  {i > 0 && TABS[i - 1].group !== t.group && <span aria-hidden className="mx-1.5 my-1 block h-px bg-border" />}
                  <button
                    ref={(el) => (btns.current[t.value] = el)}
                    role="tab"
                    aria-selected={active}
                    aria-label={t.label}
                    onClick={() => onChange(t.value)}
                    className={cn("relative z-10 flex h-7 w-full items-center gap-2.5 rounded-md px-[7px] text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", active ? "text-primary-text" : "text-muted-foreground hover:text-foreground")}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="flex-1 truncate text-left">{t.label}</span>
                    <span className="tabular-nums text-2xs text-faint">{fmt(t.count)}</span>
                  </button>
                </div>
              );
            })}
          </motion.div>
        </div>
      }
    />
  );
}

/* ───────────── page ───────────── */

const DEMOS: { name: string; idea: string; how: string; C: (p: DemoProps) => JSX.Element }[] = [
  { name: "Liquid lens rail", idea: "Only the current view is spelled out; the rest are icons with counts. The active pill flows to the next tab like a drop.", how: "Hover the rail to unfurl every label · rest on an icon to peek its numbers", C: LensRail },
  { name: "Grouped level dial", idea: "Eight views fold into three groups — Structure, Targeting, Insights. Each chip remembers its last view.", how: "Click a group to drip out its views", C: GroupedDial },
  { name: "Title switcher", idea: "The card's title is the view. A dot strip says how many there are; a palette shows them all with numbers.", how: "Click the title (type to jump) · click a dot", C: TitleSwitcher },
  { name: "Ink-drop underline + overflow bubble", idea: "Familiar tabs, but only four on the face. The underline is a drop that stretches across; the rest wait in a bubble.", how: "Click +4 to drip out the others", C: InkDrop },
  { name: "Hierarchy path", idea: "Views as the account's shape: Campaigns › Ad groups › Ads on a track, Targeting and Insights as branches.", how: "Hover a branch to read its stops · click a node", C: HierarchyPath },
  { name: "Folder deck", idea: "Views are folders tucked behind the table; the open one is part of the card.", how: "Hover the deck to fan the folders out", C: FolderDeck },
  { name: "Magnify dock", idea: "An icon dock that swells under the pointer and names what's under it; a liquid bubble marks the current view.", how: "Sweep across the dock", C: MagnifyDock },
  { name: "Scroll roller", idea: "A small roller in the toolbar: you see the views either side of the current one, nothing more.", how: "Scroll or drag the roller · click it for the full list", C: ScrollRoller },
  { name: "Command lens", idea: "One chip names the view; type to jump anywhere. Your last three views ride along as quick chips.", how: "Click the chip and type (try “kt” or “srch”) · ↑/↓ + Enter", C: CommandLens },
  { name: "Edge rail", idea: "Views live on the table's left edge as icons; a drawer slides out with names and counts.", how: "Hover the rail", C: EdgeRail },
];

function Demo({ n, name, idea, how, C }: { n: number; name: string; idea: string; how: string; C: (p: DemoProps) => JSX.Element }) {
  const [value, setValue] = useState("campaigns");
  const step = (d: number) => setValue((v) => TABS[(idx(v) + d + TABS.length) % TABS.length].value);
  return (
    <section
      id={`option-${n}`}
      tabIndex={-1}
      onKeyDown={(e) => {
        const t = e.target as HTMLElement;
        if (t.tagName === "INPUT") return;
        if (e.key === "ArrowRight") { e.preventDefault(); step(1); }
        else if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
        else if (/^[1-8]$/.test(e.key)) setValue(TABS[Number(e.key) - 1].value);
      }}
      className="scroll-mt-6 rounded-2xl border border-border bg-surface p-5 focus-within:ring-2 focus-within:ring-primary/15 focus:outline-none"
    >
      <header className="mb-4 flex items-start gap-3">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-tint text-xs font-semibold text-primary-text">{n}</span>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold">{name}</h2>
          <p className="prose-ui text-xs text-muted-foreground">{idea}</p>
          <p className="mt-1 text-2xs text-faint">{how} · click into the demo, then ←/→ or 1–8</p>
        </div>
      </header>
      <C value={value} onChange={setValue} />
    </section>
  );
}

export default function TabsLab() {
  return (
    <div className="min-h-screen bg-background px-6 py-8 text-foreground">
      <svg aria-hidden width="0" height="0" style={{ position: "absolute" }}>
        <defs>
          <filter id="lab-goo" x="-20%" y="-50%" width="140%" height="200%" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="blur" />
            <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" result="goo" />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="space-y-1">
          <h1 className="text-xl font-semibold">Tabs lab</h1>
          <p className="prose-ui text-sm text-muted-foreground">
            Ten ways to show Campaign Manager's eight views without putting all of them on the face. Every demo is live
            and uses the real views. Tell me the number you like (or a mix, e.g. "1 with the peek from 3").
          </p>
          <nav className="flex flex-wrap gap-1.5 pt-2" aria-label="Jump to option">
            {DEMOS.map((d, i) => (
              <a key={d.name} href={`#option-${i + 1}`} className="rounded-full bg-muted px-2.5 py-1 text-2xs text-muted-foreground transition-colors duration-press hover:bg-hover hover:text-foreground">
                {i + 1} · {d.name}
              </a>
            ))}
          </nav>
        </header>
        {DEMOS.map((d, i) => <Demo key={d.name} n={i + 1} {...d} />)}
      </div>
    </div>
  );
}

import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AnxColumns, AnxDelta, AnxEdit, AnxExport, AnxFilter, AnxPlus, AnxSort } from "@/components/icons";
import { cn } from "@/lib/utils";

/*
  Tabs lab 2: twenty calm ways to show Campaign Manager's eight views. The rules every demo keeps:
  - nothing moves or resizes under the pointer (labels reserve their bold width; hover changes colour only);
  - not a pill bar, not icons — real words, always all visible;
  - quiet by default (habitual users aren't shouted at), the current view clearly marked.
  Pick one by number; the winner replaces UnderlineTabs.
*/

type Tab = { value: string; label: string; count: number; group: "Structure" | "Targeting" | "Insights"; use: number };

const TABS: Tab[] = [
  { value: "campaigns", label: "Campaigns", count: 45, group: "Structure", use: 1 },
  { value: "ad-groups", label: "Ad Groups", count: 120, group: "Structure", use: 0.6 },
  { value: "product-ads", label: "Product Ads", count: 310, group: "Structure", use: 0.45 },
  { value: "keywords", label: "Keyword Targeting", count: 1284, group: "Targeting", use: 0.9 },
  { value: "product-targeting", label: "Product Targeting", count: 412, group: "Targeting", use: 0.5 },
  { value: "search-terms", label: "Search Terms", count: 3906, group: "Insights", use: 0.8 },
  { value: "page-type", label: "Page Type", count: 6, group: "Insights", use: 0.25 },
  { value: "platform", label: "Platform", count: 4, group: "Insights", use: 0.3 },
];
const GROUPS = ["Structure", "Targeting", "Insights"] as const;
const idx = (v: string) => TABS.findIndex((t) => t.value === v);
const fmt = (n: number) => n.toLocaleString();

type DemoProps = { value: string; onChange: (v: string) => void };

/* ───────────── shared pieces ───────────── */

/** A label that never changes size: an invisible bold copy holds the width, so becoming active (bold) shifts nothing. */
function Steady({ text, active, className }: { text: ReactNode; active?: boolean; className?: string }) {
  return (
    <span className={cn("inline-grid", className)}>
      <span aria-hidden className="invisible col-start-1 row-start-1 font-semibold">{text}</span>
      <span className={cn("col-start-1 row-start-1", active ? "font-semibold" : "font-normal")}>{text}</span>
    </span>
  );
}

/** A tab button: role, selection, focus ring; colour-only hover. */
function T({ tab, value, onChange, className, children, style }: { tab: Tab; value: string; onChange: (v: string) => void; className?: string; children: ReactNode; style?: React.CSSProperties }) {
  const active = tab.value === value;
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      tabIndex={active ? 0 : -1}
      onClick={() => onChange(tab.value)}
      style={style}
      className={cn("relative transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-surface", className)}
    >
      {children}
    </button>
  );
}

const quiet = "text-muted-foreground/70 hover:text-foreground";
const ink = "text-foreground";

/** The table card each demo sits above (or inside). */
function MockCard({ value, side, top, className }: { value: string; side?: ReactNode; top?: ReactNode; className?: string }) {
  const tab = TABS[idx(value)];
  return (
    <div className={cn("overflow-hidden rounded-lg border border-border bg-card", className)}>
      {top}
      <div className="flex">
        {side}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 border-b border-border px-3 py-2">
            <span className="inline-flex h-7 items-center gap-1.5 rounded-md bg-primary px-2.5 text-xs font-medium text-primary-foreground">
              <AnxPlus className="h-3 w-3" /> Create
            </span>
            <span className="ml-auto inline-flex items-center gap-0.5 text-muted-foreground">
              {[AnxEdit, AnxDelta, AnxSort, AnxFilter, AnxColumns, AnxExport].map((I, i) => (
                <span key={i} className="flex h-6 w-6 items-center justify-center"><I className="h-3.5 w-3.5" /></span>
              ))}
            </span>
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={value} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.14 }}>
              <div className="grid grid-cols-[1fr_90px_90px_70px] border-b border-border px-3 py-1.5 text-2xs font-medium uppercase tracking-wider text-muted-foreground">
                <span>{tab.label}</span><span className="text-right">Spend</span><span className="text-right">Sales</span><span className="text-right">ROAS</span>
              </div>
              {[0, 1, 2].map((r) => (
                <div key={r} className="grid grid-cols-[1fr_90px_90px_70px] border-b border-border/60 px-3 py-2 text-xs last:border-0">
                  <span className="truncate text-primary-text">{tab.label} · {["Brand Awareness", "Summer Sale", "Holiday Specials"][r]}</span>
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

function Strip({ children, className }: { children: ReactNode; className?: string }) {
  return <div role="tablist" aria-label="Table views" data-strip className={cn("flex flex-wrap items-end", className)}>{children}</div>;
}

const glide = { type: "spring" as const, stiffness: 520, damping: 40 };

/* ───────────── 1 · Quiet underline ───────────── */
function QuietUnderline({ value, onChange }: DemoProps) {
  const reduce = useReducedMotion();
  return (
    <div className="space-y-3">
      <Strip className="gap-5 border-b border-border">
        {TABS.map((t) => (
          <T key={t.value} tab={t} value={value} onChange={onChange} className={cn("pb-2 text-[13px]", t.value === value ? ink : quiet)}>
            <Steady text={t.label} active={t.value === value} />
            {t.value === value && <motion.span layoutId="u1" transition={reduce ? { duration: 0 } : glide} className="absolute -bottom-px left-0 right-0 h-[2px] rounded-full bg-primary" />}
          </T>
        ))}
      </Strip>
      <MockCard value={value} />
    </div>
  );
}

/* ───────────── 2 · Distance fade ───────────── */
function DistanceFade({ value, onChange }: DemoProps) {
  const reduce = useReducedMotion();
  const at = idx(value);
  return (
    <div className="space-y-3">
      <Strip className="gap-5 border-b border-border">
        {TABS.map((t, i) => {
          const d = Math.abs(i - at);
          const op = d === 0 ? 1 : Math.max(0.32, 0.78 - d * 0.12);
          return (
            <T key={t.value} tab={t} value={value} onChange={onChange} className="group pb-2 text-[13px] text-foreground">
              <span className="transition-opacity duration-200 group-hover:!opacity-100" style={{ opacity: op }}>
                <Steady text={t.label} active={d === 0} />
              </span>
              {d === 0 && <motion.span layoutId="u2" transition={reduce ? { duration: 0 } : glide} className="absolute -bottom-px left-0 right-0 h-[2px] bg-primary" />}
            </T>
          );
        })}
      </Strip>
      <MockCard value={value} />
    </div>
  );
}

/* ───────────── 3 · Grouped captions ───────────── */
function GroupedCaptions({ value, onChange }: DemoProps) {
  const reduce = useReducedMotion();
  return (
    <div className="space-y-3">
      <Strip className="gap-7 border-b border-border">
        {GROUPS.map((g) => (
          <div key={g} className="flex flex-col gap-1">
            <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-faint">{g}</span>
            <div className="flex gap-4">
              {TABS.filter((t) => t.group === g).map((t) => (
                <T key={t.value} tab={t} value={value} onChange={onChange} className={cn("pb-2 text-[13px]", t.value === value ? ink : quiet)}>
                  <Steady text={t.label} active={t.value === value} />
                  {t.value === value && <motion.span layoutId="u3" transition={reduce ? { duration: 0 } : glide} className="absolute -bottom-px left-0 right-0 h-[2px] bg-primary" />}
                </T>
              ))}
            </div>
          </div>
        ))}
      </Strip>
      <MockCard value={value} />
    </div>
  );
}

/* ───────────── 4 · Numbered index ───────────── */
function NumberedIndex({ value, onChange }: DemoProps) {
  return (
    <div className="space-y-3">
      <Strip className="gap-1 border-b border-border pb-1.5">
        {TABS.map((t, i) => {
          const a = t.value === value;
          return (
            <T key={t.value} tab={t} value={value} onChange={onChange} className={cn("group flex items-baseline gap-1.5 rounded px-2 py-1 text-[13px]", a ? "bg-tint" : "hover:bg-hover")}>
              <span className={cn("tabular-nums text-xs font-semibold", a ? "text-primary-text" : "text-foreground/45")}>{i + 1}</span>
              <span className={cn(a ? ink : "text-muted-foreground/60 group-hover:text-foreground")}><Steady text={t.label} active={a} /></span>
            </T>
          );
        })}
      </Strip>
      <MockCard value={value} />
    </div>
  );
}

/* ───────────── 5 · First-letter lead ───────────── */
function FirstLetter({ value, onChange }: DemoProps) {
  const reduce = useReducedMotion();
  return (
    <div className="space-y-3">
      <Strip className="gap-5 border-b border-border">
        {TABS.map((t) => {
          const a = t.value === value;
          return (
            <T key={t.value} tab={t} value={value} onChange={onChange} className="group pb-2 text-[13px]">
              <Steady
                active={a}
                text={<><span className={a ? "text-primary-text" : "text-foreground"}>{t.label[0]}</span><span className={a ? ink : "text-muted-foreground/45 group-hover:text-foreground"}>{t.label.slice(1)}</span></>}
              />
              {a && <motion.span layoutId="u5" transition={reduce ? { duration: 0 } : glide} className="absolute -bottom-px left-0 right-0 h-[2px] bg-primary" />}
            </T>
          );
        })}
      </Strip>
      <MockCard value={value} />
    </div>
  );
}

/* ───────────── 6 · Tick ruler ───────────── */
function TickRuler({ value, onChange }: DemoProps) {
  return (
    <div className="space-y-3">
      <Strip className="relative grid grid-cols-8 border-t border-border">
        {TABS.map((t) => {
          const a = t.value === value;
          return (
            <T key={t.value} tab={t} value={value} onChange={onChange} className="group flex flex-col items-center gap-1.5 pb-1 text-center">
              <span className="flex h-4 items-start">
                <span className={cn("w-px transition-all duration-200", a ? "h-4 w-[2px] bg-primary" : "h-2 bg-border group-hover:bg-muted-foreground")} />
              </span>
              <span className={cn("text-[11.5px] leading-tight", a ? ink : "text-muted-foreground/60 group-hover:text-foreground")}><Steady text={t.label} active={a} /></span>
            </T>
          );
        })}
      </Strip>
      <MockCard value={value} />
    </div>
  );
}

/* ───────────── 7 · Segment track ───────────── */
function SegmentTrack({ value, onChange }: DemoProps) {
  const reduce = useReducedMotion();
  return (
    <div className="space-y-3">
      <Strip className="grid grid-cols-8 gap-1">
        {TABS.map((t) => {
          const a = t.value === value;
          return (
            <T key={t.value} tab={t} value={value} onChange={onChange} className="group flex flex-col gap-1.5 text-left">
              <span className="relative h-1 overflow-hidden rounded-full bg-muted">
                {a && <motion.span layoutId="u7" transition={reduce ? { duration: 0 } : glide} className="absolute inset-0 rounded-full bg-primary" />}
                {!a && <span className="absolute inset-0 rounded-full bg-muted-foreground/0 transition-colors group-hover:bg-muted-foreground/25" />}
              </span>
              <span className={cn("truncate text-[12px]", a ? ink : "text-muted-foreground/60 group-hover:text-foreground")}><Steady text={t.label} active={a} /></span>
            </T>
          );
        })}
      </Strip>
      <MockCard value={value} />
    </div>
  );
}

/* ───────────── 8 · Folder tabs ───────────── */
function FolderTabs({ value, onChange }: DemoProps) {
  return (
    <div>
      <Strip className="grid grid-cols-8 gap-0.5 px-2">
        {TABS.map((t) => {
          const a = t.value === value;
          return (
            <T
              key={t.value}
              tab={t}
              value={value}
              onChange={onChange}
              className={cn(
                "-mb-px truncate rounded-t-md border border-b-0 px-2 py-1.5 text-[12px]",
                a ? "z-10 border-border bg-card text-foreground" : "border-transparent bg-muted/60 text-muted-foreground/70 hover:text-foreground",
              )}
            >
              <Steady text={t.label} active={a} />
            </T>
          );
        })}
      </Strip>
      <MockCard value={value} />
    </div>
  );
}

/* ───────────── 9 · Browser tabs ───────────── */
function BrowserTabs({ value, onChange }: DemoProps) {
  return (
    <MockCard
      value={value}
      top={
        <Strip className="grid grid-cols-8 border-b border-border bg-muted/50 px-1 pt-1">
          {TABS.map((t, i) => {
            const a = t.value === value;
            const prevActive = i > 0 && TABS[i - 1].value === value;
            return (
              <T
                key={t.value}
                tab={t}
                value={value}
                onChange={onChange}
                className={cn(
                  "-mb-px truncate rounded-t-lg border border-b-0 px-2.5 py-1.5 text-left text-[12px]",
                  a ? "border-border bg-card text-foreground" : "border-transparent text-muted-foreground/70 hover:bg-card/50 hover:text-foreground",
                  !a && !prevActive && i > 0 && "before:absolute before:left-0 before:top-2 before:h-3.5 before:w-px before:bg-border",
                )}
              >
                <Steady text={t.label} active={a} />
              </T>
            );
          })}
        </Strip>
      }
    />
  );
}

/* ───────────── 10 · Spotlight title ───────────── */
function SpotlightTitle({ value, onChange }: DemoProps) {
  const cur = TABS[idx(value)];
  return (
    <div className="space-y-3">
      <div className="flex items-end gap-4 border-b border-border pb-2">
        <span className="w-44 shrink-0 truncate text-base font-semibold text-foreground">{cur.label}</span>
        <Strip className="gap-x-3 gap-y-1 pb-0.5">
          {TABS.map((t) => (
            <T key={t.value} tab={t} value={value} onChange={onChange} className={cn("text-[12px]", t.value === value ? "text-primary-text" : "text-muted-foreground/55 hover:text-foreground")}>
              <Steady text={t.label} active={t.value === value} />
            </T>
          ))}
        </Strip>
      </div>
      <MockCard value={value} />
    </div>
  );
}

/* ───────────── 11 · Hierarchy path ───────────── */
function HierarchyPath({ value, onChange }: DemoProps) {
  const sep = (s: string, k: string) => <span key={k} aria-hidden className="px-1.5 text-faint">{s}</span>;
  const items: ReactNode[] = [];
  TABS.forEach((t, i) => {
    if (i > 0) items.push(t.group !== TABS[i - 1].group ? <span key={`g${i}`} aria-hidden className="mx-3 h-3.5 w-px self-center bg-border" /> : sep(t.group === "Structure" ? "›" : "·", `s${i}`));
    const a = t.value === value;
    items.push(
      <T key={t.value} tab={t} value={value} onChange={onChange} className={cn("rounded px-1 py-0.5 text-[13px]", a ? "text-foreground underline decoration-primary decoration-2 underline-offset-[6px]" : quiet)}>
        <Steady text={t.label} active={a} />
      </T>,
    );
  });
  return (
    <div className="space-y-3">
      <Strip className="items-center border-b border-border pb-2">{items}</Strip>
      <MockCard value={value} />
    </div>
  );
}

/* ───────────── 12 · Side list ───────────── */
function SideList({ value, onChange }: DemoProps) {
  const reduce = useReducedMotion();
  return (
    <MockCard
      value={value}
      side={
        <Strip className="w-40 shrink-0 flex-col flex-nowrap items-stretch gap-0.5 border-r border-border bg-muted/30 p-1.5">
          {TABS.map((t) => {
            const a = t.value === value;
            return (
              <T key={t.value} tab={t} value={value} onChange={onChange} className={cn("rounded px-2.5 py-1.5 text-left text-[12px]", a ? ink : quiet)}>
                {a && <motion.span layoutId="u12" transition={reduce ? { duration: 0 } : glide} className="absolute inset-y-1 left-0 w-[2px] rounded-full bg-primary" />}
                <Steady text={t.label} active={a} />
              </T>
            );
          })}
        </Strip>
      }
    />
  );
}

/* ───────────── 13 · Caps strip ───────────── */
function CapsStrip({ value, onChange }: DemoProps) {
  const reduce = useReducedMotion();
  return (
    <div className="space-y-3">
      <Strip className="gap-6 border-b border-border">
        {TABS.map((t) => {
          const a = t.value === value;
          return (
            <T key={t.value} tab={t} value={value} onChange={onChange} className={cn("pb-2.5 text-[10.5px] uppercase tracking-[0.14em]", a ? ink : "text-muted-foreground/60 hover:text-foreground")}>
              <Steady text={t.label} active={a} />
              {a && <motion.span layoutId="u13" transition={reduce ? { duration: 0 } : glide} className="absolute bottom-0.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-primary" />}
            </T>
          );
        })}
      </Strip>
      <MockCard value={value} />
    </div>
  );
}

/* ───────────── 14 · Usage weight ───────────── */
function UsageWeight({ value, onChange }: DemoProps) {
  const reduce = useReducedMotion();
  return (
    <div className="space-y-3">
      <Strip className="gap-5 border-b border-border">
        {TABS.map((t) => {
          const a = t.value === value;
          return (
            <T key={t.value} tab={t} value={value} onChange={onChange} className="group pb-2 text-[13px] text-foreground">
              <span className="transition-opacity group-hover:!opacity-100" style={{ opacity: a ? 1 : 0.3 + t.use * 0.45 }}>
                <Steady text={t.label} active={a} />
              </span>
              {a && <motion.span layoutId="u14" transition={reduce ? { duration: 0 } : glide} className="absolute -bottom-px left-0 right-0 h-[2px] bg-primary" />}
            </T>
          );
        })}
      </Strip>
      <p className="text-2xs text-faint">Brightness follows how often you open each view (sample usage here); the order never moves.</p>
      <MockCard value={value} />
    </div>
  );
}

/* ───────────── 15 · Favourites + rest ───────────── */
function FavouritesRest({ value, onChange }: DemoProps) {
  const reduce = useReducedMotion();
  const fav = ["campaigns", "keywords"];
  const line = (t: Tab, big: boolean) => {
    const a = t.value === value;
    return (
      <T key={t.value} tab={t} value={value} onChange={onChange} className={cn("pb-2", big ? "text-sm" : "text-[12px]", a ? ink : big ? "text-foreground/75 hover:text-foreground" : quiet)}>
        <Steady text={t.label} active={a} />
        {a && <motion.span layoutId="u15" transition={reduce ? { duration: 0 } : glide} className="absolute -bottom-px left-0 right-0 h-[2px] bg-primary" />}
      </T>
    );
  };
  return (
    <div className="space-y-3">
      <Strip className="items-end gap-5 border-b border-border">
        {TABS.filter((t) => fav.includes(t.value)).map((t) => line(t, true))}
        <span aria-hidden className="mb-2.5 h-3.5 w-px bg-border" />
        {TABS.filter((t) => !fav.includes(t.value)).map((t) => line(t, false))}
      </Strip>
      <MockCard value={value} />
    </div>
  );
}

/* ───────────── 16 · Bracketed groups ───────────── */
function BracketedGroups({ value, onChange }: DemoProps) {
  return (
    <div className="space-y-3">
      <Strip className="items-stretch gap-2">
        {GROUPS.map((g) => (
          <div key={g} className="flex items-center gap-0.5 rounded-md border border-border p-0.5">
            {TABS.filter((t) => t.group === g).map((t) => {
              const a = t.value === value;
              return (
                <T key={t.value} tab={t} value={value} onChange={onChange} className={cn("rounded px-2.5 py-1 text-[12.5px]", a ? "bg-muted text-foreground shadow-[inset_0_1px_2px_rgb(0_0_0/0.08)]" : quiet)}>
                  <Steady text={t.label} active={a} />
                </T>
              );
            })}
          </div>
        ))}
      </Strip>
      <MockCard value={value} />
    </div>
  );
}

/* ───────────── 17 · Count-led ───────────── */
function CountLed({ value, onChange }: DemoProps) {
  const reduce = useReducedMotion();
  return (
    <div className="space-y-3">
      <Strip className="gap-6 border-b border-border">
        {TABS.map((t) => {
          const a = t.value === value;
          return (
            <T key={t.value} tab={t} value={value} onChange={onChange} className="group flex flex-col items-start pb-2 text-left">
              <span className={cn("text-[15px] tabular-nums leading-tight", a ? "font-semibold text-foreground" : "text-foreground/55 group-hover:text-foreground")}>
                <Steady text={fmt(t.count)} active={a} />
              </span>
              <span className={cn("text-[11px]", a ? "text-primary-text" : "text-muted-foreground/60 group-hover:text-muted-foreground")}>{t.label}</span>
              {a && <motion.span layoutId="u17" transition={reduce ? { duration: 0 } : glide} className="absolute -bottom-px left-0 right-0 h-[2px] bg-primary" />}
            </T>
          );
        })}
      </Strip>
      <MockCard value={value} />
    </div>
  );
}

/* ───────────── 18 · Keyboard hints ───────────── */
function KeyboardHints({ value, onChange }: DemoProps) {
  const reduce = useReducedMotion();
  const [alt, setAlt] = useState(false);
  const [focus, setFocus] = useState(false);
  useEffect(() => {
    const d = (e: KeyboardEvent) => e.key === "Alt" && setAlt(e.type === "keydown");
    window.addEventListener("keydown", d);
    window.addEventListener("keyup", d);
    return () => {
      window.removeEventListener("keydown", d);
      window.removeEventListener("keyup", d);
    };
  }, []);
  const show = alt || focus;
  return (
    <div className="space-y-3">
      <div onFocus={() => setFocus(true)} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setFocus(false)}>
        <Strip className="gap-5 border-b border-border">
          {TABS.map((t, i) => {
            const a = t.value === value;
            return (
              <T key={t.value} tab={t} value={value} onChange={onChange} className={cn("flex items-center gap-1.5 pb-2 text-[13px]", a ? ink : quiet)}>
                <span className={cn("rounded border border-border px-1 text-[10px] tabular-nums text-muted-foreground transition-opacity", show ? "opacity-100" : "opacity-0")}>{i + 1}</span>
                <Steady text={t.label} active={a} />
                {a && <motion.span layoutId="u18" transition={reduce ? { duration: 0 } : glide} className="absolute -bottom-px left-0 right-0 h-[2px] bg-primary" />}
              </T>
            );
          })}
        </Strip>
      </div>
      <MockCard value={value} />
    </div>
  );
}

/* ───────────── 19 · Dot rail ───────────── */
function DotRail({ value, onChange }: DemoProps) {
  const reduce = useReducedMotion();
  return (
    <div className="space-y-3">
      <Strip className="relative grid grid-cols-8">
        <span aria-hidden className="absolute left-[6.25%] right-[6.25%] top-[5px] h-px bg-border" />
        {TABS.map((t) => {
          const a = t.value === value;
          return (
            <T key={t.value} tab={t} value={value} onChange={onChange} className="group flex flex-col items-center gap-2 text-center">
              <span className="relative z-10 flex h-[11px] w-[11px] items-center justify-center rounded-full border border-border bg-surface group-hover:border-muted-foreground">
                {a && <motion.span layoutId="u19" transition={reduce ? { duration: 0 } : glide} className="h-[11px] w-[11px] rounded-full bg-primary" />}
              </span>
              <span className={cn("text-[11.5px] leading-tight", a ? ink : "text-muted-foreground/60 group-hover:text-foreground")}><Steady text={t.label} active={a} /></span>
            </T>
          );
        })}
      </Strip>
      <MockCard value={value} />
    </div>
  );
}

/* ───────────── 20 · Inline sentence ───────────── */
function InlineSentence({ value, onChange }: DemoProps) {
  return (
    <div className="space-y-3">
      <Strip className="items-baseline gap-x-1 gap-y-1 text-[13px]">
        <span className="mr-1 text-muted-foreground/70">Showing</span>
        {TABS.map((t, i) => {
          const a = t.value === value;
          return (
            <span key={t.value} className="inline-flex items-baseline">
              <T tab={t} value={value} onChange={onChange} className={cn("rounded px-0.5", a ? "text-foreground underline decoration-primary decoration-2 underline-offset-4" : "text-muted-foreground/55 hover:text-foreground")}>
                <Steady text={t.label} active={a} />
              </T>
              {i < TABS.length - 1 && <span aria-hidden className="pl-1 text-faint">·</span>}
            </span>
          );
        })}
      </Strip>
      <MockCard value={value} />
    </div>
  );
}

/* ───────────── page ───────────── */

const DEMOS: { name: string; idea: string; C: (p: DemoProps) => JSX.Element }[] = [
  { name: "Quiet underline", idea: "Classic underline tabs, but the views you're not on are at half ink. The underline glides; hover only darkens.", C: QuietUnderline },
  { name: "Distance fade", idea: "Views fade the further they are from where you are — your neighbours are easy to read, the far end stays calm.", C: DistanceFade },
  { name: "Grouped captions", idea: "Tiny Structure · Targeting · Insights captions over the views, with a gap between groups, so you find things by area.", C: GroupedCaptions },
  { name: "Numbered index", idea: "Numbers 1–8 are steady and visible; names are faint. Habit takes you to the number, and the 1–8 keys jump.", C: NumberedIndex },
  { name: "First-letter lead", idea: "Each view's first letter in full ink, the rest muted: once you know them, you read the initial.", C: FirstLetter },
  { name: "Tick ruler", idea: "A ruler with one tick per view and small names under the ticks. The current tick stands tall.", C: TickRuler },
  { name: "Segment track", idea: "A thin track in eight equal segments with names under them; the current one fills. Equal widths, nothing shifts.", C: SegmentTrack },
  { name: "Folder tabs", idea: "Classic folder tabs along the table's top edge, all the same width; the current one joins the card.", C: FolderTabs },
  { name: "Browser tabs", idea: "Equal-width tabs inside the card's top band; the current one is a white tab, the rest flat and quiet.", C: BrowserTabs },
  { name: "Spotlight title", idea: "The current view is the title; the other views sit beside it as a small, quiet row.", C: SpotlightTitle },
  { name: "Hierarchy path", idea: "Campaigns › Ad Groups › Product Ads, then the targeting and insight views — the views read as the account's shape.", C: HierarchyPath },
  { name: "Side list", idea: "A slim list on the table's left edge, like a settings menu: small names, a bar on the current one.", C: SideList },
  { name: "Caps strip", idea: "Small spaced capitals, even and quiet; a dot marks where you are.", C: CapsStrip },
  { name: "Usage weight", idea: "Order never changes, but views you use often are a touch brighter and rarely-used ones fainter.", C: UsageWeight },
  { name: "Favourites + rest", idea: "Your two most-used views at normal size, the rest smaller after a divider — all always visible.", C: FavouritesRest },
  { name: "Bracketed groups", idea: "Three thin frames, one per group; the current view sits pressed in.", C: BracketedGroups },
  { name: "Count-led", idea: "Each view led by its row count, with the name small underneath — the numbers are what you scan.", C: CountLed },
  { name: "Keyboard hints", idea: "Quiet classic tabs; hold Alt (or tab into them) and each shows its 1–8 key. No hover changes at all.", C: KeyboardHints },
  { name: "Dot rail", idea: "A rail of dots with every name under it; the current dot fills.", C: DotRail },
  { name: "Inline sentence", idea: "“Showing Campaigns · Ad Groups · Product Ads …” — the views as one quiet sentence, the current one underlined.", C: InlineSentence },
];

function Demo({ n, name, idea, C }: { n: number; name: string; idea: string; C: (p: DemoProps) => JSX.Element }) {
  const [value, setValue] = useState("campaigns");
  const step = (d: number) => setValue((v) => TABS[(idx(v) + d + TABS.length) % TABS.length].value);
  return (
    <section
      id={`option-${n}`}
      data-demo={n}
      tabIndex={-1}
      onKeyDown={(e) => {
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
          <p className="mt-1 text-2xs text-faint">Click a view · or click into the demo and use ←/→ or 1–8</p>
        </div>
      </header>
      <C value={value} onChange={setValue} />
    </section>
  );
}

export default function TabsLab2() {
  return (
    <div className="min-h-screen bg-background px-6 py-8 text-foreground">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="space-y-1">
          <h1 className="text-xl font-semibold">Tabs lab 2</h1>
          <p className="prose-ui text-sm text-muted-foreground">
            Twenty calm ways to show Campaign Manager's eight views. In every one, nothing moves or grows under your
            pointer, every view is always visible as words, and only the current view is in full ink. Tell me a number
            (or a mix, e.g. "3 with the numbers from 4").
          </p>
          <nav className="flex flex-wrap gap-1.5 pt-2" aria-label="Jump to option">
            {DEMOS.map((d, i) => (
              <a key={d.name} href={`#option-${i + 1}`} className="rounded-md bg-muted px-2.5 py-1 text-2xs text-muted-foreground transition-colors hover:bg-hover hover:text-foreground">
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

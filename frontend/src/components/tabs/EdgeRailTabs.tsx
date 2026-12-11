import { useState, type ComponentType } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

export interface EdgeRailTab<V extends string> {
  value: V;
  label: string;
  icon: ComponentType<{ className?: string }>;
  count?: number;
}

/**
 * Edge rail tabs (Tabs lab option 10, laid along the x axis): a table's views sit as a slim row of icons in the
 * table's top-left corner. Hovering or focusing the rail unfolds it sideways so every view shows its name and count;
 * the current one keeps a soft pill that glides between them. At rest only the current view's name shows.
 */
export function EdgeRailTabs<V extends string>({
  tabs,
  value,
  onChange,
  label = "Views",
}: {
  tabs: EdgeRailTab<V>[];
  value: V;
  onChange: (v: V) => void;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();
  const fmt = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}K` : String(n));
  const t = reduce ? { duration: 0 } : { type: "spring" as const, stiffness: 460, damping: 36 };

  return (
    <motion.div
      role="tablist"
      aria-orientation="horizontal"
      aria-label={label}
      data-edge-rail-tabs
      onPointerEnter={() => setOpen(true)}
      onPointerLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOpen(false)}
      onKeyDown={(e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        e.preventDefault();
        const i = tabs.findIndex((x) => x.value === value);
        const n = tabs[(i + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length];
        onChange(n.value);
        (e.currentTarget.querySelector(`[data-rail-tab="${n.value}"]`) as HTMLElement | null)?.focus();
      }}
      layout={!reduce}
      transition={t}
      className={cn(
        "flex h-[var(--k-control-h)] shrink-0 items-center gap-0.5 rounded-md border border-border bg-card p-0.5",
        open && "shadow-[0_10px_24px_-16px_rgb(16_20_60/0.4)]",
      )}
    >
      {tabs.map((tab) => {
        const active = tab.value === value;
        const Icon = tab.icon;
        const showName = open || active;
        return (
          <motion.button
            key={tab.value}
            layout={!reduce}
            transition={t}
            type="button"
            role="tab"
            aria-selected={active}
            aria-label={tab.label}
            title={open ? undefined : tab.label}
            tabIndex={active ? 0 : -1}
            data-rail-tab={tab.value}
            onClick={() => onChange(tab.value)}
            className={cn(
              "relative flex h-full items-center gap-1.5 whitespace-nowrap rounded px-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              active ? "text-primary-text" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {active && <motion.span layoutId="edge-rail-pill" className="absolute inset-0 rounded bg-tint" transition={t} />}
            <Icon className="relative h-3.5 w-3.5 shrink-0" />
            <AnimatePresence initial={false}>
              {showName && (
                <motion.span
                  key="name"
                  className="relative flex items-center gap-1.5 overflow-hidden font-medium"
                  initial={reduce ? { opacity: 0 } : { opacity: 0, width: 0 }}
                  animate={reduce ? { opacity: 1 } : { opacity: 1, width: "auto" }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, width: 0 }}
                  transition={t}
                >
                  {tab.label}
                  {open && tab.count !== undefined && <span className="tabular-nums text-2xs font-normal text-faint">{fmt(tab.count)}</span>}
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>
        );
      })}
    </motion.div>
  );
}

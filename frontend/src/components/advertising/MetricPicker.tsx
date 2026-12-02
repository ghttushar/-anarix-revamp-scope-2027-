import { useMemo, useRef, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export interface PickerMetric {
  key: string;
  label: string;
  /** Pre-formatted current value, shown right-aligned. */
  value?: string;
}

/** Which group a metric belongs to, by name. Anything unmatched lands in "Other". */
const GROUPS: [string, RegExp][] = [
  ["Traffic", /impression|click|ctr|view/i],
  ["Spend", /spend|cpc|cost|budget/i],
  ["Sales", /sales|order|unit|revenue/i],
  ["Efficiency", /roas|acos|tacos|roi|cvr|conversion/i],
];

/**
 * The KPI card's metric switcher: a compact popover grouped by what the metric measures, each row with its current
 * value and a tiny trend line, so you can choose by what you see rather than by name alone. The card's own metric
 * has a check; a metric already on another card says which one, and picking it swaps the two cards.
 */
export function MetricPicker({
  metrics,
  current,
  shownOn,
  onPick,
  children,
}: {
  metrics: PickerMetric[];
  current: string;
  /** metric key → 1-based card number, for metrics already on another card. */
  shownOn: Record<string, number>;
  onPick: (key: string) => void;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  // The menu is exactly as wide as the KPI card it belongs to, and lines up with the card's left edge.
  const anchor = useRef<HTMLSpanElement>(null);
  const [fit, setFit] = useState<{ w: number; dx: number } | null>(null);
  const measure = () => {
    const trigger = anchor.current?.firstElementChild as HTMLElement | null;
    const card = anchor.current?.closest<HTMLElement>("[data-kpi-card]");
    if (!trigger || !card) return setFit(null);
    const c = card.getBoundingClientRect();
    setFit({ w: c.width, dx: c.left - trigger.getBoundingClientRect().left });
  };

  const groups = useMemo(() => {
    const shown = metrics;
    const out: { name: string; items: PickerMetric[] }[] = [];
    for (const m of shown) {
      const name = GROUPS.find(([, re]) => re.test(m.label))?.[0] ?? "Other";
      let g = out.find((x) => x.name === name);
      if (!g) out.push((g = { name, items: [] }));
      g.items.push(m);
    }
    const order = [...GROUPS.map(([n]) => n), "Other"];
    return out.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
  }, [metrics]);

  const pick = (key: string) => {
    if (key !== current) onPick(key);
    setOpen(false);
  };

  // Arrow keys move between rows; typing a letter jumps to the next metric starting with it.
  const onKeyDown = (e: React.KeyboardEvent) => {
    const rows = Array.from(list.current?.querySelectorAll<HTMLButtonElement>("[data-metric-row]") ?? []);
    if (!rows.length) return;
    const i = rows.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const n = e.key === "ArrowDown" ? (i + 1) % rows.length : (i - 1 + rows.length) % rows.length;
      rows[n]?.focus();
    } else if (e.key.length === 1 && /\w/.test(e.key) && i >= 0) {
      const from = rows.slice(i + 1).concat(rows.slice(0, i + 1));
      from.find((r) => r.dataset.label?.toLowerCase().startsWith(e.key.toLowerCase()))?.focus();
    }
  };

  return (
    <Popover open={open} onOpenChange={(o) => { if (o) measure(); setOpen(o); }}>
      <span ref={anchor} className="contents">
        <PopoverTrigger asChild>{children}</PopoverTrigger>
      </span>
      <PopoverContent
        align="start"
        alignOffset={fit?.dx ?? 0}
        sideOffset={6}
        className="p-0"
        style={{ width: fit ? fit.w : 240 }}
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          list.current?.querySelector<HTMLButtonElement>('[data-metric-row][aria-checked="true"]')?.focus();
        }}
      >
        <div ref={list} role="menu" onKeyDown={onKeyDown} className="max-h-[320px] overflow-auto p-1">
          {groups.map((g) => (
            <div key={g.name} className="py-0.5">
              <p className="px-2 pb-0.5 pt-1.5 text-2xs font-medium uppercase tracking-wider text-faint">{g.name}</p>
              {g.items.map((m) => {
                const isCurrent = m.key === current;
                const card = shownOn[m.key];
                return (
                  <button
                    key={m.key}
                    type="button"
                    role="menuitemradio"
                    aria-checked={isCurrent}
                    data-metric-row
                    data-label={m.label}
                    onClick={() => pick(m.key)}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs outline-none transition-colors",
                      "hover:bg-hover focus-visible:bg-hover",
                      isCurrent && "bg-selected",
                    )}
                  >
                    <span className="flex w-3 shrink-0 justify-center text-primary">{isCurrent && <Check className="h-3 w-3" />}</span>
                    <span className={cn("min-w-0 flex-1 truncate", isCurrent ? "font-medium text-foreground" : "text-foreground/90")}>{m.label}</span>
                    {card && !isCurrent && (
                      <span className="shrink-0 text-2xs text-faint" title={`On card ${card} — picking it swaps the two cards`}>
                        #{card}
                      </span>
                    )}
                    {m.value && <span className="shrink-0 text-right tabular-nums text-muted-foreground">{m.value}</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

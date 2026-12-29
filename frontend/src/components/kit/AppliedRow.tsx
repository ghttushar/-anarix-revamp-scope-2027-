import { useEffect, useRef, useState, type ReactNode } from "react";
import { Filter, Plus, X, type LucideIcon } from "lucide-react";

/** A small solid triangle with rounded corners (the scroll row's ‹ › arrows). */
function RoundTriangle({ dir }: { dir: "left" | "right" }) {
  return (
    <svg viewBox="0 0 10 10" className="h-2.5 w-2.5" aria-hidden>
      <path
        d={dir === "left" ? "M7 2 L7 8 L2.8 5 Z" : "M3 2 L3 8 L7.2 5 Z"}
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** The applied row: the one design for "what's narrowing this" — table filters and every multi-select's picks.
 *  [icon LABEL +] [chip ×][chip ×]… (scrolls sideways, thin bar + ‹ ›)   [Clear all] */
export function AppliedRow({ label = "Filtered by", icon: Icon = Filter, onAdd, addLabel = "Add filter", onClearAll, children, className }: {
  label?: string;
  icon?: LucideIcon;
  onAdd?: () => void;
  addLabel?: string;
  onClearAll?: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div data-applied-row className={cn("flex w-full min-w-0 items-start gap-2 py-1.5", className)}>
      <span className="flex h-6 shrink-0 items-center gap-1 text-2xs font-medium uppercase tracking-wider text-faint">
        <Icon className="h-3 w-3" />
        {label}
      </span>
      {onAdd && (
        <button
          type="button"
          onClick={onAdd}
          aria-label={addLabel}
          title={addLabel}
          className="-ml-1 flex h-6 w-6 shrink-0 items-center justify-center rounded text-primary-text transition-colors hover:bg-primary/10"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      )}
      <ThinScrollRow>{children}</ThinScrollRow>
      {onClearAll && (
        <Button variant="text" size="xs" className="h-6 shrink-0" onClick={onClearAll}>
          Clear all
        </Button>
      )}
    </div>
  );
}

/** One applied chip: "Field op value ×" for a filter, or just "value ×" for a multi-select pick. Clicking the chip
 *  (when onEdit is given) opens its editor. */
export function AppliedChip({ field, operator, value, onEdit, onRemove }: {
  field?: string;
  operator?: string;
  value: string;
  onEdit?: () => void;
  onRemove: () => void;
}) {
  return (
    <span className="group/chip flex h-6 max-w-[280px] shrink-0 items-center rounded-md border border-primary/25 bg-primary/[0.06] text-2xs animate-in fade-in-0 zoom-in-95 duration-press ease-ui">
      <button
        type="button"
        onClick={onEdit}
        disabled={!onEdit}
        title={[field, operator, value].filter(Boolean).join(" ")}
        className="flex min-w-0 items-center gap-1 truncate rounded-l-md py-0.5 pl-2 pr-1 enabled:hover:bg-primary/[0.08] disabled:cursor-default"
      >
        {field && <span className="font-medium text-foreground">{field}</span>}
        {operator && <span className="text-muted-foreground">{operator}</span>}
        <span className="truncate font-medium text-primary-text">{value}</span>
      </button>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${[field, operator, value].filter(Boolean).join(" ")}`}
        className="mr-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-primary/10 hover:text-foreground"
      >
        <X className="h-3 w-3" />
      </button>
    </span>
  );
}

/** A row of chips that scrolls sideways. When it overflows, a 2px track sits under the chips (with a gap) between ‹ ›
 *  buttons that scroll it; the native bar is hidden. The chips stay on the first line, level with the label and
 *  Clear all. Edges fade where there's more. */
export function ThinScrollRow({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [bar, setBar] = useState({ left: 0, width: 100, start: true, end: true });
  const measure = () => {
    const el = ref.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    const next = {
      left: scrollWidth > 0 ? (scrollLeft / scrollWidth) * 100 : 0,
      width: scrollWidth > 0 ? Math.min(100, (clientWidth / scrollWidth) * 100) : 100,
      start: scrollLeft <= 1,
      end: scrollLeft + clientWidth >= scrollWidth - 1,
    };
    // only update when something moved, so measuring after each render can't loop
    setBar((b) => (b.left === next.left && b.width === next.width && b.start === next.start && b.end === next.end ? b : next));
  };
  useEffect(() => {
    measure();
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    Array.from(el.children).forEach((c) => ro.observe(c));
    return () => ro.disconnect();
  });
  const by = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * Math.max(160, ref.current.clientWidth * 0.6), behavior: "smooth" });
  const overflow = bar.width < 99.5;
  const fade = `linear-gradient(to right, ${bar.start ? "black" : "transparent"}, black 16px, black calc(100% - 16px), ${bar.end ? "black" : "transparent"})`;
  const arrow = "flex h-3.5 w-4 shrink-0 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-hover hover:text-foreground disabled:pointer-events-none disabled:opacity-30";
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
      <div
        ref={ref}
        onScroll={measure}
        onWheel={(e) => {
          // a vertical wheel scrolls the row sideways
          if (ref.current && Math.abs(e.deltaY) > Math.abs(e.deltaX)) ref.current.scrollLeft += e.deltaY;
        }}
        className="no-scrollbar flex h-6 min-w-0 items-center gap-1.5 overflow-x-auto"
        style={{ maskImage: fade, WebkitMaskImage: fade }}
      >
        {children}
      </div>
      {overflow && (
        <div data-scrollbar className="flex items-center gap-1">
          <button type="button" data-keep-ink aria-label="Scroll left" disabled={bar.start} onClick={() => by(-1)} className={arrow}>
            <RoundTriangle dir="left" />
          </button>
          <div aria-hidden className="relative h-0.5 flex-1 rounded-full bg-border/60">
            <div className="absolute inset-y-0 rounded-full bg-muted-foreground/50 transition-[left] duration-75" style={{ left: `${bar.left}%`, width: `${bar.width}%` }} />
          </div>
          <button type="button" data-keep-ink aria-label="Scroll right" disabled={bar.end} onClick={() => by(1)} className={arrow}>
            <RoundTriangle dir="right" />
          </button>
        </div>
      )}
    </div>
  );
}

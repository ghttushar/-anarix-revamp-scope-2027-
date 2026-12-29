import { useState, type ReactNode } from "react";
import { ChevronRight, ChevronsDownUp, ChevronsUpDown, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { FloatingPanel } from "@/components/kit/FloatingPanel";

/*
  The app's one "More" component (a period's View More, a product's or region's details).
  - What it comes to, first: net profit (coloured by its sign), then its ratios, all one size.
  - Then the lines, in aligned columns; a line with sub-lines expands. With `compare`, every line shows this period, the
    previous one and the change; without it, a share and the amount.
  Two frames, one body: <BreakdownCard> sits in the page (the dashboard, beside its cards); <BreakdownPanel> is the
  in-screen popup every other "More" opens (beside the click, the page stays usable).
*/

export interface BreakdownLine {
  key: string;
  label: string;
  value: string;
  /** The compared period's value (`compare` on). */
  previous?: string;
  /** The line's change (`compare` on) or its share. */
  extra?: ReactNode;
  /** Colours the value: a gain or a loss. */
  tone?: "positive" | "negative";
}

export interface BreakdownGroup extends BreakdownLine {
  children?: BreakdownLine[];
}

export interface BreakdownBodyProps {
  groups: BreakdownGroup[];
  /** What it comes to (net profit, margin…), shown first, all one size. */
  footer?: BreakdownLine[];
  /** Compare on: the two periods' names, heading the columns. */
  compare?: { current: string; previous: string };
  /** Groups open at first. */
  defaultOpen?: string[];
}

/** A quiet share of the base ("12.4%") beside a line's value. */
export function BreakdownShare({ value }: { value: number }) {
  return <span className="w-12 shrink-0 text-right text-2xs tabular-nums text-muted-foreground">{Number.isFinite(value) ? `${value.toFixed(1)}%` : "–"}</span>;
}

const toneClass =(t?: BreakdownLine["tone"]) => (t === "positive" ? "text-success" : t === "negative" ? "text-destructive" : "text-foreground");

function useBreakdown(groups: BreakdownGroup[], defaultOpen: string[] = []) {
  const [open, setOpen] = useState<Record<string, boolean>>(() => Object.fromEntries(defaultOpen.map((k) => [k, true])));
  const expandable = groups.filter((g) => g.children?.length).map((g) => g.key);
  const allOpen = expandable.length > 0 && expandable.every((k) => open[k]);
  return {
    open,
    toggle: (k: string) => setOpen((o) => ({ ...o, [k]: !o[k] })),
    allOpen,
    hasExpandable: expandable.length > 0,
    toggleAll: () => setOpen(Object.fromEntries(expandable.map((k) => [k, !allOpen]))),
  };
}

function ExpandAll({ allOpen, onClick }: { allOpen: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex h-7 shrink-0 items-center gap-1 rounded-md px-2 text-xs font-medium text-primary-text transition-colors hover:bg-primary/10">
      {allOpen ? <ChevronsDownUp className="h-3.5 w-3.5" /> : <ChevronsUpDown className="h-3.5 w-3.5" />}
      {allOpen ? "Collapse all" : "Expand all"}
    </button>
  );
}

/** Label · share · amount, or with compare: label · this period · previous · change. */
const colsOf = (compare: boolean) => (compare ? "minmax(0,1fr) minmax(74px,auto) minmax(74px,auto) 52px" : "minmax(0,1fr) auto minmax(84px,auto)");

function Cells({ line, compare, strong }: { line: BreakdownLine; compare: boolean; strong?: boolean }) {
  const value = <span className={cn("text-right tabular-nums", strong && "font-semibold", toneClass(line.tone))}>{line.value}</span>;
  if (!compare) return <><span className="flex justify-end">{line.extra}</span>{value}</>;
  return <>{value}<span className="text-right tabular-nums text-muted-foreground">{line.previous}</span><span className="flex justify-end">{line.extra}</span></>;
}

function Groups({ groups, state, compare, scroll = true }: { groups: BreakdownGroup[]; state: ReturnType<typeof useBreakdown>; compare?: BreakdownBodyProps["compare"]; scroll?: boolean }) {
  // One grid for every row (subgrid), so amounts line up whatever their length.
  return (
    <div className={cn("px-2 pb-2", scroll && "min-h-0 flex-1 overflow-auto")}>
      <div className="grid gap-x-3 text-sm" style={{ gridTemplateColumns: colsOf(!!compare) }} data-breakdown-grid>
        {compare && (
          <div className="sticky top-0 z-[1] col-span-full grid grid-cols-subgrid items-center border-b border-border bg-card px-2 py-1.5 text-2xs text-muted-foreground">
            <span />
            <span className="whitespace-nowrap text-right font-medium text-foreground">{compare.current}</span>
            <span className="whitespace-nowrap text-right">{compare.previous}</span>
            <span className="text-right">Change</span>
          </div>
        )}
        {groups.map((g) => {
          const kids = g.children?.length ? g.children : null;
          const open = !!kids && !!state.open[g.key];
          const row = (
            <>
              <span className="flex min-w-0 items-center gap-1.5 font-semibold text-foreground" title={g.label}>
                <span className="truncate">{g.label}</span>
                {kids && <ChevronRight aria-hidden className={cn("h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform duration-turn", open && "rotate-90")} />}
              </span>
              <Cells line={g} compare={!!compare} strong />
            </>
          );
          const cls = "col-span-full grid min-h-8 grid-cols-subgrid items-center rounded-md px-2 py-1 text-left";
          return (
            <div key={g.key} className="col-span-full grid grid-cols-subgrid border-b border-border/60 py-0.5 last:border-b-0">
              {kids ? (
                <button type="button" onClick={() => state.toggle(g.key)} aria-expanded={open} className={cn(cls, "transition-colors hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring")}>{row}</button>
              ) : (
                <div className={cls}>{row}</div>
              )}
              {open && kids!.map((c) => (
                <div key={c.key} className="pf-fade col-span-full grid min-h-7 grid-cols-subgrid items-center px-2 py-0.5">
                  <span className="min-w-0 truncate pl-3.5 text-muted-foreground" title={c.label}>{c.label}</span>
                  <Cells line={c} compare={!!compare} />
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** What it comes to: net profit and its ratios in one row, each with the compared value and change under it. */
function Summary({ lines, compare }: { lines?: BreakdownLine[]; compare: boolean }) {
  if (!lines?.length) return null;
  return (
    <div className="shrink-0 border-b border-border px-4 pb-3 pt-3">
        <div className="flex flex-wrap items-end gap-x-6 gap-y-2.5">
          {lines.map((l) => (
            <div key={l.key} className="min-w-0">
              <span className="block text-xs text-muted-foreground">{l.label}</span>
              <span className="flex items-baseline gap-1.5 whitespace-nowrap">
                <span className={cn("text-lg font-semibold tabular-nums", toneClass(l.tone))}>{l.value}</span>
                {compare && l.extra}
              </span>
              {compare && <span className="block whitespace-nowrap text-xs tabular-nums text-muted-foreground">vs {l.previous}</span>}
            </div>
          ))}
        </div>
    </div>
  );
}

/** In the page: the dashboard's breakdown card (replaces the chart while a period's View More is open). */
export function BreakdownCard({ title, subtitle, leading, onClose, className, ...body }: BreakdownBodyProps & { title: ReactNode; subtitle?: ReactNode; leading?: ReactNode; onClose: () => void; className?: string }) {
  const state = useBreakdown(body.groups, body.defaultOpen);
  return (
    <div className={cn("pf-rise flex h-full min-h-[320px] flex-col overflow-hidden rounded-lg border border-border bg-card", className)}>
      <div className="flex min-h-12 shrink-0 items-center gap-2 border-b border-border py-1.5 pl-4 pr-2.5 text-foreground">
        {leading}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-lg font-semibold">{title}</span>
          {subtitle && <span className="block truncate text-xs text-muted-foreground">{subtitle}</span>}
        </span>
        {state.hasExpandable && <ExpandAll allOpen={state.allOpen} onClick={state.toggleAll} />}
        <button type="button" onClick={onClose} className="rounded p-1 transition-colors hover:bg-primary/10" aria-label="Close breakdown">
          <X className="h-4 w-4" />
        </button>
      </div>
      <Summary lines={body.footer} compare={!!body.compare} />
      <Groups groups={body.groups} state={state} compare={body.compare} />
    </div>
  );
}

/** Anywhere else: the same breakdown as an in-screen popup beside the "More" that opened it. */
export function BreakdownPanel({
  title, subtitle, leading, onClose, anchorKey, label, name, width = 400, maxHeight = 600, ...body
}: BreakdownBodyProps & { title: ReactNode; subtitle?: ReactNode; leading?: ReactNode; onClose: () => void; anchorKey?: string | number; label?: string; name?: string; width?: number; maxHeight?: number }) {
  const state = useBreakdown(body.groups, body.defaultOpen);
  return (
    <FloatingPanel
      name={name}
      label={label}
      anchorKey={anchorKey}
      onClose={onClose}
      width={width}
      maxHeight={maxHeight}
      leading={leading}
      title={title}
      subtitle={subtitle}
      actions={state.hasExpandable ? <ExpandAll allOpen={state.allOpen} onClick={state.toggleAll} /> : undefined}
    >
      <Summary lines={body.footer} compare={!!body.compare} />
      <Groups groups={body.groups} state={state} compare={body.compare} scroll={false} />
    </FloatingPanel>
  );
}

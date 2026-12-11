import { useState, type ReactNode } from "react";
import { ChevronRight, ChevronsDownUp, ChevronsUpDown, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { FloatingPanel } from "@/components/kit/FloatingPanel";

/*
  The app's one "More" component: the Profitability dashboard's "Where every dollar went" (a period's View More).
  - Money lines, each with an optional change chip; a line with sub-lines expands (chevron), "Expand all" in the header.
  - A pinned "What's left" footer in the totals fill (bg-muted), its first line green / red by sign.
  Two frames, one body: <BreakdownCard> sits in the page (the dashboard, beside its cards); <BreakdownPanel> is the
  in-screen popup every other "More" opens (beside the click, the page stays usable).
*/

export interface BreakdownLine {
  key: string;
  label: string;
  value: string;
  /** Beside the value: a change chip, a share… */
  extra?: ReactNode;
  /** Colours the value: a gain or a loss. */
  tone?: "positive" | "negative";
}

export interface BreakdownGroup extends BreakdownLine {
  children?: BreakdownLine[];
}

export interface BreakdownBodyProps {
  groups: BreakdownGroup[];
  /** The pinned footer's lines ("What's left": net profit, margin…). Its first line is coloured by its tone. */
  footer?: BreakdownLine[];
  footerTitle?: string;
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

function Groups({ groups, state, scroll = true }: { groups: BreakdownGroup[]; state: ReturnType<typeof useBreakdown>; scroll?: boolean }) {
  return (
      <div className={cn("pf-stagger", scroll && "min-h-0 flex-1 overflow-auto")}>
        {groups.map((g) => {
          const kids = g.children?.length ? g.children : null;
          return (
            <div key={g.key} className="border-b border-border/60 last:border-b-0">
              <button
                type="button"
                onClick={() => kids && state.toggle(g.key)}
                aria-expanded={kids ? !!state.open[g.key] : undefined}
                className={cn("flex w-full items-center gap-2 px-3 py-2 text-left transition-colors", kids ? "hover:bg-hover" : "cursor-default")}
              >
                <span className="w-3.5 shrink-0 text-muted-foreground">
                  {kids && <ChevronRight className={cn("h-3.5 w-3.5 transition-transform duration-200", state.open[g.key] && "rotate-90")} />}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground" title={g.label}>{g.label}</span>
                {g.extra}
                <span className={cn("min-w-[84px] text-right text-sm font-semibold tabular-nums", toneClass(g.tone))}>{g.value}</span>
              </button>
              {kids && state.open[g.key] && (
                <div className="pf-stagger pb-1">
                  {kids.map((c) => (
                    <div key={c.key} className="flex items-center gap-2 border-t border-border/40 py-1.5 pl-10 pr-3 text-sm first:border-t-0">
                      <span className="min-w-0 flex-1 truncate text-foreground" title={c.label}>{c.label}</span>
                      {c.extra}
                      <span className={cn("min-w-[84px] text-right tabular-nums", toneClass(c.tone))}>{c.value}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
  );
}

/** "What's left": pinned under the lines, which scroll beneath it however many groups are open. */
function Footer({ footer, footerTitle = "What's left", bordered = true }: { footer?: BreakdownLine[]; footerTitle?: string; bordered?: boolean }) {
  if (!footer?.length) return null;
  return (
        <div className={cn("shrink-0 bg-muted px-3 py-2", bordered && "border-t border-border")}>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{footerTitle}</p>
          {footer.map((c, i) => (
            <div key={c.key} className="flex items-center gap-2 border-t border-border/60 py-1 text-xs first:border-t-0">
              <span className="min-w-0 flex-1 truncate text-muted-foreground">{c.label}</span>
              {c.extra}
              <span className={cn("min-w-[84px] text-right font-semibold tabular-nums", i === 0 ? toneClass(c.tone) : "text-foreground")}>{c.value}</span>
            </div>
          ))}
        </div>
  );
}

/** In the page: the dashboard's breakdown card (replaces the chart while a period's View More is open). */
export function BreakdownCard({ title, subtitle, leading, onClose, className, ...body }: BreakdownBodyProps & { title: ReactNode; subtitle?: ReactNode; leading?: ReactNode; onClose: () => void; className?: string }) {
  const state = useBreakdown(body.groups, body.defaultOpen);
  return (
    <div className={cn("pf-rise flex h-full min-h-[320px] flex-col overflow-hidden rounded-lg border border-border bg-card", className)}>
      <div className="flex h-11 shrink-0 items-center gap-2 border-b border-border px-3 text-foreground">
        {leading}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{title}</span>
          {subtitle && <span className="block truncate text-2xs text-muted-foreground">{subtitle}</span>}
        </span>
        {state.hasExpandable && <ExpandAll allOpen={state.allOpen} onClick={state.toggleAll} />}
        <button type="button" onClick={onClose} className="rounded p-1 transition-colors hover:bg-primary/10" aria-label="Close breakdown">
          <X className="h-4 w-4" />
        </button>
      </div>
      <Groups groups={body.groups} state={state} />
      <Footer footer={body.footer} footerTitle={body.footerTitle} />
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
      footer={body.footer?.length ? <Footer footer={body.footer} footerTitle={body.footerTitle} bordered={false} /> : undefined}
    >
      <Groups groups={body.groups} state={state} scroll={false} />
    </FloatingPanel>
  );
}

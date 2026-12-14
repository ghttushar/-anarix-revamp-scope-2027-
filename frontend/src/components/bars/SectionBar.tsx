import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The fourth bar: a section's own toolbar, on top of a KPI section (the Profitability period cards). It holds the
 * settings that only change that section (which periods, what to compare with), so the page level metric bar keeps
 * only page-wide settings.
 *
 * [title · context]  ·····  [settings… (chips / segmented)]
 *   fixed left                 right, in the order given
 */
export function SectionBar({ title, context, children, className }: {
  title: ReactNode;
  /** Muted text after the title: what the section shows right now ("4 periods · vs previous period"). */
  context?: ReactNode;
  /** The section's settings: BarChip / BarSegmented, right-aligned. */
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div data-section-bar className={cn("flex flex-wrap items-center justify-between gap-x-4 gap-y-2", className)}>
      <div className="flex min-w-0 items-baseline gap-2">
        <h2 className="truncate font-heading text-base font-semibold text-foreground">{title}</h2>
        {context && <span className="truncate text-xs text-muted-foreground">{context}</span>}
      </div>
      {children && <div className="flex flex-wrap items-center justify-end gap-2">{children}</div>}
    </div>
  );
}

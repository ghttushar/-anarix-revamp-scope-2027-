import * as React from "react";
import { SearchX } from "lucide-react";

import { cn } from "@/lib/utils";
import { metricHeadClass } from "@/lib/metricTone";
import { layoutPinnedOrder, layoutStickyColumns, setupResizableColumns } from "./table-columns";

/**
 * The app's one table style: "Pulse".
 *  - hairline rows, no column lines, small caps header labels, tabular numbers
 *  - a fixed-height scroll box: heads stick to its top; totals (<TableFooter data-totals-foot><TableTotalsRow/>)
 *    stick to its bottom with the horizontal scrollbar right under them, so they're always in view
 *  - crosshair hover: the hovered cell's column lights up with its row, and the sorted column is tinted
 *    (CSS in index.css under `.pulse-table`; layered as a background-image so opaque sticky cells stay opaque)
 */

const Table = React.forwardRef<HTMLTableElement, React.HTMLAttributes<HTMLTableElement>>(
  ({ className, ...props }, ref) => {
    const innerRef = React.useRef<HTMLTableElement | null>(null);
    const setRef = (node: HTMLTableElement | null) => {
      innerRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    };
    // Column behaviour (table-columns.ts): sticky stacking, pinned columns first, the "going under" edge, resizing.
    const relayout = React.useCallback(() => {
      const table = innerRef.current;
      if (!table) return;
      layoutStickyColumns(table);
      const scroller = table.parentElement;
      layoutPinnedOrder(table, scroller?.scrollLeft ?? 0);
    }, []);
    // Re-measure after every render (rows, pinning, edit mode) and whenever the table resizes.
    React.useLayoutEffect(() => {
      const table = innerRef.current;
      if (!table) return;
      setupResizableColumns(table, relayout);
      relayout();
    });
    React.useEffect(() => {
      const table = innerRef.current;
      const scroller = table?.parentElement;
      if (!table || !scroller) return;
      const onScroll = () => {
        layoutPinnedOrder(table, scroller.scrollLeft);
        scroller.toggleAttribute("data-scrolled-x", scroller.scrollLeft > 0);
      };
      scroller.addEventListener("scroll", onScroll, { passive: true });
      const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(relayout) : null;
      ro?.observe(table);
      return () => {
        scroller.removeEventListener("scroll", onScroll);
        ro?.disconnect();
      };
    }, [relayout]);
    // One scroll box of a fixed height: more rows scroll inside it instead of growing the page. The column heads
    // stick to its top and the totals row to its bottom, with the sideways scrollbar right under the totals.
    return (
      <div className="pulse-scroll relative w-full overflow-auto" data-table-scroll>
        <table ref={setRef} className={cn("pulse-table w-full caption-bottom border-collapse text-xs", className)} {...props} />
      </div>
    );
  },
);
Table.displayName = "Table";

const TableHeader = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  ({ className, ...props }, ref) => <thead ref={ref} className={cn("bg-card [&_tr]:border-b", className)} {...props} />,
);
TableHeader.displayName = "TableHeader";

interface TableBodyProps extends React.HTMLAttributes<HTMLTableSectionElement> {
  /**
   * What to show when there are no rows (§25) — usually <TableEmpty …/> naming the search and offering the next step.
   * Without it, a body with no rows still says so instead of rendering a blank table. Pass null to opt out.
   */
  empty?: React.ReactNode;
}

const TableBody = React.forwardRef<HTMLTableSectionElement, TableBodyProps>(({ className, children, empty, ...props }, ref) => {
  const none = React.Children.toArray(children).length === 0;
  return (
    <tbody ref={ref} className={cn("[&_tr:last-child]:border-0", className)} {...props}>
      {none && empty !== null
        ? empty ?? (
            <tr data-empty-row>
              <td colSpan={100} className="px-6 py-10 text-center">
                <span className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-tint text-primary">
                  <SearchX className="h-4 w-4" aria-hidden />
                </span>
                <p className="text-sm font-semibold text-foreground">Nothing to show here</p>
                <p className="mt-0.5 text-xs text-muted-foreground">Try a shorter search, clear the filters, or widen the date range.</p>
              </td>
            </tr>
          )
        : children}
    </tbody>
  );
});
TableBody.displayName = "TableBody";

const TableFooter = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  ({ className, ...props }, ref) => (
    <tfoot ref={ref} className={cn("border-t bg-card font-medium [&>tr]:last:border-b-0", className)} {...props} />
  ),
);
TableFooter.displayName = "TableFooter";

const TableRow = React.forwardRef<HTMLTableRowElement, React.HTMLAttributes<HTMLTableRowElement>>(
  ({ className, ...props }, ref) => (
    <tr
      ref={ref}
      className={cn("relative border-b border-border/60 transition-colors data-[state=selected]:bg-selected hover:bg-hover", className)}
      {...props}
    />
  ),
);
TableRow.displayName = "TableRow";

/**
 * The totals row: each column's total (and its change), pinned along the bottom of the table so it's always visible.
 * Goes in <TableFooter data-totals-foot>. The first cell holds the label, e.g. "Total (12 campaigns)".
 */
const TableTotalsRow = React.forwardRef<HTMLTableRowElement, React.HTMLAttributes<HTMLTableRowElement>>(
  ({ className, ...props }, ref) => (
    <tr
      ref={ref}
      data-totals
      className={cn(
        "bg-muted hover:bg-muted",
        // Highlighted in the "What's left" fill (bg-muted), semibold; same text size as the body cells so nothing jumps.
        "[&>td]:bg-muted [&>td]:py-2.5 [&>td]:align-top [&>td]:font-semibold [&>td]:leading-tight [&>td]:text-foreground",
        "[&>td:first-child]:pt-3",
        className,
      )}
      {...props}
    />
  ),
);
TableTotalsRow.displayName = "TableTotalsRow";

const TableHead = React.forwardRef<HTMLTableCellElement, React.ThHTMLAttributes<HTMLTableCellElement>>(
  ({ className, ...props }, ref) => (
    <th
      ref={ref}
      className={cn(
        "h-10 px-2 py-2 first:pl-3 last:pr-3 text-left align-middle text-xs font-medium uppercase tracking-wide text-muted-foreground whitespace-nowrap [&:has([role=checkbox])]:pr-2",
        // a metric column wears its mood as a 2px line on top (lib/metricTone), unless the table set one itself
        !className?.includes("pf-head") && metricHeadClass(props.children),
        className,
      )}
      {...props}
    />
  ),
);
TableHead.displayName = "TableHead";

const TableCell = React.forwardRef<HTMLTableCellElement, React.TdHTMLAttributes<HTMLTableCellElement>>(
  ({ className, ...props }, ref) => (
    <td ref={ref} className={cn("px-2 py-2.5 first:pl-3 last:pr-3 align-middle whitespace-nowrap tabular-nums [&:has([role=checkbox])]:pr-2", className)} {...props} />
  ),
);
TableCell.displayName = "TableCell";

const TableCaption = React.forwardRef<HTMLTableCaptionElement, React.HTMLAttributes<HTMLTableCaptionElement>>(
  ({ className, ...props }, ref) => (
    <caption ref={ref} className={cn("mt-4 text-sm text-muted-foreground", className)} {...props} />
  ),
);
TableCaption.displayName = "TableCaption";

export { Table, TableHeader, TableBody, TableFooter, TableHead, TableRow, TableTotalsRow, TableCell, TableCaption };

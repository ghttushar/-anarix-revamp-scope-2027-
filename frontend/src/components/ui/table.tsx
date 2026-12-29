import * as React from "react";
import { createPortal } from "react-dom";
import { SearchX } from "lucide-react";

import { cn } from "@/lib/utils";
import { useSpecimen } from "@/components/design-system/specimen-context";
import { metricHeadClass } from "@/lib/metricTone";
import { createHeadDock, createTotalsDock, layoutPinnedOrder, layoutStickyColumns, setupResizableColumns } from "./table-columns";
import { orderCells } from "@/components/tables/columnOrder";

/**
 * The app's one table style: "Pulse".
 *  - hairline rows, no column lines, small caps header labels, tabular numbers
 *  - a fixed-height scroll box: heads stick to its top; totals (<TableFooter data-totals-foot><TableTotalsRow/>)
 *    stick to its bottom with the horizontal scrollbar right under them, so they're always in view
 *  - row hover: one very light wash on the row only (no column crosshair), the same in every column
 *    (CSS in index.css under `.pulse-table`; layered as a background-image so opaque sticky cells stay opaque)
 */

/**
 * Four tables, one design:
 *  - primary   every page's main table: one fixed height (blank rows fill it), column resize / pin, metric colours,
 *              row hover, totals.
 *  - compact   the primary look with the space cut: tighter rows and heads, no column resize / pin. Natural height,
 *              unless its frame says `data-table-fit` (a picker page's twin tables): then it runs to the page's line
 *              like a primary table, blank rows and all.
 *  - secondary a supporting table (a popup, two tables side by side, Campaign Creator's add-products): head fill and
 *              row hover, plain heads (no metric colours), no column tools, natural height.
 *  - plain     a bare list of items (Signals' affected ASINs): no fills, no colours, no tools, just hairlines.
 */
/**
 * How tall a page table's scroll box is (every row in the app is one height, ROW_H):
 *  - the page is just the table: it fits the screen. The box runs from where it starts down to what sits under it (its
 *    pagination, a flow's footer), so the whole table and its footer show without scrolling the page. Never under
 *    MIN_ROWS rows, so on a very short screen the page scrolls instead.
 *  - it shares the page with a chart (or KPI chart), or with more content under it: counted in rows, 10 beside a chart,
 *    else 19 (18 with a totals footer, 17 with a footer and pagination), plus its column heads and totals.
 * Fewer rows are made up with blank rows; more scroll inside the box. A frame can say `data-table-rows="n"` to set its
 * own count.
 */
/** Every table row in the app (index.css sets the same on every variant). */
const ROW_H = 48;
const FULL_ROWS = 19;
const CHART_ROWS = 10;
const MIN_ROWS = 6;
/** More than this under a table (px) is content of its own, not a footer: the page isn't just the table. */
const FOOTER_MAX = 160;
const CHARTS = "[data-chart-card], [data-kpi-chart], .recharts-wrapper";
/** Whether a table's scroll box is sized in rows: primary tables, and compact ones in a `data-table-fit` frame. */
function fitsPage(box: Element): boolean {
  const v = box.getAttribute("data-variant");
  if (box.closest("[data-floating-panel], [role=dialog], [data-table-natural]")) return false;
  return v === "primary" || (v === "compact" && !!box.closest("[data-table-fit]"));
}
const frameOf = (box: HTMLElement) => (box.closest("[data-table-frame]") as HTMLElement | null) ?? box.parentElement!;
const ownCount = (box: HTMLElement) => Number(frameOf(box).getAttribute("data-table-rows"));
function besideChart(box: HTMLElement): boolean {
  const frame = frameOf(box);
  const page = box.closest("main") ?? document.body;
  return [...page.querySelectorAll(CHARTS)].some((c) => !frame.contains(c) && (c as HTMLElement).offsetHeight > 0);
}
/** A sample on the design system page: there's no screen for it to fill, so it shows the short count. */
const isSample = (box: HTMLElement) => !!box.closest("[data-ds-specimen]");
/** What sits under the box inside the page, in px: the later siblings of the box and of everything around it. */
function heightBelow(box: HTMLElement, main: HTMLElement): number {
  const bottom = box.getBoundingClientRect().bottom;
  let sum = 0;
  for (let el: HTMLElement = box; el !== main; el = el.parentElement!) {
    const around = getComputedStyle(el.parentElement!);
    // the padding and border around the box count too (the page's own bottom padding included)
    sum += (parseFloat(around.paddingBottom) || 0) + (parseFloat(around.borderBottomWidth) || 0);
    for (let sib = el.nextElementSibling as HTMLElement | null; sib; sib = sib.nextElementSibling as HTMLElement | null) {
      const cs = getComputedStyle(sib);
      if (!sib.offsetHeight || cs.position === "fixed" || cs.position === "absolute") continue;
      if (sib.getBoundingClientRect().top < bottom - 1) continue; // beside the table, not under it
      // a pinned flow footer is pushed down by an auto margin: that space is the table's to take
      sum += sib.offsetHeight + (cs.position === "sticky" ? 0 : parseFloat(cs.marginTop) || 0) + (parseFloat(cs.marginBottom) || 0);
      if (/flex|grid/.test(around.display)) sum += parseFloat(around.rowGap) || 0;
    }
  }
  return sum;
}
/** The height that makes the page end exactly at the bottom of the screen, or null when the page isn't just the table. */
function fitHeight(box: HTMLElement): number | null {
  const main = box.closest("main");
  if (!main || ownCount(box) > 0 || besideChart(box) || isSample(box)) return null;
  const below = heightBelow(box, main);
  if (below - (parseFloat(getComputedStyle(main).paddingBottom) || 0) > FOOTER_MAX) return null;
  const start = box.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop;
  return Math.max(Math.floor(main.clientHeight - start - below), rowsHeight(box, MIN_ROWS));
}
/** How many rows a table shows when it doesn't fit the screen: its frame's own count, else 10 beside a chart, else a
 *  count that gives up a row for each bar under the rows — 19 bare, 18 with a totals footer, 17 with pagination too. */
function rowCount(box: HTMLElement): number {
  const frame = frameOf(box);
  const own = ownCount(box);
  if (own > 0) return own;
  if (besideChart(box) || isSample(box)) return CHART_ROWS;
  const hasFooter = !!box.querySelector("table")?.tFoot;
  const hasPages = !!(frame.querySelector("[data-table-footer]") || frame.nextElementSibling?.matches("[data-table-footer]") || frame.nextElementSibling?.querySelector(":scope > [data-table-footer]"));
  return FULL_ROWS - (hasFooter ? 1 : 0) - (hasPages ? 1 : 0);
}
/** The box's height for n rows: heads + n rows + totals + a sideways scrollbar, if any. */
function rowsHeight(box: HTMLElement, n: number): number {
  const table = box.querySelector("table");
  const head = table?.tHead?.offsetHeight ?? 0;
  const foot = table?.tFoot?.offsetHeight ?? 0;
  return head + n * ROW_H + foot + (box.offsetHeight - box.clientHeight);
}
function sizeBox(box: HTMLElement) {
  if (!fitsPage(box)) {
    if (box.style.height) box.style.height = "";
    return;
  }
  const frame = frameOf(box);
  if (frame.style.marginBottom) frame.style.marginBottom = ""; // the old "end on the page's line" margin
  const n = rowCount(box);
  // Tables side by side (a [data-table-align] group) end on one line: each box gets the extra height of starting
  // higher than the lowest-starting one (a filter row above one table doesn't make the other end short).
  const group = box.closest("[data-table-align]");
  const members = group ? [...group.querySelectorAll<HTMLElement>("[data-table-scroll]")] : [box];
  const top = (m: HTMLElement) => m.getBoundingClientRect().top;
  const lowest = Math.max(...members.map(top));
  const fits = members.map(fitHeight);
  const h = fits.every((f): f is number => f !== null)
    ? Math.min(...members.map((m, i) => (fits[i] as number) - (lowest - top(m))))
    : Math.max(...members.map((m) => rowsHeight(m, n) - (lowest - top(m))));
  for (const m of members) {
    const mh = `${Math.round(h + (lowest - top(m)))}px`;
    if (m.style.height !== mh) m.style.height = mh;
  }
}

export type TableVariant = "primary" | "compact" | "secondary" | "plain";
const TableVariantContext = React.createContext<TableVariant>("primary");
export const useTableVariant = () => React.useContext(TableVariantContext);

const Table = React.forwardRef<HTMLTableElement, React.HTMLAttributes<HTMLTableElement> & { variant?: TableVariant }>(
  ({ className, variant = "primary", ...props }, ref) => {
    // On the design system page a table stands still: no copies of its heads and totals follow the screen.
    const still = !!useSpecimen();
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
      if (table.parentElement) sizeBox(table.parentElement);
      layoutStickyColumns(table);
      const scroller = table.parentElement;
      layoutPinnedOrder(table, scroller?.scrollLeft ?? 0);
    }, []);
    // The totals dock (primary tables): while the table is only partly on screen (half chart, half table), a copy of
    // its totals row sits along the bottom of the screen and the rows slide under it; once the real totals row
    // scrolls into view the copy hands back to it. table-columns.ts createTotalsDock.
    const dock = React.useRef<ReturnType<typeof createTotalsDock> | null>(null);
    // The head dock: once the column heads scroll up to the page's pinned bars (page bar + tabs), a copy pins under them.
    const headDock = React.useRef<ReturnType<typeof createHeadDock> | null>(null);
    React.useEffect(() => {
      const table = innerRef.current;
      if (!table || variant !== "primary" || still) return;
      const d = createTotalsDock(table);
      const hd = createHeadDock(table);
      dock.current = d;
      headDock.current = hd;
      d.rebuild();
      hd.rebuild();
      const place = () => { d.place(); hd.place(); };
      window.addEventListener("scroll", place, true);
      window.addEventListener("resize", place);
      return () => {
        window.removeEventListener("scroll", place, true);
        window.removeEventListener("resize", place);
        d.destroy();
        hd.destroy();
        dock.current = null;
        headDock.current = null;
      };
    }, [variant, still]);
    // Re-measure after every render (rows, pinning, edit mode) and whenever the table resizes.
    React.useLayoutEffect(() => {
      const table = innerRef.current;
      if (!table) return;
      if (variant === "primary") setupResizableColumns(table, relayout);
      relayout();
      dock.current?.rebuild();
      headDock.current?.rebuild();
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
      window.addEventListener("resize", relayout);
      const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(relayout) : null;
      ro?.observe(table);
      // In a side-by-side group, a neighbour growing (a filter row appearing) moves the shared bottom line.
      const group = table.closest("[data-table-align]");
      if (group) ro?.observe(group);
      // Something above the table changing height (a chip row, a wrapped bar) moves where a screen-fitted table starts.
      const page = table.closest("main")?.firstElementChild;
      if (page) ro?.observe(page);
      return () => {
        scroller.removeEventListener("scroll", onScroll);
        window.removeEventListener("resize", relayout);
        ro?.disconnect();
      };
    }, [relayout]);
    // One scroll box of a fixed height: more rows scroll inside it instead of growing the page. The column heads
    // stick to its top and the totals row to its bottom, with the sideways scrollbar right under the totals.
    return (
      <TableVariantContext.Provider value={variant}>
        <div className="pulse-scroll relative w-full overflow-auto" data-table-scroll data-variant={variant}>
          <table ref={setRef} data-variant={variant} className={cn("pulse-table w-full caption-bottom border-collapse text-xs", className)} {...props} />
        </div>
        {!still && (variant === "primary" || variant === "compact") && <OutsideScrollRail tableRef={innerRef} />}
      </TableVariantContext.Provider>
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


/**
 * Every table is the same height app-wide: its scroll box has one fixed height (index.css), and when the rows don't
 * fill it the body adds blank rows (same height and hairline as a real row) down to the bottom, so a short table
 * still reads as a table rather than a stub. An empty state stretches to fill instead. Tables in an in-screen popup
 * keep their natural height.
 */
/** A blank row's cells copy a real row's: same classes (pinned first column, its fill and edge shadow, column tints and
 *  dividers) and sticky style, so the empty rows scroll and shade exactly like the rows above them. */
type FillCol = { className: string; style: string; colSpan: number };
type Fill = { rows: number; last: number; h: number; cols: FillCol[] };
const NO_FILL: Fill = { rows: 0, last: ROW_H, h: ROW_H, cols: [] };

function readFillCols(tbody: HTMLTableSectionElement): FillCol[] {
  const head = tbody.closest("table")?.tHead?.rows[0];
  const width = head ? Array.from(head.cells).reduce((a, c) => a + c.colSpan, 0) : 0;
  // the template: the first real row that spans every column cell by cell (group rows with colSpans don't qualify)
  const rows = Array.from(tbody.querySelectorAll<HTMLTableRowElement>(":scope > tr:not([data-filler]):not([data-empty-row])"));
  const tpl = rows.find((r) => r.cells.length === width) ?? rows.find((r) => Array.from(r.cells).reduce((a, c) => a + c.colSpan, 0) === width);
  if (!tpl) return [];
  return Array.from(tpl.cells).map((c) => ({
    className: c.className.replace(/\bgroup-hover:\S+/g, ""),
    style: c.style.position === "sticky" ? "position:sticky" : "",
    colSpan: c.colSpan,
  }));
}

function useFillRows(body: React.RefObject<HTMLTableSectionElement>, deps: unknown[]) {
  const [fill, setFill] = React.useState<Fill>(NO_FILL);
  const measure = React.useCallback(() => {
    const tbody = body.current;
    const box = tbody?.closest<HTMLElement>("[data-table-scroll]");
    const table = tbody?.closest("table");
    if (!tbody || !box || !table || !fitsPage(box)) return setFill((f) => (f.rows ? NO_FILL : f));
    const rowH = ROW_H; // one row height app-wide
    const fillers = [...tbody.querySelectorAll<HTMLElement>(":scope > tr[data-filler]")].reduce((a, r) => a + r.offsetHeight, 0);
    const empty = tbody.querySelector<HTMLElement>(":scope > tr[data-empty-row] > td");
    const free = box.clientHeight - (table.offsetHeight - fillers - (empty ? empty.offsetHeight : 0));
    if (empty) {
      empty.style.height = `${Math.max(free, 0)}px`;
      return setFill((f) => (f.rows ? NO_FILL : f));
    }
    // whole rows; the last one takes the leftover pixels so the rows end exactly at the box's bottom (no sliver row)
    const rows = free >= rowH ? Math.floor(free / rowH) : 0;
    const last = rows ? rowH + (free - rows * rowH) : rowH;
    const cols = rows ? readFillCols(tbody) : [];
    setFill((f) =>
      f.rows === rows && f.h === rowH && Math.abs(f.last - last) < 1 && JSON.stringify(f.cols) === JSON.stringify(cols) ? f : { rows, last, h: rowH, cols },
    );
  }, [body]);
  React.useLayoutEffect(measure, deps); // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => {
    const box = body.current?.closest("[data-table-scroll]");
    const table = body.current?.closest("table");
    if (!box || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(box);
    if (table) ro.observe(table);
    return () => ro.disconnect();
  }, [body, measure]);
  return fill;
}

const TableBody = React.forwardRef<HTMLTableSectionElement, TableBodyProps>(({ className, children, empty, ...props }, ref) => {
  const none = React.Children.toArray(children).length === 0;
  const inner = React.useRef<HTMLTableSectionElement | null>(null);
  const setRef = (node: HTMLTableSectionElement | null) => {
    inner.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) ref.current = node;
  };
  const fill = useFillRows(inner, [children, empty]);
  return (
    <tbody ref={setRef} className={cn("[&_tr:last-child]:border-0", className)} {...props}>
      {none && empty !== null
        ? empty ?? (
            <tr data-empty-row>
              <td colSpan={100} className="px-6 py-10 text-center">
                <span className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-tint text-primary-text">
                  <SearchX className="h-4 w-4" aria-hidden />
                </span>
                <p className="text-sm font-semibold text-foreground">Nothing to show here</p>
                <p className="mt-0.5 text-xs text-muted-foreground">Try a shorter search, clear the filters, or widen the date range.</p>
              </td>
            </tr>
          )
        : children}
      {Array.from({ length: fill.rows }, (_, i) => (
        <tr key={`filler-${i}`} data-filler aria-hidden className="pointer-events-none border-b border-border/60">
          {fill.cols.length ? (
            fill.cols.map((c, j) => (
              <td
                key={j}
                colSpan={c.colSpan}
                className={c.className}
                style={{ height: i === fill.rows - 1 ? fill.last : fill.h, ...(c.style ? { position: "sticky" as const } : null) }}
              />
            ))
          ) : (
            <td colSpan={100} style={{ height: i === fill.rows - 1 ? fill.last : fill.h }} />
          )}
        </tr>
      ))}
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

/** `columns`: the Columns menu's visible column ids, in order; the row's cells follow it (tables/columnOrder). */
type RowProps = React.HTMLAttributes<HTMLTableRowElement> & { columns?: string[] };

const TableRow = React.forwardRef<HTMLTableRowElement, RowProps>(
  ({ className, columns, children, ...props }, ref) => (
    <tr
      ref={ref}
      className={cn("relative border-b border-border/60 transition-colors data-[state=selected]:bg-selected hover:bg-hover", className)}
      {...props}
    >
      {columns ? orderCells(children, columns) : children}
    </tr>
  ),
);
TableRow.displayName = "TableRow";

/**
 * The totals row: each column's total (and its change), pinned along the bottom of the table so it's always visible.
 * Goes in <TableFooter data-totals-foot>. The first cell holds the label, e.g. "Total (12 campaigns)".
 */
const TableTotalsRow = React.forwardRef<HTMLTableRowElement, RowProps>(
  ({ className, columns, children, ...props }, ref) => (
    <tr
      ref={ref}
      data-totals
      className={cn(
        "bg-hover hover:bg-hover",
        // Highlighted in the "What's left" fill (bg-hover, the same as the column heads), bold and centred in the row; same
        // text size as the body cells so nothing jumps.
        "[&>td]:bg-hover [&>td]:py-2.5 [&>td]:align-middle [&>td]:font-bold [&>td]:leading-tight [&>td]:text-foreground",
        className,
      )}
      {...props}
    >
      {columns ? orderCells(children, columns) : children}
    </tr>
  ),
);
TableTotalsRow.displayName = "TableTotalsRow";

const TableHead = React.forwardRef<HTMLTableCellElement, React.ThHTMLAttributes<HTMLTableCellElement>>(
  ({ className, ...props }, ref) => {
    const variant = useTableVariant();
    const coloured = variant === "primary" || variant === "compact";
    return (
    <th
      ref={ref}
      className={cn(
        "h-10 px-2 py-2 first:pl-3 last:pr-3 text-left align-middle type-caps text-muted-foreground whitespace-nowrap [&:has([role=checkbox])]:pr-2",
        // a metric column carries its mood class (lib/metricTone; no colour bar on the head any more), unless the table set one
        coloured && !className?.includes("pf-head") && metricHeadClass(props.children),
        className,
      )}
      {...props}
    />
    );
  },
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

/**
 * The vertical scrollbar, outside the table: a thin rail just past the card's right edge (in the page gutter), running
 * the length of the rows (below the column heads, above the totals). The scroll box's own vertical bar is hidden
 * (data-outside-rail in index.css); the sideways bar stays under the totals. Drag the thumb or click the rail.
 */
function OutsideScrollRail({ tableRef }: { tableRef: React.RefObject<HTMLTableElement | null> }) {
  const [g, setG] = React.useState<null | { left: number; clipTop: number; clipH: number; trackOffset: number; trackH: number; thumbTop: number; thumbH: number }>(null);
  const boxRef = React.useRef<HTMLElement | null>(null);
  const geo = React.useRef(g);
  geo.current = g;

  React.useEffect(() => {
    const table = tableRef.current;
    const box = table?.parentElement as HTMLElement | null;
    if (!table || !box || box.closest("[data-floating-panel]")) return;
    boxRef.current = box;
    box.setAttribute("data-outside-rail", "");
    let raf = 0;
    const measure = () => {
      raf = 0;
      const max = box.scrollHeight - box.clientHeight;
      const r = box.getBoundingClientRect();
      const frame = (box.closest("[data-table-frame]") as HTMLElement | null) ?? box;
      const fr = frame.getBoundingClientRect();
      if (max <= 1 || r.height === 0 || r.bottom < 0 || r.top > window.innerHeight) return setG(null);
      const head = table.tHead?.getBoundingClientRect().height ?? 0;
      const foot = table.tFoot?.getBoundingClientRect().height ?? 0;
      const trackTop = r.top + head + 4;
      const trackH = Math.max(24, box.clientHeight - head - foot - 8);
      const thumbH = Math.max(28, (trackH * box.clientHeight) / box.scrollHeight);
      const thumbTop = ((trackH - thumbH) * box.scrollTop) / max;
      // Clipped to the visible screen so it never floats over the page bar when the table is half scrolled away.
      const clipTop = Math.max(trackTop, 0);
      const clipBottom = Math.min(trackTop + trackH, window.innerHeight);
      if (clipBottom - clipTop < 8) return setG(null);
      const left = fr.right + 5 + 6 <= window.innerWidth ? fr.right + 5 : fr.right - 9;
      setG({ left, clipTop, clipH: clipBottom - clipTop, trackOffset: trackTop - clipTop, trackH, thumbTop, thumbH });
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(measure); };
    schedule();
    box.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("scroll", schedule, true);
    window.addEventListener("resize", schedule);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(schedule) : null;
    ro?.observe(box);
    ro?.observe(table);
    return () => {
      cancelAnimationFrame(raf);
      box.removeEventListener("scroll", schedule);
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      ro?.disconnect();
      box.removeAttribute("data-outside-rail");
    };
  }, [tableRef]);

  const onThumbDown = (e: React.PointerEvent) => {
    const box = boxRef.current;
    const cur = geo.current;
    if (!box || !cur) return;
    e.preventDefault();
    e.stopPropagation();
    const startY = e.clientY;
    const startScroll = box.scrollTop;
    const ratio = (box.scrollHeight - box.clientHeight) / Math.max(1, cur.trackH - cur.thumbH);
    const move = (ev: PointerEvent) => { box.scrollTop = startScroll + (ev.clientY - startY) * ratio; };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); document.documentElement.removeAttribute("data-rail-drag"); };
    document.documentElement.setAttribute("data-rail-drag", "");
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  const onTrackDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = boxRef.current;
    const cur = geo.current;
    if (!box || !cur) return;
    const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
    box.scrollBy({ top: (y < cur.thumbTop ? -1 : 1) * box.clientHeight * 0.9, behavior: "smooth" });
  };

  if (!g || typeof document === "undefined") return null;
  return createPortal(
    <div data-table-rail aria-hidden style={{ position: "fixed", left: g.left, top: g.clipTop, width: 6, height: g.clipH, overflow: "hidden", zIndex: 30 }}>
      <div onPointerDown={onTrackDown} style={{ position: "absolute", top: g.trackOffset, left: 0, width: 6, height: g.trackH }} className="cursor-pointer rounded-full">
        <div onPointerDown={onThumbDown} style={{ position: "absolute", top: g.thumbTop, left: 0, width: 6, height: g.thumbH }} className="rounded-full bg-muted-foreground/35 transition-colors hover:bg-muted-foreground/60" />
      </div>
    </div>,
    document.body,
  );
}

import * as React from "react";
import { createPortal } from "react-dom";
import { SearchX } from "lucide-react";

import { cn } from "@/lib/utils";
import { metricHeadClass } from "@/lib/metricTone";
import { createHeadDock, createTotalsDock, layoutPinnedOrder, layoutStickyColumns, setupResizableColumns } from "./table-columns";

/**
 * The app's one table style: "Pulse".
 *  - hairline rows, no column lines, small caps header labels, tabular numbers
 *  - a fixed-height scroll box: heads stick to its top; totals (<TableFooter data-totals-foot><TableTotalsRow/>)
 *    stick to its bottom with the horizontal scrollbar right under them, so they're always in view
 *  - row hover: one very light wash on the row only (no column crosshair); the sorted column is tinted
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
 * Primary tables end on the shell's line: scrolled to the end, the line above the table footer (pagination) sits level
 * with the line above the profile at the foot of the sidebar, and the page can't scroll past it.
 *  - a table that starts high fills down to that line (no page scroll needed);
 *  - a table that starts low (below charts) gets a screen's worth of rows, ending on that line once scrolled down.
 * The bottom-most table also sets its frame's bottom margin so the page ends exactly there. Blank rows (TableBody) fill
 * whatever the rows don't.
 */
const MIN_BOX = 320;
/** A page table always shows at least this many rows (blank rows make up the difference); with more, no blank rows. */
const MIN_ROWS = 10;
/** How tall the box needs to be for its rows, padded up to MIN_ROWS with blank rows (and the empty state as tall as that). */
function naturalHeight(box: HTMLElement): number | null {
  const table = box.querySelector("table");
  const tbody = table?.tBodies[0];
  if (!table || !tbody) return null;
  const real = tbody.querySelectorAll<HTMLElement>(":scope > tr:not([data-filler]):not([data-empty-row])");
  const tpl = real[0];
  const rowH = box.getAttribute("data-variant") === "primary" ? 48 : tpl?.offsetHeight || 36;
  const fillers = [...tbody.querySelectorAll<HTMLElement>(":scope > tr[data-filler]")].reduce((a, r) => a + r.offsetHeight, 0);
  const empty = tbody.querySelector<HTMLElement>(":scope > tr[data-empty-row]");
  const base = table.offsetHeight - fillers - (empty?.offsetHeight ?? 0);
  const pad = empty ? MIN_ROWS * rowH : Math.max(0, MIN_ROWS - real.length) * rowH;
  return base + pad + (box.offsetHeight - box.clientHeight); // plus a sideways scrollbar, if any
}
const LOW_TOP = 120; // where a low table's box starts once scrolled to the end: under the sticky page bar
/** Whether a table's scroll box runs to the page's line: primary tables, and compact ones in a `data-table-fit` frame. */
function fitsPage(box: Element): boolean {
  const v = box.getAttribute("data-variant");
  if (box.closest("[data-floating-panel], [role=dialog]")) return false;
  return v === "primary" || (v === "compact" && !!box.closest("[data-table-fit]"));
}
function sizeBox(box: HTMLElement) {
  const frame = (box.closest("[data-table-frame]") as HTMLElement | null) ?? box.parentElement!;
  if (!fitsPage(box)) {
    if (box.style.height) box.style.height = "";
    return;
  }
  const scroller = box.closest("main") as HTMLElement | null;
  const view = scroller ? scroller.clientHeight : window.innerHeight;
  const viewTop = scroller ? scroller.getBoundingClientRect().top : 0;
  const scrolled = scroller ? scroller.scrollTop : window.scrollY;
  const foot = document.querySelector<HTMLElement>("[data-sidebar-foot]");
  const footTop = foot?.getBoundingClientRect().top ?? 0;
  const line = footTop > viewTop + 200 ? footTop - viewTop : view - 72; // the profile line, within the scroller's view
  const b = box.getBoundingClientRect();
  const below = Math.max(0, frame.getBoundingClientRect().bottom - b.bottom); // pagination etc. under the rows
  const top = b.top - viewTop + scrolled; // where the box starts on the page
  // Tables side by side (a [data-table-align] group) end on one line: size from the lowest-starting box, then give each
  // box the extra height of starting higher (a filter row above one table no longer makes the other end short).
  const group = box.closest("[data-table-align]");
  const lowest = group
    ? Math.max(top, ...[...group.querySelectorAll<HTMLElement>("[data-table-scroll]")].map((o) => o.getBoundingClientRect().top - viewTop + scrolled))
    : top;
  const base = line - lowest >= MIN_BOX ? line - lowest : Math.max(MIN_BOX, line - LOW_TOP);
  // Never taller than the rows need (at least MIN_ROWS of them): a short table ends under its rows, not at the page's
  // line. Tables in a group end where the tallest of them needs to, so they still line up.
  const members = group ? [...group.querySelectorAll<HTMLElement>("[data-table-scroll]")] : [box];
  const need = Math.max(
    ...members.map((m) => {
      const n = naturalHeight(m);
      const mTop = m.getBoundingClientRect().top - viewTop + scrolled;
      return n === null ? Infinity : mTop + n - lowest;
    }),
  );
  // Size every table of the group in the same pass, so a neighbour never keeps a height from before this one settled.
  for (const m of members) {
    const mTop = m.getBoundingClientRect().top - viewTop + scrolled;
    const mh = `${Math.round(Math.min(base, need) + (lowest - mTop))}px`;
    if (m.style.height !== mh) m.style.height = mh;
  }
  // The page ends right under the bottom-most table: what follows its frame is sized so that, scrolled to the end,
  // the footer's top line lands on the profile line.
  if (!scroller) return;
  // Margins collapse with the layout around them, so instead of predicting, measure where the footer line would land
  // with the page scrolled to its end and correct by the difference (a few passes settle it).
  for (let i = 0; i < 4; i++) {
    const current = parseFloat(frame.style.marginBottom) || 0;
    const frameEnd = frame.getBoundingClientRect().bottom - viewTop + scroller.scrollTop; // frame bottom on the page
    if (scroller.scrollHeight - frameEnd - current > 160) return; // not the last thing on the page
    const overflow = scroller.scrollHeight - view; // how far the page scrolls
    const atEnd = frameEnd - Math.max(0, overflow) - below; // the footer line at the end of the scroll
    const error = Math.round(atEnd - line);
    if (Math.abs(error) < 1 || (overflow <= 0 && error < 0 && current === 0)) return;
    frame.style.marginBottom = `${current + (overflow > 0 || error > 0 ? error : 0)}px`;
  }
}

export type TableVariant = "primary" | "compact" | "secondary" | "plain";
const TableVariantContext = React.createContext<TableVariant>("primary");
export const useTableVariant = () => React.useContext(TableVariantContext);

const Table = React.forwardRef<HTMLTableElement, React.HTMLAttributes<HTMLTableElement> & { variant?: TableVariant }>(
  ({ className, variant = "primary", ...props }, ref) => {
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
      if (!table || variant !== "primary") return;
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
    }, [variant]);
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
        {(variant === "primary" || variant === "compact") && <OutsideScrollRail tableRef={innerRef} />}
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

const ROW_H = 48;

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
    // primary rows are one height; a compact table's blank rows match its own rows
    const tpl = tbody.querySelector<HTMLElement>(":scope > tr:not([data-filler]):not([data-empty-row])");
    const rowH = box.getAttribute("data-variant") === "primary" ? ROW_H : tpl?.offsetHeight || 36;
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
        "bg-hover hover:bg-hover",
        // Highlighted in the "What's left" fill (bg-hover, the same as the column heads), semibold; same text size as the body cells so nothing jumps.
        "[&>td]:bg-hover [&>td]:py-2.5 [&>td]:align-top [&>td]:font-semibold [&>td]:leading-tight [&>td]:text-foreground",
        "[&>td:first-child]:pt-3",
        className,
      )}
      {...props}
    />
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

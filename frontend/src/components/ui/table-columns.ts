/**
 * Column behaviour for the app's one table (ui/table.tsx), done on the DOM so every table gets it without changes:
 *
 *  1. Sticky stacking — fixed (`.sticky`) and pinned (inline `position: sticky`) columns stack from the left by their
 *     real widths.
 *  2. Pinned columns come first — a pinned column moves (visually, with transforms) to just after the fixed columns,
 *     and the columns it passed shift right to close its old slot. Transforms keep React's DOM untouched, and work
 *     the same for the header, body and totals rows (colSpans included).
 *  3. "Going under" edge — the last fixed/pinned column carries `data-sticky-edge`; once the table is scrolled
 *     sideways the scroller gets `data-scrolled-x`, and CSS casts a soft shadow off that edge so columns read as
 *     sliding underneath it.
 *  4. Resizable columns — a grip on each header's right edge drags its width (double-click resets). Widths are
 *     remembered per page + column label for the session.
 */

const isFixed = (cell: HTMLTableCellElement) => cell.classList.contains("sticky");
const isPinned = (cell: HTMLTableCellElement) => !isFixed(cell) && cell.style.position === "sticky";
const isStickyCell = (cell: HTMLTableCellElement) => isFixed(cell) || isPinned(cell);

type Cols = { x: number[]; w: number[]; fixed: boolean[]; pinned: boolean[] };

/** Natural column geometry from the header row (widths aren't changed by sticky or transforms). */
function readColumns(table: HTMLTableElement): Cols | null {
  const head = table.tHead?.rows[0] ?? table.rows[0];
  if (!head) return null;
  const cols: Cols = { x: [], w: [], fixed: [], pinned: [] };
  let x = 0;
  for (const cell of Array.from(head.cells)) {
    const w = cell.getBoundingClientRect().width / cell.colSpan;
    for (let i = 0; i < cell.colSpan; i++) {
      cols.x.push(x);
      cols.w.push(w);
      cols.fixed.push(isFixed(cell));
      cols.pinned.push(isPinned(cell));
      x += w;
    }
  }
  return cols;
}

/** Sticky `left` offsets: the summed width of the sticky columns before each one (fixed first, then pinned). */
export function layoutStickyColumns(table: HTMLTableElement) {
  const cols = readColumns(table);
  if (!cols) return;
  const sticky = cols.w.map((w, i) => (cols.fixed[i] || cols.pinned[i] ? w : 0));
  if (!sticky.some(Boolean)) {
    table.querySelectorAll("[data-sticky-edge]").forEach((c) => c.removeAttribute("data-sticky-edge"));
    return;
  }
  // pinned columns go after all the fixed ones, whatever their natural position
  const fixedW = cols.w.reduce((s, w, i) => s + (cols.fixed[i] ? w : 0), 0);
  const leftOf = (i: number) =>
    cols.fixed[i]
      ? cols.w.slice(0, i).reduce((s, w, k) => s + (cols.fixed[k] ? w : 0), 0)
      : fixedW + cols.w.slice(0, i).reduce((s, w, k) => s + (cols.pinned[k] ? w : 0), 0);
  // the edge: the sticky column that ends furthest right
  let edge = -1;
  let edgeEnd = -1;
  cols.w.forEach((w, i) => {
    if (!(cols.fixed[i] || cols.pinned[i])) return;
    const end = leftOf(i) + w;
    if (end > edgeEnd) { edgeEnd = end; edge = i; }
  });
  for (const row of Array.from(table.rows)) {
    let c = 0;
    for (const cell of Array.from(row.cells)) {
      if (isStickyCell(cell)) {
        const left = `${leftOf(c)}px`;
        if (cell.style.left !== left) cell.style.left = left;
      }
      const last = c + cell.colSpan - 1;
      const isEdge = isStickyCell(cell) && c <= edge && edge <= last;
      if (isEdge !== cell.hasAttribute("data-sticky-edge")) cell.toggleAttribute("data-sticky-edge", isEdge);
      c += cell.colSpan;
    }
  }
}

/** Pinned columns visually move to the front; the columns they passed shift right. Call on layout and on scroll. */
export function layoutPinnedOrder(table: HTMLTableElement, scrollLeft: number) {
  const cols = readColumns(table);
  if (!cols) return;
  const anyPinned = cols.pinned.some(Boolean);
  for (const row of Array.from(table.rows)) {
    let c = 0;
    for (const cell of Array.from(row.cells)) {
      let t = 0;
      if (anyPinned) {
        if (isPinned(cell)) {
          // sticky shows it at max(naturalX − scroll, left); pull it to `left` whenever it isn't stuck there yet
          const left = parseFloat(cell.style.left) || 0;
          t = Math.min(0, left - cols.x[c] + scrollLeft);
        } else if (!isFixed(cell)) {
          // shift right by every pinned column that started to the right of this one (it jumped over us)
          for (let k = 0; k < cols.x.length; k++) if (cols.pinned[k] && cols.x[k] > cols.x[c]) t += cols.w[k];
        }
      }
      const tf = t ? `translateX(${t.toFixed(1)}px)` : "";
      if (cell.style.transform !== tf) cell.style.transform = tf;
      c += cell.colSpan;
    }
  }
}

/* ───── resizable columns ───── */

const keyFor = (th: HTMLTableCellElement) => `anx:colw:${location.pathname}:${(th.textContent || "").trim().slice(0, 40)}`;

function readWidth(th: HTMLTableCellElement): number | null {
  try {
    const v = sessionStorage.getItem(keyFor(th));
    return v ? Number(v) : null;
  } catch {
    return null;
  }
}
function saveWidth(th: HTMLTableCellElement, w: number | null) {
  try {
    if (w == null) sessionStorage.removeItem(keyFor(th));
    else sessionStorage.setItem(keyFor(th), String(Math.round(w)));
  } catch {
    /* storage blocked: widths just don't persist */
  }
}

/** Apply a width to a whole column: header and every cell, clipping (with an ellipsis) when narrower than content. */
function applyWidth(table: HTMLTableElement, colIndex: number, w: number | null) {
  for (const row of Array.from(table.rows)) {
    let c = 0;
    for (const cell of Array.from(row.cells)) {
      if (c === colIndex && cell.colSpan === 1) {
        // A header never clips its sort / pin controls: the column can't go narrower than them plus a bit of label,
        // and only the label part takes the ellipsis.
        if (w != null && cell.tagName === "TH") {
          let controls = 0;
          cell.querySelectorAll<HTMLElement>("[data-head-control]").forEach((n) => (controls += n.offsetWidth));
          if (controls) w = Math.max(w, controls + 48);
        }
        const v = w == null ? "" : `${w}px`;
        cell.style.width = v;
        cell.style.minWidth = v;
        cell.style.maxWidth = v;
        const head = cell.tagName === "TH" && cell.querySelector("[data-head-control]");
        cell.style.overflow = w == null || head ? "" : "hidden";
        cell.style.textOverflow = w == null || head ? "" : "ellipsis";
        // resized cells clip their content cleanly (index.css: [data-col-clipped] truncates nested text)
        cell.toggleAttribute("data-col-clipped", w != null && !head);
      }
      c += cell.colSpan;
    }
  }
}

/**
 * How narrow / wide a dragged column may go, from what's in it (measured when the drag starts):
 *  - min: the header's full label + its sort / pin controls, and for the body:
 *      short values (numbers, dates, statuses — content up to 180px): their full width, so they're never cut;
 *      long text (names, products): the cell's fixed parts (picture, checkbox, icons, status) + ~96px of text, at
 *      least 140px. Below that a cell can't hold its parts on one line; above it text ends in an ellipsis.
 *  - max: the content's natural width plus room to breathe (+240px), capped at 720px.
 */
function naturalWidth(table: HTMLTableElement, cells: HTMLTableCellElement[], shortest = false): number {
  if (!cells.length || !table.parentElement) return 0;
  // an off-screen copy of the table holding just these cells, laid out at their natural (max-content) width
  const probe = table.cloneNode(false) as HTMLTableElement;
  probe.removeAttribute("style");
  // shortest: index.css collapses every bit of text and hides tag groups, so the width is just the cell's fixed parts
  // (picture, checkbox, icons, status mark, separators); columnBounds adds a short run of text to it.
  // A cell's own min-w-* class is ignored (inline min-width 0): it sets the default width, not the squeeze limit.
  probe.toggleAttribute("data-col-probe-min", shortest);
  Object.assign(probe.style, { position: "absolute", visibility: "hidden", left: "0", top: "0", width: "max-content", tableLayout: "auto", pointerEvents: "none" });
  const body = document.createElement("tbody");
  for (const cell of cells) {
    const tr = document.createElement("tr");
    const copy = cell.cloneNode(true) as HTMLTableCellElement;
    copy.removeAttribute("data-col-clipped");
    Object.assign(copy.style, { width: "", minWidth: "0px", maxWidth: "", overflow: "", textOverflow: "", position: "static", transform: "", left: "" });
    copy.querySelectorAll("[data-col-resize]").forEach((n) => n.remove());
    copy.querySelectorAll<HTMLElement>("[data-head-label]").forEach((n) => n.classList.remove("truncate"));
    tr.appendChild(copy);
    body.appendChild(tr);
  }
  probe.appendChild(body);
  table.parentElement.appendChild(probe);
  const w = Math.ceil(probe.getBoundingClientRect().width);
  probe.remove();
  return w;
}

function columnBounds(table: HTMLTableElement, th: HTMLTableCellElement, colIndex: number) {
  const bodyCells: HTMLTableCellElement[] = [];
  for (const row of Array.from(table.tBodies[0]?.rows ?? []).slice(0, 40)) {
    let c = 0;
    for (const cell of Array.from(row.cells)) {
      if (c === colIndex && cell.colSpan === 1) bodyCells.push(cell);
      c += cell.colSpan;
    }
  }
  const head = naturalWidth(table, [th]);
  const content = naturalWidth(table, bodyCells);
  const SHORT = 180;
  const TEXT = 96; // the run of text a squeezed long-text column still shows (then "…")
  const body = content <= SHORT ? content : Math.min(content, Math.max(140, naturalWidth(table, bodyCells, true) + TEXT));
  // max: the widest content / header plus a little air — no growing into empty space
  const min = Math.max(56, head, body);
  const max = Math.max(min, Math.min(Math.max(head, content) + 24, 720));
  return { min, max };
}

/** The drag is pushing past the column's min or max width: the column's right border, from below the header to the
 *  last row, lights up primary (a pulse, then held) for as long as the drag stays past the limit; it fades out when
 *  the drag comes back or ends. The header itself doesn't light up. */
function showLimit(th: HTMLTableCellElement): HTMLElement | null {
  const table = th.closest("table");
  const host = table?.parentElement;
  if (!table || !host) return null;
  if (getComputedStyle(host).position === "static") host.style.position = "relative";
  const hb = host.getBoundingClientRect();
  const cb = th.getBoundingClientRect();
  const tb = table.getBoundingClientRect();
  const headBottom = table.tHead ? table.tHead.getBoundingClientRect().bottom : tb.top;
  host.querySelectorAll(":scope > [data-col-limit-glow]").forEach((n) => n.remove());
  const glow = document.createElement("span");
  glow.setAttribute("data-col-limit-glow", "");
  glow.setAttribute("aria-hidden", "true");
  glow.style.left = `${cb.right - hb.left + host.scrollLeft - 1}px`;
  glow.style.top = `${headBottom - hb.top + host.scrollTop}px`;
  glow.style.height = `${Math.max(0, tb.bottom - headBottom)}px`;
  host.appendChild(glow);
  return glow;
}

function hideLimit(glow: HTMLElement | null) {
  if (!glow) return;
  glow.setAttribute("data-out", "");
  window.setTimeout(() => glow.remove(), 420);
}

/** Put a drag grip on each header cell (once) and re-apply remembered widths (new rows need them too). */
/** Cut (ellipsised) text in a squeezed column shows in full on hover: the nearest truncated element under the pointer
 *  gets a title with its text (one listener per table; titles a component set itself are left alone). */
function showCutTextOnHover(table: HTMLTableElement) {
  if (table.hasAttribute("data-col-titles")) return;
  table.setAttribute("data-col-titles", "");
  table.addEventListener("pointerover", (e) => {
    const target = e.target as HTMLElement | null;
    const cell = target?.closest<HTMLElement>("td[data-col-clipped]");
    if (!target || !cell) return;
    for (let el: HTMLElement | null = target; el && cell.contains(el); el = el.parentElement) {
      const cut = el.scrollWidth > el.clientWidth + 1;
      const auto = el.hasAttribute("data-auto-title");
      if (cut && (auto || !el.title)) {
        el.title = (el.textContent || "").replace(/\s+/g, " ").trim();
        el.setAttribute("data-auto-title", "");
        return;
      }
      if (!cut && auto) { el.removeAttribute("title"); el.removeAttribute("data-auto-title"); }
    }
  });
}

/** Where a header sits now (the Columns menu can move it after its grip was made). */
function columnIndex(th: HTMLTableCellElement): number {
  let n = 0;
  for (let p = th.previousElementSibling as HTMLTableCellElement | null; p; p = p.previousElementSibling as HTMLTableCellElement | null) n += p.colSpan;
  return n;
}

export function setupResizableColumns(table: HTMLTableElement, onChange: () => void) {
  const head = table.tHead?.rows[0];
  if (!head) return;
  showCutTextOnHover(table);
  // Columns moved or were hidden: blank rows are kept by position, so they'd hold another column's width.
  const order = Array.from(head.cells).map((h) => (h.textContent || "").trim()).join("|");
  if (table.dataset.colOrder !== order) {
    if (table.dataset.colOrder !== undefined) {
      table.querySelectorAll<HTMLElement>("tr[data-filler] > td").forEach((td) => { td.style.width = td.style.minWidth = td.style.maxWidth = ""; });
    }
    table.dataset.colOrder = order;
  }
  let c = 0;
  for (const th of Array.from(head.cells)) {
    const index = c;
    c += th.colSpan;
    if (th.colSpan !== 1 || th.querySelector("[role=checkbox]")) continue;
    let saved = readWidth(th);
    // a width saved before the content-based limits existed may be too narrow / wide: fit it once per header
    if (saved && !th.hasAttribute("data-col-fitted")) {
      th.setAttribute("data-col-fitted", "");
      const { min, max } = columnBounds(table, th, index);
      const fitted = Math.min(max, Math.max(min, saved));
      if (fitted !== saved) { saved = fitted; saveWidth(th, fitted); }
    }
    if (saved) applyWidth(table, index, saved);
    if (th.querySelector(":scope > [data-col-resize]")) continue;
    if (getComputedStyle(th).position === "static") th.style.position = "relative";
    const grip = document.createElement("span");
    grip.setAttribute("data-col-resize", "");
    grip.setAttribute("role", "separator");
    grip.setAttribute("aria-orientation", "vertical");
    grip.setAttribute("aria-label", "Drag to resize column, double-click to reset");
    grip.title = "Drag to resize · double-click to reset";
    grip.addEventListener("click", (e) => e.stopPropagation());
    grip.addEventListener("dblclick", (e) => {
      e.stopPropagation();
      saveWidth(th, null);
      applyWidth(table, columnIndex(th), null);
      onChange();
    });
    grip.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const startX = e.clientX;
      const startW = th.getBoundingClientRect().width;
      grip.setPointerCapture(e.pointerId);
      table.setAttribute("data-resizing", "");
      let glow: HTMLElement | null = null;
      const index = columnIndex(th);
      const { min, max } = columnBounds(table, th, index);
      const move = (ev: PointerEvent) => {
        const want = Math.round(startW + ev.clientX - startX);
        const w = Math.min(max, Math.max(min, want));
        applyWidth(table, index, w);
        const hit = want < min || want > max;
        if (hit && !glow) glow = showLimit(th);
        else if (!hit && glow) { hideLimit(glow); glow = null; }
        onChange();
      };
      const up = () => {
        grip.removeEventListener("pointermove", move);
        grip.removeEventListener("pointerup", up);
        grip.removeEventListener("pointercancel", up);
        table.removeAttribute("data-resizing");
        hideLimit(glow);
        glow = null;
        saveWidth(th, th.getBoundingClientRect().width);
      };
      grip.addEventListener("pointermove", move);
      grip.addEventListener("pointerup", up);
      grip.addEventListener("pointercancel", up);
    });
    th.appendChild(grip);
  }
}

/**
 * Line every copied cell up with its original (pinned / sticky / scrolled cells included). All the measuring happens
 * first and all the writing after: measuring a cell right after moving the previous one forced a fresh layout per
 * column (~60 ms a render on a wide table). A transform doesn't change offsetLeft, so the reads stay valid.
 */
function alignCopies(inner: HTMLTableElement, originals: HTMLTableCellElement[], copies: HTMLTableCellElement[]) {
  const n = Math.min(originals.length, copies.length);
  const innerLeft = inner.getBoundingClientRect().left;
  const shifts: number[] = [];
  for (let i = 0; i < n; i++) shifts.push(originals[i].getBoundingClientRect().left - (innerLeft + copies[i].offsetLeft));
  for (let i = 0; i < n; i++) {
    const c = copies[i];
    const dx = shifts[i];
    const transform = Math.abs(dx) < 0.5 ? "" : `translateX(${dx.toFixed(1)}px)`;
    if (c.style.transform !== transform) c.style.transform = transform;
    const z = originals[i].classList.contains("sticky") || originals[i].style.position === "sticky" ? "2" : "";
    if (c.style.zIndex !== z) c.style.zIndex = z;
    if (c.style.position !== "relative") c.style.position = "relative";
  }
}

/* ───── totals dock ───── */

/**
 * The totals row, docked to the bottom of the screen (the Campaign Creator footer's level) while the table's own
 * totals row is below the fold. It's a `position: fixed` copy of that row — so page scrolling can't move it — with
 * each cell lined up under its column and following the table's sideways scroll. When the table's end comes on
 * screen, the real row takes over and the dock slides away.
 */
export function createTotalsDock(table: HTMLTableElement) {
  let dock: HTMLDivElement | null = null;
  let inner: HTMLTableElement | null = null;
  let source: HTMLTableRowElement | null = null;
  const row = () => table.querySelector<HTMLTableRowElement>(":scope > tfoot[data-totals-foot] > tr");

  const destroy = () => {
    if (source) source.style.visibility = "";
    dock?.remove();
    dock = inner = source = null;
  };

  const place = () => {
    const tr = source;
    const scroller = table.parentElement;
    if (!dock || !inner || !tr || !scroller) return;
    const box = scroller.getBoundingClientRect();
    const dockH = dock.offsetHeight || 64;
    const dockTop = window.innerHeight - dockH;
    tr.style.visibility = "";
    // the cells are what stick to the scroll box's bottom (the <tr> itself keeps its natural place), so measure one
    const real = (tr.cells[0] ?? tr).getBoundingClientRect();
    const head = table.tHead?.getBoundingClientRect();
    // on while the real totals are below the dock and you're into the table (a couple of rows above the dock)
    const on = box.width > 0 && real.top > dockTop + 1 && (head ? head.bottom < dockTop - 96 : box.top < dockTop - 128);
    dock.classList.toggle("is-on", on);
    tr.style.visibility = on ? "hidden" : "";
    dock.style.left = `${box.left + scroller.clientLeft}px`;
    dock.style.width = `${scroller.clientWidth}px`;
    if (!on) return;
    // line every copied cell up with its original (pinned / sticky / scrolled cells included)
    alignCopies(inner, Array.from(tr.cells), Array.from(inner.tBodies[0]?.rows[0]?.cells ?? inner.querySelector("tr")!.cells));
  };

  /** Copy the current totals row (call after each render: values, columns or widths may have changed). */
  const rebuild = () => {
    const tr = row();
    if (!tr) return destroy();
    source = tr;
    if (!dock) {
      dock = document.createElement("div");
      dock.setAttribute("data-totals-dock", "");
      dock.setAttribute("aria-hidden", "true");
      inner = document.createElement("table");
      dock.appendChild(inner);
      document.body.appendChild(dock);
    }
    inner!.className = table.className;
    inner!.style.tableLayout = "fixed";
    inner!.style.width = `${table.offsetWidth}px`;
    const head = table.tHead?.rows[0];
    const cols = document.createElement("colgroup");
    if (head) for (const th of Array.from(head.cells)) {
      const w = th.getBoundingClientRect().width / th.colSpan;
      for (let i = 0; i < th.colSpan; i++) {
        const col = document.createElement("col");
        col.style.width = `${w}px`;
        cols.appendChild(col);
      }
    }
    const body = document.createElement("tbody");
    const copy = tr.cloneNode(true) as HTMLTableRowElement;
    copy.removeAttribute("style");
    const h = tr.getBoundingClientRect().height;
    if (h) copy.style.height = `${h}px`;
    for (const c of Array.from(copy.cells)) {
      c.style.left = "";
      c.style.transform = "";
      c.style.visibility = "";
    }
    body.appendChild(copy);
    inner!.replaceChildren(cols, body);
    place();
  };

  return { rebuild, place, destroy };
}

/**
 * The column heads, docked under the page's pinned bars (the page bar, and the page tabs if there are any) once the
 * table's own head scrolls up to them: a `position: fixed` copy, like the totals dock at the bottom, lined up with
 * each column and following the table's sideways scroll. Clicks on the copy (sort, menus) go to the real head. When
 * the table's end passes under the bars the copy slides away.
 */
export function createHeadDock(table: HTMLTableElement) {
  let dock: HTMLDivElement | null = null;
  let inner: HTMLTableElement | null = null;

  const destroy = () => {
    dock?.remove();
    dock = inner = null;
  };

  /** Where the pinned bars end: the lowest bottom of the page bar / page tabs above this table, in its scroller. */
  const ceiling = () => {
    const main = table.closest("main") ?? document.body;
    let line = main === document.body ? 0 : main.getBoundingClientRect().top;
    main.querySelectorAll<HTMLElement>("[data-app-taskbar], [data-sticky-tabs]").forEach((el) => {
      if (el.closest("[role=dialog]")) return;
      // the bar and tabs sit on a 10px ring of page background; the head docks just under the tabs' line
      const b = el.getBoundingClientRect().bottom + (el.hasAttribute("data-sticky-tabs") ? 0 : 10);
      if (b > line) line = b;
    });
    return line;
  };

  const place = () => {
    const head = table.tHead;
    const scroller = table.parentElement;
    if (!dock || !inner || !head || !scroller) return;
    const box = scroller.getBoundingClientRect();
    const top = ceiling();
    // The first head cell, not the thead: head cells are sticky inside a table that scrolls on its own, so they report
    // where they are actually drawn (the thead box scrolls away with the rows and would turn a second head on).
    const real = (head.rows[0]?.cells[0] ?? head).getBoundingClientRect();
    const dockH = dock.offsetHeight || real.height;
    // on while the real head is above the line and there are still rows below it
    const on = box.width > 0 && real.top < top - 0.5 && box.bottom > top + dockH + 48;
    dock.classList.toggle("is-on", on);
    dock.style.top = `${top}px`;
    dock.style.left = `${box.left + scroller.clientLeft}px`;
    dock.style.width = `${scroller.clientWidth}px`;
    if (!on) return;
    // Widths first, from the real head as it is now (columns resize after the copy is made: content, pins, drags), so
    // every copied cell is exactly as wide as its column and nothing shows between them.
    // (read every width first, then write: see alignCopies)
    const first = Array.from(head.rows[0].cells);
    const widths = first.map((th) => th.getBoundingClientRect().width / th.colSpan);
    const tableW = table.getBoundingClientRect().width;
    const cols = Array.from(inner.querySelectorAll("col"));
    let k = 0;
    first.forEach((th, i) => {
      for (let j = 0; j < th.colSpan && k < cols.length; j++, k++) {
        const w = `${widths[i]}px`;
        if (cols[k].style.width !== w) cols[k].style.width = w;
      }
    });
    if (inner.style.width !== `${tableW}px`) inner.style.width = `${tableW}px`;
    alignCopies(
      inner,
      Array.from(head.rows).flatMap((r) => Array.from(r.cells)),
      Array.from(inner.tHead?.rows ?? []).flatMap((r) => Array.from(r.cells)),
    );
  };

  /** A click on the copy goes to the same element in the real head (found by its child-index path). */
  const forward = (e: MouseEvent) => {
    const head = table.tHead;
    if (!inner?.tHead || !head) return;
    const path: number[] = [];
    let el = e.target as Element | null;
    while (el && el !== inner.tHead) {
      const parent: Element | null = el.parentElement;
      if (!parent) return;
      path.unshift(Array.prototype.indexOf.call(parent.children, el));
      el = parent;
    }
    let target: Element | undefined = head;
    for (const i of path) target = target?.children[i];
    if (target instanceof HTMLElement) {
      e.preventDefault();
      target.click();
    }
  };

  /** Copy the current head (call after each render: labels, sort marks, columns or widths may have changed). */
  const rebuild = () => {
    const head = table.tHead;
    if (!head || !head.rows.length) return destroy();
    if (!dock) {
      dock = document.createElement("div");
      dock.setAttribute("data-head-dock", "");
      dock.setAttribute("aria-hidden", "true");
      inner = document.createElement("table");
      dock.appendChild(inner);
      dock.addEventListener("click", forward);
      document.body.appendChild(dock);
    }
    inner!.className = table.className;
    inner!.setAttribute("data-variant", table.getAttribute("data-variant") ?? "primary");
    inner!.style.tableLayout = "fixed";
    inner!.style.width = `${table.offsetWidth}px`;
    const cols = document.createElement("colgroup");
    for (const th of Array.from(head.rows[0].cells)) {
      const w = th.getBoundingClientRect().width / th.colSpan;
      for (let i = 0; i < th.colSpan; i++) {
        const col = document.createElement("col");
        col.style.width = `${w}px`;
        cols.appendChild(col);
      }
    }
    const copy = head.cloneNode(true) as HTMLTableSectionElement;
    Array.from(copy.rows).forEach((r, i) => {
      const h = head.rows[i]?.getBoundingClientRect().height;
      if (h) r.style.height = `${h}px`;
      for (const c of Array.from(r.cells)) {
        c.style.left = "";
        c.style.transform = "";
      }
    });
    copy.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
    inner!.replaceChildren(cols, copy);
    place();
  };

  return { rebuild, place, destroy };
}

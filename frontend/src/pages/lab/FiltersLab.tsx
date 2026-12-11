import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AnxFilter, AnxClose, AnxEdit, AnxColumns, AnxExport, AnxDelta, AnxSort, AnxChevronRight, AnxRun, AnxBell, AnxSparkle, AnxMore,
} from "@/components/icons";
import { BarDivider, BarIconButton, SearchField } from "@/components/bars";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { EASE } from "@/lib/motion";
import { cn } from "@/lib/utils";

/*
  Filters lab: ten ways to show the filters applied to a table without dumping them on the table, while every applied
  filter stays one glance (or one hover) away. Each demo is live and keeps its own filters: remove one, Clear all, edit,
  and the rows really filter. Pick one by number; the winner goes into DataTableToolbar.
*/

/* ───────────── data ───────────── */

type Field = "name" | "status" | "type" | "spend" | "acos";
type ColKey = "name" | "status" | "type" | "spend" | "sales" | "acos" | "roas";
type Op = "is" | "contains" | ">";
type Rule = { id: string; field: Field; op: Op; value: string };
type Row = { id: string; name: string; status: "Enabled" | "Paused"; type: "SP" | "SB" | "SD"; spend: number; sales: number };

const ROWS: Row[] = [
  { id: "r1", name: "Brand – Exact – Core", status: "Enabled", type: "SP", spend: 1240, sales: 3320 },
  { id: "r2", name: "Brand Defense – Auto", status: "Enabled", type: "SP", spend: 880, sales: 2410 },
  { id: "r3", name: "Competitor Conquest", status: "Enabled", type: "SB", spend: 1530, sales: 4100 },
  { id: "r4", name: "Brand Video – Awareness", status: "Enabled", type: "SD", spend: 620, sales: 1700 },
  { id: "r5", name: "Generic – Broad", status: "Paused", type: "SP", spend: 940, sales: 2100 },
  { id: "r6", name: "Brand – Phrase – Long tail", status: "Enabled", type: "SP", spend: 310, sales: 1180 },
  { id: "r7", name: "Category – Kitchen", status: "Enabled", type: "SP", spend: 1820, sales: 7600 },
  { id: "r8", name: "Brand – Retarget", status: "Paused", type: "SD", spend: 450, sales: 980 },
];

const INITIAL: Rule[] = [
  { id: "status", field: "status", op: "is", value: "Enabled" },
  { id: "type", field: "type", op: "is", value: "SP" },
  { id: "acos", field: "acos", op: ">", value: "30" },
  { id: "spend", field: "spend", op: ">", value: "500" },
  { id: "name", field: "name", op: "contains", value: "brand" },
];

const COLS: { key: ColKey; label: string; num?: boolean }[] = [
  { key: "name", label: "Name" },
  { key: "status", label: "Status" },
  { key: "type", label: "Type" },
  { key: "spend", label: "Spend", num: true },
  { key: "sales", label: "Sales", num: true },
  { key: "acos", label: "ACOS", num: true },
  { key: "roas", label: "ROAS", num: true },
];

const FIELD_LABEL: Record<Field, string> = { name: "Name", status: "Status", type: "Type", spend: "Spend", acos: "ACOS" };
const OPTIONS: Partial<Record<Field, string[]>> = { status: ["Enabled", "Paused", "Archived"], type: ["SP", "SB", "SD"] };

const acosOf = (r: Row) => (r.sales ? (r.spend / r.sales) * 100 : 0);
const roasOf = (r: Row) => (r.spend ? r.sales / r.spend : 0);
const money = (n: number) => `$${Math.round(n).toLocaleString()}`;

function matches(row: Row, r: Rule) {
  switch (r.field) {
    case "status": return row.status === r.value;
    case "type": return row.type === r.value;
    case "name": return row.name.toLowerCase().includes(r.value.toLowerCase());
    case "spend": return row.spend > Number(r.value || 0);
    case "acos": return acosOf(row) > Number(r.value || 0);
  }
}

const valueText = (r: Rule) => (r.field === "acos" ? `${r.value}%` : r.field === "spend" ? `$${r.value}` : r.field === "name" ? `“${r.value}”` : r.value);
/** "is Enabled", "> 30%", "contains “brand”" */
const shortText = (r: Rule) => `${r.op} ${valueText(r)}`;
/** "Status is Enabled", "ACOS > 30%" */
const ruleText = (r: Rule) => `${FIELD_LABEL[r.field]} ${shortText(r)}`;

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-card";
const POP = "shadow-[0_18px_40px_-18px_rgb(16_20_60/0.4),0_2px_6px_-2px_rgb(16_20_60/0.12)] ring-1 ring-border";

/* ───────────── state ───────────── */

type FS = {
  rules: Rule[];
  remove: (id: string) => void;
  clear: () => void;
  update: (id: string, value: string) => void;
  keepThrough: (id: string) => void;
  reset: () => void;
};

function useFilterState(): FS {
  const [rules, setRules] = useState<Rule[]>(INITIAL);
  return {
    rules,
    remove: (id) => setRules((rs) => rs.filter((r) => r.id !== id)),
    clear: () => setRules([]),
    update: (id, value) => setRules((rs) => rs.map((r) => (r.id === id ? { ...r, value } : r))),
    keepThrough: (id) => setRules((rs) => rs.slice(0, rs.findIndex((r) => r.id === id) + 1)),
    reset: () => setRules(INITIAL),
  };
}

const visibleRows = (rules: Rule[], q = "") =>
  ROWS.filter((row) => rules.every((r) => matches(row, r)) && row.name.toLowerCase().includes(q.trim().toLowerCase()));

/* ───────────── shared pieces ───────────── */

/** Close on outside press or Escape. Any of `refs` counts as inside. */
function useDismiss(open: boolean, refs: RefObject<HTMLElement>[], close: () => void) {
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => !refs.some((r) => r.current?.contains(e.target as Node)) && close();
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, close]);
}

/** Open while hovered or focused (with a short grace so the pointer can cross a gap); a click pins it open. */
function useHoverOpen(delay = 160) {
  const [hover, setHover] = useState(false);
  const [pinned, setPinned] = useState(false);
  const t = useRef<number>();
  const show = () => { window.clearTimeout(t.current); setHover(true); };
  const hide = () => { window.clearTimeout(t.current); t.current = window.setTimeout(() => setHover(false), delay); };
  useEffect(() => () => window.clearTimeout(t.current), []);
  const close = useCallback(() => { window.clearTimeout(t.current); setHover(false); setPinned(false); }, []);
  const bind = {
    onPointerEnter: show,
    onPointerLeave: hide,
    onFocus: show,
    onBlur: (e: React.FocusEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) hide(); },
  };
  return { open: hover || pinned, pinned, togglePin: () => setPinned((p) => !p), close, bind };
}

/** The value control for one rule: a select for lists, a number for thresholds, text for "contains". */
function RuleEditor({ rule, onChange, autoFocus, bare }: { rule: Rule; onChange: (v: string) => void; autoFocus?: boolean; bare?: boolean }) {
  const opts = OPTIONS[rule.field];
  const well = cn("h-7 rounded-md border border-control-border bg-control px-2 text-xs text-foreground outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/15");
  return (
    <div className="flex items-center gap-1.5">
      {!bare && <span className="shrink-0 text-2xs text-muted-foreground">{FIELD_LABEL[rule.field]} {rule.op}</span>}
      {opts ? (
        <select aria-label={`${FIELD_LABEL[rule.field]} value`} autoFocus={autoFocus} value={rule.value} onChange={(e) => onChange(e.target.value)} className={cn(well, "min-w-0 flex-1")}>
          {opts.map((o) => <option key={o}>{o}</option>)}
        </select>
      ) : (
        <div className="relative min-w-0 flex-1">
          {rule.field === "spend" && <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-2xs text-muted-foreground">$</span>}
          <input
            aria-label={`${FIELD_LABEL[rule.field]} value`}
            autoFocus={autoFocus}
            type={rule.op === ">" ? "number" : "text"}
            value={rule.value}
            onChange={(e) => onChange(e.target.value)}
            className={cn(well, "w-full", rule.field === "spend" && "pl-5", rule.field === "acos" && "pr-6")}
          />
          {rule.field === "acos" && <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-2xs text-muted-foreground">%</span>}
        </div>
      )}
    </div>
  );
}

function IconBtn({ label, onClick, children, className }: { label: string; onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn("flex h-5 w-5 shrink-0 items-center justify-center rounded text-muted-foreground transition-colors duration-press hover:bg-hover hover:text-foreground", FOCUS, className)}
    >
      {children}
    </button>
  );
}

function ClearAll({ f, className }: { f: FS; className?: string }) {
  if (!f.rules.length) return null;
  return (
    <button type="button" onClick={f.clear} className={cn("rounded px-1.5 py-0.5 text-2xs font-medium text-muted-foreground transition-colors duration-press hover:bg-hover hover:text-foreground", FOCUS, className)}>
      Clear all
    </button>
  );
}

/** After a remove, keep keyboard focus inside the list instead of dropping it on <body>. */
function useRefocus(ref: RefObject<HTMLElement>) {
  return () => requestAnimationFrame(() => {
    const el = ref.current;
    if (!el) return;
    const next = el.querySelector<HTMLElement>("button, input, select");
    (next ?? el).focus();
  });
}

/** The full list: field · rule · edit · remove, with a count and Clear all. */
function RuleList({ f, title = true, className }: { f: FS; title?: boolean; className?: string }) {
  const [editing, setEditing] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const refocus = useRefocus(ref);
  const shown = visibleRows(f.rules).length;
  return (
    <div ref={ref} tabIndex={-1} className={cn("outline-none", className)}>
      {title && (
        <div className="flex h-7 items-center justify-between gap-2 px-1.5">
          <span className="text-2xs text-muted-foreground">
            {f.rules.length ? <>{f.rules.length} {f.rules.length === 1 ? "filter" : "filters"} · {shown} of {ROWS.length} rows</> : "No filters applied"}
          </span>
          <ClearAll f={f} />
        </div>
      )}
      <ul className="space-y-0.5">
        {f.rules.map((r) => (
          <li key={r.id} className="rounded-md px-1.5 py-1 hover:bg-hover">
            {editing === r.id ? (
              <div className="flex items-center gap-1">
                <div className="min-w-0 flex-1"><RuleEditor rule={r} autoFocus onChange={(v) => f.update(r.id, v)} /></div>
                <button type="button" onClick={() => setEditing(null)} className={cn("h-6 rounded px-1.5 text-2xs font-medium text-primary-text hover:bg-primary/10", FOCUS)}>Done</button>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs">
                <span className="w-12 shrink-0 text-2xs text-muted-foreground">{FIELD_LABEL[r.field]}</span>
                <span className="min-w-0 flex-1 truncate text-foreground">{shortText(r)}</span>
                <IconBtn label={`Edit ${ruleText(r)}`} onClick={() => setEditing(r.id)}><AnxEdit className="h-3 w-3" /></IconBtn>
                <IconBtn label={`Remove ${ruleText(r)}`} onClick={() => { f.remove(r.id); refocus(); }}><AnxClose className="h-3 w-3" /></IconBtn>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A removable chip. */
function RuleChip({ rule, onRemove, className }: { rule: Rule; onRemove: () => void; className?: string }) {
  return (
    <span className={cn("inline-flex h-6 items-center gap-1 rounded-full border border-border bg-card pl-2.5 pr-0.5 text-2xs text-foreground", className)}>
      <span className="text-muted-foreground">{FIELD_LABEL[rule.field]}</span> {shortText(rule)}
      <IconBtn label={`Remove ${ruleText(rule)}`} onClick={onRemove} className="rounded-full"><AnxClose className="h-2.5 w-2.5" /></IconBtn>
    </span>
  );
}

/** Animation presets that fall back to a plain fade under reduced motion. */
function usePresets() {
  const reduce = !!useReducedMotion();
  const t = { duration: 0.24, ease: EASE };
  return {
    reduce,
    t,
    fade: { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.16 } },
  };
}

/* ───────────── the mock table card ───────────── */

type CardProps = {
  f: FS;
  /** Replaces the plain Filter tool. */
  filterTool?: ReactNode;
  /** Extra controls after the search. */
  left?: ReactNode;
  /** Between the toolbar and the table. */
  above?: ReactNode;
  /** Absolutely positioned over the top of the table. */
  overlay?: ReactNode;
  /** Absolutely positioned on the card itself (edge tabs, drawers). */
  edge?: ReactNode;
  /** Something inside each column head, after the label. */
  headMark?: (col: ColKey) => ReactNode;
  /** A second header row. */
  headRow?: ReactNode;
  /** Under the table, inside the card. */
  bottom?: ReactNode;
};

function MockCard({ f, filterTool, left, above, overlay, edge, headMark, headRow, bottom }: CardProps) {
  const [q, setQ] = useState("");
  const rows = visibleRows(f.rules, q);
  const n = f.rules.length;
  return (
    <div className="relative rounded-xl border border-border bg-card shadow-[0_1px_2px_rgb(16_20_60/0.06)]">
      {edge}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-2 pt-3">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <SearchField value={q} onChange={setQ} placeholder="Search campaigns…" />
          {left}
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <BarIconButton icon={AnxDelta} label="Show deltas" hint="Change vs the previous period" />
          <BarIconButton icon={AnxSort} label="Group by" />
          {filterTool ?? <BarIconButton icon={AnxFilter} label="Filter" hint={n ? `${n} applied` : undefined} active={n > 0} badge={n} />}
          <BarIconButton icon={AnxColumns} label="Columns" />
          <BarDivider />
          <BarIconButton icon={AnxExport} label="Export" />
        </div>
      </div>
      {above}
      <div className="relative">
        {overlay}
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              {COLS.map((c) => (
                <TableHead key={c.key} className={cn(c.num && "text-right")}>
                  {headMark ? (
                    <span className={cn("inline-flex items-center gap-1", c.num && "flex-row-reverse")}>
                      {c.label}
                      {headMark(c.key)}
                    </span>
                  ) : c.label}
                </TableHead>
              ))}
            </TableRow>
            {headRow}
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-medium text-foreground">{r.name}</TableCell>
                <TableCell>
                  <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <span aria-hidden className={cn("h-1.5 w-1.5 rounded-full", r.status === "Enabled" ? "bg-primary" : "bg-muted-foreground/40")} />
                    {r.status}
                  </span>
                </TableCell>
                <TableCell><span className="rounded bg-muted px-1.5 py-0.5 text-2xs text-muted-foreground">{r.type}</span></TableCell>
                <TableCell className="text-right">{money(r.spend)}</TableCell>
                <TableCell className="text-right">{money(r.sales)}</TableCell>
                <TableCell className="text-right">{acosOf(r).toFixed(1)}%</TableCell>
                <TableCell className="text-right">{roasOf(r).toFixed(2)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {bottom}
    </div>
  );
}

/* ───────────── 1 · Filter lens badge ───────────── */

function CountRing({ n }: { n: number }) {
  if (!n) return null;
  const R = 17;
  const C = 2 * Math.PI * R;
  const gap = n > 1 ? 3.5 : 0;
  const seg = C / n - gap;
  return (
    <svg aria-hidden viewBox="0 0 40 40" className="pointer-events-none absolute -inset-1 h-10 w-10 -rotate-90">
      <circle cx="20" cy="20" r={R} fill="none" stroke="hsl(var(--primary))" strokeOpacity={0.7} strokeWidth="1.75" strokeLinecap="round" strokeDasharray={`${seg} ${gap}`} />
    </svg>
  );
}

function LensBadge({ f }: { f: FS }) {
  const h = useHoverOpen(180);
  const { reduce, t, fade } = usePresets();
  const btn = useRef<HTMLDivElement>(null);
  const shelf = useRef<HTMLDivElement>(null);
  const n = f.rules.length;
  const refocus = useRefocus(shelf);
  useDismiss(h.open, [btn, shelf], h.close);
  return (
    <MockCard
      f={f}
      filterTool={
        <div ref={btn} className="relative" {...h.bind}>
          <BarIconButton
            icon={AnxFilter}
            label="Filter"
            hint={n ? `${n} applied · hover to see them` : undefined}
            tooltipSide="top"
            active={n > 0}
            aria-expanded={h.open}
            onClick={h.togglePin}
          />
          <CountRing n={n} />
        </div>
      }
      overlay={
        <AnimatePresence>
          {h.open && (
            <motion.div
              ref={shelf}
              {...h.bind}
              role="region"
              aria-label="Applied filters"
              className={cn("absolute right-3 top-1 z-30 w-[min(520px,calc(100%-24px))] rounded-xl bg-card/80 p-2 backdrop-blur-md", POP)}
              {...(reduce ? fade : {
                initial: { opacity: 0, y: -6, clipPath: "inset(0 0 100% 0 round 12px)" },
                animate: { opacity: 1, y: 0, clipPath: "inset(0 0 0% 0 round 12px)" },
                exit: { opacity: 0, y: -4, clipPath: "inset(0 0 100% 0 round 12px)" },
                transition: t,
              })}
            >
              <div className="mb-1.5 flex items-center justify-between px-1">
                <span className="text-2xs text-muted-foreground">{n ? `${n} filters · ${visibleRows(f.rules).length} of ${ROWS.length} rows` : "No filters applied"}</span>
                <ClearAll f={f} />
              </div>
              <div className="flex flex-wrap gap-1.5">
                <AnimatePresence initial={false}>
                  {f.rules.map((r) => (
                    <motion.span key={r.id} layout={!reduce} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: reduce ? 1 : 0.9 }} transition={t}>
                      <RuleChip rule={r} onRemove={() => { f.remove(r.id); refocus(); }} className="bg-surface/70" />
                    </motion.span>
                  ))}
                </AnimatePresence>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      }
    />
  );
}

/* ───────────── 2 · Sentence line ───────────── */

function Phrase({ rule, f, children }: { rule: Rule; f: FS; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "rounded-sm text-foreground underline decoration-border decoration-dotted underline-offset-4 transition-colors duration-press hover:decoration-primary data-[state=open]:text-primary-text data-[state=open]:decoration-primary",
            FOCUS,
          )}
        >
          {children}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 space-y-2 p-2.5">
        <RuleEditor rule={rule} autoFocus onChange={(v) => f.update(rule.id, v)} />
        <div className="flex items-center justify-between">
          <button type="button" onClick={() => { f.remove(rule.id); setOpen(false); }} className={cn("rounded px-1.5 py-0.5 text-2xs font-medium text-muted-foreground hover:bg-hover hover:text-foreground", FOCUS)}>
            Remove
          </button>
          <button type="button" onClick={() => setOpen(false)} className={cn("rounded px-1.5 py-0.5 text-2xs font-medium text-primary-text hover:bg-primary/10", FOCUS)}>Done</button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function SentenceLine({ f }: { f: FS }) {
  const adj = f.rules.filter((r) => r.field === "status" || r.field === "type");
  const clauses = f.rules.filter((r) => !(r.field === "status" || r.field === "type"));
  const clauseText = (r: Rule) => (r.field === "acos" ? ruleText(r) : `${FIELD_LABEL[r.field].toLowerCase()} ${shortText(r)}`);
  const shown = visibleRows(f.rules).length;
  return (
    <MockCard
      f={f}
      above={
        <p className="flex flex-wrap items-baseline gap-x-1 px-3 pb-2 text-xs text-muted-foreground" aria-live="polite">
          <span>Showing</span>
          {f.rules.length === 0 && <span>all</span>}
          {adj.map((r) => <Phrase key={r.id} rule={r} f={f}>{r.field === "status" ? r.value.toLowerCase() : r.value}</Phrase>)}
          <span>campaigns</span>
          {clauses.length > 0 && <span>where</span>}
          {clauses.map((r, i) => (
            <span key={r.id} className="inline-flex items-baseline gap-x-1">
              <Phrase rule={r} f={f}>{clauseText(r)}</Phrase>
              {i < clauses.length - 2 && <span className="-ml-1">,</span>}
              {i === clauses.length - 2 && <span>and</span>}
            </span>
          ))}
          <span className="text-faint">· {shown} of {ROWS.length}</span>
          <ClearAll f={f} className="ml-1" />
        </p>
      }
    />
  );
}

/* ───────────── 3 · Column-head marks ───────────── */

function HeadMark({ rule, f }: { rule: Rule; f: FS }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Filtered: ${ruleText(rule)}. Edit or remove`}
          title={ruleText(rule)}
          className={cn("flex h-4 w-4 items-center justify-center rounded bg-primary/10 text-primary-text transition-colors duration-press hover:bg-primary/20 data-[state=open]:bg-primary data-[state=open]:text-primary-foreground", FOCUS)}
        >
          <AnxFilter className="h-2.5 w-2.5" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-60 space-y-2 p-2.5 normal-case tracking-normal">
        <p className="text-2xs text-muted-foreground">Filtering this column</p>
        <RuleEditor rule={rule} autoFocus onChange={(v) => f.update(rule.id, v)} />
        <div className="flex items-center justify-between">
          <button type="button" onClick={() => { f.remove(rule.id); setOpen(false); }} className={cn("rounded px-1.5 py-0.5 text-2xs font-medium text-muted-foreground hover:bg-hover hover:text-foreground", FOCUS)}>
            Remove filter
          </button>
          <button type="button" onClick={() => { f.clear(); setOpen(false); }} className={cn("rounded px-1.5 py-0.5 text-2xs text-muted-foreground hover:bg-hover hover:text-foreground", FOCUS)}>
            Clear all ({f.rules.length})
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function ColumnMarks({ f }: { f: FS }) {
  const n = f.rules.length;
  const colKeys = COLS.map((c) => c.key as string);
  const offColumn = f.rules.filter((r) => !colKeys.includes(r.field));
  return (
    <MockCard
      f={f}
      headMark={(col) => f.rules.filter((r) => r.field === col).map((r) => <HeadMark key={r.id} rule={r} f={f} />)}
      filterTool={
        <span className="inline-flex items-center">
          <Popover>
            <PopoverTrigger asChild>
              <BarIconButton icon={AnxFilter} label="Filter" hint={n ? `${n} applied · marked on their columns` : undefined} active={n > 0} />
            </PopoverTrigger>
            <PopoverContent align="end" className="w-72 p-1.5"><RuleList f={f} /></PopoverContent>
          </Popover>
          {offColumn.length > 0 && <span className="text-2xs text-muted-foreground" title={offColumn.map(ruleText).join(", ")}>+{offColumn.length}</span>}
        </span>
      }
    />
  );
}

/* ───────────── 4 · Stacked deck ───────────── */

function StackedDeck({ f }: { f: FS }) {
  const h = useHoverOpen(220);
  const { reduce, t } = usePresets();
  const wrap = useRef<HTMLDivElement>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const refocus = useRefocus(wrap);
  useDismiss(h.open, [wrap], () => { h.close(); setEditing(null); });
  const n = f.rules.length;
  const W = 148;
  const PILL = 92;
  const items: (Rule | "clear")[] = n ? [...f.rules, "clear"] : [];
  return (
    <MockCard
      f={f}
      filterTool={
        <div ref={wrap} className="relative mx-1 h-7" style={{ width: PILL }} {...h.bind}>
          {/* the cards behind the pill */}
          {items.map((it, i) => {
            const depth = Math.min(items.length - 1 - i, 2);
            const clear = it === "clear";
            const cw = clear ? 72 : W;
            const fannedX = -items.slice(i + 1).reduce((s, x) => s + (x === "clear" ? 72 : W) + 6, 0);
            return (
              <motion.div
                key={clear ? "clear" : it.id}
                className={cn("absolute right-0 top-0 rounded-lg border border-border bg-card", h.open ? "pointer-events-auto" : "pointer-events-none", h.open && "shadow-[0_10px_24px_-14px_rgb(16_20_60/0.4)]")}
                style={{ zIndex: h.open ? 40 + i : 10 - depth }}
                initial={false}
                animate={
                  h.open
                    ? reduce
                      ? { x: fannedX, y: 36, width: cw, height: 54, rotate: 0, opacity: 1 }
                      : { x: fannedX, y: 36, width: cw, height: 54, rotate: 0, opacity: 1, transition: { ...t, delay: (items.length - 1 - i) * 0.03 } }
                    : { x: depth * 3, y: -depth * 3, width: PILL, height: 28, rotate: 0, opacity: depth > 0 ? 1 : 0 }
                }
                transition={reduce ? { duration: 0 } : t}
              >
                <AnimatePresence>
                  {h.open && (
                    <motion.div className="flex h-full flex-col justify-center gap-0.5 px-2" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: reduce ? 0 : 0.12 } }} exit={{ opacity: 0, transition: { duration: 0.08 } }}>
                      {clear ? (
                        <button type="button" onClick={() => { f.clear(); h.close(); }} className={cn("h-full rounded text-2xs font-medium text-muted-foreground hover:text-foreground", FOCUS)}>Clear all</button>
                      ) : editing === it.id ? (
                        <div className="flex items-center gap-1">
                          <div className="min-w-0 flex-1"><RuleEditor bare rule={it} autoFocus onChange={(v) => f.update(it.id, v)} /></div>
                          <IconBtn label="Done editing" onClick={() => setEditing(null)}><AnxChevronRight className="h-3 w-3" /></IconBtn>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center justify-between">
                            <span className="text-2xs text-muted-foreground">{FIELD_LABEL[it.field]}</span>
                            <span className="flex">
                              <IconBtn label={`Edit ${ruleText(it)}`} onClick={() => setEditing(it.id)}><AnxEdit className="h-3 w-3" /></IconBtn>
                              <IconBtn label={`Remove ${ruleText(it)}`} onClick={() => { f.remove(it.id); refocus(); }}><AnxClose className="h-3 w-3" /></IconBtn>
                            </span>
                          </div>
                          <span className="truncate text-xs text-foreground">{shortText(it)}</span>
                        </>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
          {h.open && <span aria-hidden className="absolute inset-x-0 top-full h-3" />}
          <button
            type="button"
            aria-expanded={h.open}
            aria-label={n ? `${n} filters applied. Show them` : "No filters applied"}
            onClick={h.togglePin}
            className={cn(
              "relative z-20 flex h-7 w-full items-center justify-center gap-1.5 rounded-lg border text-xs font-medium transition-colors duration-press",
              n ? "border-primary/25 bg-card text-primary-text hover:bg-primary/5" : "border-border bg-card text-muted-foreground",
              FOCUS,
            )}
          >
            <AnxFilter className="h-3.5 w-3.5" />
            {n ? `${n} ${n === 1 ? "filter" : "filters"}` : "Filter"}
          </button>
        </div>
      }
    />
  );
}

/* ───────────── 5 · Liquid drop ───────────── */

function LiquidDrop({ f }: { f: FS }) {
  const [open, setOpen] = useState(false);
  const { reduce } = usePresets();
  const drop = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, [drop, panel], close);
  const n = f.rules.length;
  const PW = 300;
  // the panel's real height (rows can wrap or open an editor), so the liquid shape matches the content
  const inner = useRef<HTMLDivElement>(null);
  const [H, setH] = useState(16 + 28 + Math.max(n, 1) * 32);
  useLayoutEffect(() => {
    if (!open) return;
    const el = inner.current;
    if (!el) return;
    const measure = () => setH(el.offsetHeight + 16);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open]);
  const pour = { type: "spring" as const, stiffness: 260, damping: 26 };
  const dim = "flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground/70";
  return (
    <MockCard
      f={f}
      bottom={
        <div className="relative flex h-16 items-center justify-center border-t border-border/60">
          {/* the pour: plain shapes under the goo filter, then crisp content on top */}
          <AnimatePresence>
            {open && (
              <div className="pointer-events-none absolute bottom-[44px] left-1/2 z-40 -translate-x-1/2" style={{ width: PW + 40, height: H + 40 }}>
                {!reduce && (
                  <div className="absolute inset-0" style={{ filter: "drop-shadow(0 14px 22px rgb(16 20 60 / 0.16)) drop-shadow(0 1px 3px rgb(16 20 60 / 0.1))" }}>
                    <div className="absolute inset-0" style={{ filter: "url(#flab-goo)" }}>
                      <motion.div
                        className="absolute bottom-0 left-1/2 bg-card"
                        style={{ x: "-50%" }}
                        initial={{ width: 22, height: 22, borderRadius: 11, y: 10 }}
                        animate={{ width: PW, height: H, borderRadius: 14, y: -18 }}
                        exit={{ width: 22, height: 22, borderRadius: 11, y: 10, transition: { duration: 0.28, ease: EASE } }}
                        transition={pour}
                      />
                      {[0, 1, 2].map((i) => (
                        <motion.div
                          key={i}
                          className="absolute bottom-0 left-1/2 rounded-full bg-card"
                          style={{ x: "-50%" }}
                          initial={{ width: 18, height: 18, y: 8, opacity: 1 }}
                          animate={{ width: [18, 12 - i * 2, 0], height: [18, 12 - i * 2, 0], y: [8, -6 - i * 5, -12 - i * 6] }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.5, ease: EASE, delay: i * 0.04 }}
                        />
                      ))}
                    </div>
                  </div>
                )}
                <motion.div
                  ref={panel}
                  role="dialog"
                  aria-label="Applied filters"
                  className={cn("pointer-events-auto absolute bottom-[18px] left-1/2 -translate-x-1/2 rounded-[14px] p-2", reduce && cn("bg-card", POP))}
                  style={{ width: PW, height: H }}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1, transition: { delay: reduce ? 0 : 0.2, duration: 0.16 } }}
                  exit={{ opacity: 0, transition: { duration: 0.1 } }}
                >
                  <div ref={inner}><RuleList f={f} /></div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>
          <div className="relative z-50 flex h-10 items-center gap-0.5 rounded-full bg-card px-1.5 shadow-[0_10px_24px_-14px_rgb(16_20_60/0.45)] ring-1 ring-border">
            <span aria-hidden className={dim}><AnxRun className="h-3.5 w-3.5" /></span>
            <span aria-hidden className={dim}><AnxBell className="h-3.5 w-3.5" /></span>
            <button
              ref={drop}
              type="button"
              aria-expanded={open}
              aria-label={n ? `${n} filters applied. ${open ? "Hide" : "Show"} them` : "No filters applied"}
              onClick={() => setOpen((o) => !o)}
              className={cn("relative mx-1 flex h-7 w-7 items-center justify-center", FOCUS, "rounded-full")}
            >
              <span aria-hidden className={cn("absolute inset-0.5 -rotate-45 transition-colors duration-press", n ? "bg-primary" : "bg-muted")} style={{ borderRadius: "50% 0 50% 50%" }} />
              <span className={cn("relative text-2xs font-semibold tabular-nums", n ? "text-primary-foreground" : "text-muted-foreground")}>{n || <AnxFilter className="h-3 w-3" />}</span>
            </button>
            <span aria-hidden className={dim}><AnxSparkle className="h-3.5 w-3.5" /></span>
            <span aria-hidden className={dim}><AnxMore className="h-3.5 w-3.5" /></span>
          </div>
        </div>
      }
    />
  );
}

/* ───────────── 6 · Ghost row ───────────── */

function GhostRow({ f }: { f: FS }) {
  const { reduce, t } = usePresets();
  const ref = useRef<HTMLTableRowElement>(null);
  const refocus = useRefocus(ref);
  return (
    <MockCard
      f={f}
      headRow={
        f.rules.length > 0 ? (
          <tr ref={ref} className="border-b border-border/60 bg-muted/40" aria-label="Applied filters">
            {COLS.map((c, i) => {
              const rs = f.rules.filter((r) => r.field === c.key);
              const last = i === COLS.length - 1;
              return (
                <th key={c.key} scope="col" className={cn("h-7 px-2 py-0.5 text-left align-middle font-normal first:pl-3 last:pr-3", c.num && "text-right")}>
                  <span className={cn("inline-flex flex-wrap items-center gap-1", c.num && "justify-end")}>
                    <AnimatePresence initial={false}>
                      {rs.map((r) => (
                        <motion.span
                          key={r.id}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0, x: reduce ? 0 : -4 }}
                          transition={t}
                          className="inline-flex h-5 items-center gap-0.5 rounded pl-1 text-2xs text-muted-foreground"
                        >
                          <AnxFilter aria-hidden className="h-2.5 w-2.5 opacity-60" />
                          {shortText(r)}
                          <IconBtn label={`Remove ${ruleText(r)}`} onClick={() => { f.remove(r.id); refocus(); }} className="h-4 w-4"><AnxClose className="h-2.5 w-2.5" /></IconBtn>
                        </motion.span>
                      ))}
                    </AnimatePresence>
                    {last && <ClearAll f={f} />}
                  </span>
                </th>
              );
            })}
          </tr>
        ) : null
      }
    />
  );
}

/* ───────────── 7 · Side tab ───────────── */

function SideTab({ f }: { f: FS }) {
  const h = useHoverOpen(200);
  const { reduce, t, fade } = usePresets();
  const tab = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLDivElement>(null);
  useDismiss(h.open, [tab, drawer], h.close);
  const n = f.rules.length;
  return (
    <MockCard
      f={f}
      edge={
        <>
          <button
            ref={tab}
            type="button"
            {...h.bind}
            onClick={h.togglePin}
            aria-expanded={h.open}
            aria-label={n ? `${n} filters applied. Show them` : "No filters applied"}
            className={cn(
              "absolute right-full top-14 flex w-6 flex-col items-center gap-1.5 rounded-l-md border border-r-0 border-border py-2 text-2xs font-medium transition-colors duration-press",
              h.open ? "bg-card text-primary-text" : "bg-surface text-muted-foreground hover:text-foreground",
              FOCUS,
            )}
          >
            <span className="[writing-mode:vertical-rl] rotate-180">Filters</span>
            <span className={cn("flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 tabular-nums", n ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>{n}</span>
          </button>
          <AnimatePresence>
            {h.open && (
              <motion.div
                ref={drawer}
                {...h.bind}
                role="region"
                aria-label="Applied filters"
                className="absolute bottom-0 left-0 top-12 z-30 w-64 overflow-hidden rounded-bl-xl border-r border-border bg-card p-1.5 shadow-[14px_0_30px_-20px_rgb(16_20_60/0.45)]"
                {...(reduce ? fade : {
                  initial: { opacity: 0, x: -16, clipPath: "inset(0 100% 0 0)" },
                  animate: { opacity: 1, x: 0, clipPath: "inset(0 0% 0 0)" },
                  exit: { opacity: 0, x: -12, clipPath: "inset(0 100% 0 0)" },
                  transition: t,
                })}
              >
                <RuleList f={f} />
              </motion.div>
            )}
          </AnimatePresence>
        </>
      }
    />
  );
}

/* ───────────── 8 · Count + rotating ticker ───────────── */

function Ticker({ f }: { f: FS }) {
  const [i, setI] = useState(0);
  const [hover, setHover] = useState(false);
  const [open, setOpen] = useState(false);
  const { reduce } = usePresets();
  const n = f.rules.length;
  const paused = hover || open || n < 2;
  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => setI((x) => x + 1), 2200);
    return () => window.clearInterval(id);
  }, [paused]);
  const cur = n ? f.rules[i % n] : null;
  return (
    <MockCard
      f={f}
      left={
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              onPointerEnter={() => setHover(true)}
              onPointerLeave={() => setHover(false)}
              onFocus={() => setHover(true)}
              onBlur={() => setHover(false)}
              aria-label={n ? `${n} filters applied: ${f.rules.map(ruleText).join(", ")}. Show all` : "No filters applied"}
              className={cn("flex h-7 w-52 shrink-0 items-center gap-2 rounded-full border border-border bg-card pl-1 pr-2.5 text-xs transition-colors duration-press hover:bg-hover data-[state=open]:bg-selected", FOCUS)}
            >
              <span className={cn("flex h-5 min-w-[20px] items-center justify-center gap-1 rounded-full px-1.5 text-2xs font-semibold tabular-nums", n ? "bg-primary/10 text-primary-text" : "bg-muted text-muted-foreground")}>
                <AnxFilter aria-hidden className="h-2.5 w-2.5" />{n}
              </span>
              <span aria-hidden className="relative h-4 min-w-0 flex-1 overflow-hidden text-left">
                <AnimatePresence initial={false} mode="popLayout">
                  <motion.span
                    key={cur ? `${cur.id}-${i}` : "none"}
                    className="absolute inset-0 truncate leading-4 text-muted-foreground"
                    initial={reduce ? { opacity: 0 } : { y: "100%", opacity: 0 }}
                    animate={reduce ? { opacity: 1 } : { y: "0%", opacity: 1 }}
                    exit={reduce ? { opacity: 0 } : { y: "-100%", opacity: 0 }}
                    transition={{ duration: reduce ? 0.16 : 0.36, ease: EASE }}
                  >
                    {cur ? <><span className="text-foreground">{FIELD_LABEL[cur.field]}</span> {shortText(cur)}</> : "No filters"}
                  </motion.span>
                </AnimatePresence>
              </span>
              {n > 1 && <span aria-hidden className={cn("h-1.5 w-1.5 shrink-0 rounded-full transition-opacity", paused ? "bg-muted-foreground/40" : "bg-highlight")} title={paused ? "Paused" : "Cycling"} />}
            </button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-72 p-1.5"><RuleList f={f} /></PopoverContent>
        </Popover>
      }
    />
  );
}

/* ───────────── 9 · Segmented breadcrumb ───────────── */

function Breadcrumb({ f }: { f: FS }) {
  const [expanded, setExpanded] = useState(false);
  const { reduce, t } = usePresets();
  const rules = f.rules;
  const collapse = !expanded && rules.length > 3;
  // root › first … last two
  const shown: (Rule | "gap")[] = collapse ? [rules[0], "gap", ...rules.slice(-2)] : rules;
  const hidden = collapse ? rules.length - 3 : 0;
  const crumb = cn("rounded px-1 py-0.5 transition-colors duration-press hover:bg-hover hover:text-foreground", FOCUS);
  return (
    <MockCard
      f={f}
      above={
        <nav aria-label="Applied filters" className="flex items-center gap-2 px-3 pb-2">
          <ol className="flex min-w-0 flex-1 flex-wrap items-center gap-0.5 text-xs text-muted-foreground">
            <li>
              {rules.length ? (
                <button type="button" title="Back to all campaigns (clears filters)" onClick={f.clear} className={crumb}>All campaigns</button>
              ) : (
                <span aria-current="page" className="px-1 font-medium text-foreground">All campaigns</span>
              )}
            </li>
            <AnimatePresence initial={false}>
              {shown.map((s, i) => {
                const last = i === shown.length - 1;
                const key = s === "gap" ? "gap" : s.id;
                return (
                  <motion.li key={key} layout={!reduce} className="flex items-center gap-0.5" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={t}>
                    <AnxChevronRight aria-hidden className="h-3 w-3 text-faint" />
                    {s === "gap" ? (
                      <button type="button" aria-label={`Show ${hidden} hidden steps`} title={rules.slice(1, -2).map(ruleText).join(" › ")} onClick={() => setExpanded(true)} className={crumb}>…</button>
                    ) : last ? (
                      <span aria-current="page" className="inline-flex items-center gap-0.5 rounded bg-muted py-0.5 pl-1.5 pr-0.5 font-medium text-foreground">
                        {ruleText(s)}
                        <IconBtn label={`Remove ${ruleText(s)}`} onClick={() => f.remove(s.id)} className="h-4 w-4"><AnxClose className="h-2.5 w-2.5" /></IconBtn>
                      </span>
                    ) : (
                      <button type="button" title="Keep filters up to here" onClick={() => { f.keepThrough(s.id); setExpanded(false); }} className={crumb}>{ruleText(s)}</button>
                    )}
                  </motion.li>
                );
              })}
            </AnimatePresence>
            {expanded && rules.length > 3 && (
              <li><button type="button" onClick={() => setExpanded(false)} className={cn(crumb, "text-2xs text-faint")}>collapse</button></li>
            )}
          </ol>
          <span className="shrink-0 text-2xs text-faint">{visibleRows(rules).length} of {ROWS.length}</span>
          <ClearAll f={f} />
        </nav>
      }
    />
  );
}

/* ───────────── 10 · Totals-dock summary ───────────── */

function TotalsDock({ f }: { f: FS }) {
  const [open, setOpen] = useState(false);
  const { reduce, t, fade } = usePresets();
  const dock = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, [dock], close);
  const n = f.rules.length;
  const rows = visibleRows(f.rules);
  const spend = rows.reduce((s, r) => s + r.spend, 0);
  const sales = rows.reduce((s, r) => s + r.sales, 0);
  const stat = (k: string, v: string) => (
    <span className="flex items-baseline gap-1.5"><span className="text-2xs uppercase tracking-wide text-muted-foreground">{k}</span><span className="tabular-nums text-foreground">{v}</span></span>
  );
  return (
    <MockCard
      f={f}
      bottom={
        <div ref={dock} className="relative">
          <AnimatePresence>
            {open && (
              <motion.div
                role="region"
                aria-label="Applied filters"
                className="absolute bottom-full left-0 z-30 w-80 overflow-hidden rounded-tr-xl border-r border-t border-border bg-card p-1.5 shadow-[0_-14px_30px_-20px_rgb(16_20_60/0.45)]"
                {...(reduce ? fade : {
                  initial: { opacity: 0, clipPath: "inset(100% 0 0 0)" },
                  animate: { opacity: 1, clipPath: "inset(0% 0 0 0)" },
                  exit: { opacity: 0, clipPath: "inset(100% 0 0 0)" },
                  transition: t,
                })}
              >
                <RuleList f={f} />
              </motion.div>
            )}
          </AnimatePresence>
          <div className="flex h-10 items-center gap-3 rounded-b-xl border-t border-border bg-card px-3 text-xs">
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpen((o) => !o)}
              className={cn(
                "flex h-6 items-center gap-1 rounded-md px-1.5 text-xs font-medium transition-colors duration-press",
                n ? "text-primary-text hover:bg-primary/10" : "text-muted-foreground hover:bg-hover",
                open && "bg-primary/10",
                FOCUS,
              )}
            >
              <AnxFilter aria-hidden className="h-3 w-3" />
              {n ? `${n} ${n === 1 ? "filter" : "filters"}` : "No filters"}
              <motion.span aria-hidden animate={{ rotate: open ? 0 : 180 }} transition={reduce ? { duration: 0 } : t} className="flex">
                <AnxChevronRight className="h-3 w-3 -rotate-90" />
              </motion.span>
            </button>
            <span className="text-muted-foreground">Total · {rows.length} {rows.length === 1 ? "campaign" : "campaigns"}</span>
            <span className="ml-auto flex items-center gap-4 font-medium">
              {stat("Spend", money(spend))}
              {stat("Sales", money(sales))}
              {stat("ACOS", sales ? `${((spend / sales) * 100).toFixed(1)}%` : "–")}
              {stat("ROAS", spend ? (sales / spend).toFixed(2) : "–")}
            </span>
          </div>
        </div>
      }
    />
  );
}

/* ───────────── page ───────────── */

type DemoC = (p: { f: FS }) => JSX.Element;

const DEMOS: { name: string; idea: string; how: string; C: DemoC }[] = [
  { name: "Filter lens badge", idea: "The Filter tool wears a ring with one segment per filter. Nothing else on the table until you ask.", how: "Hover (or focus) the Filter tool to unfurl the shelf · click to pin it · Esc closes", C: LensBadge },
  { name: "Sentence line", idea: "One quiet line reads the filters back as a sentence. Every phrase is a handle.", how: "Click a phrase to edit or remove it", C: SentenceLine },
  { name: "Column-head marks", idea: "Each filtered column carries a tiny mark in its head; nothing sits above the table. Filters with no column would show as +N by the Filter tool.", how: "Click a mark in a column head · the Filter tool has the full list", C: ColumnMarks },
  { name: "Stacked deck", idea: "A small deck of cards in the toolbar says how many filters there are. Fan it to read them.", how: "Hover the deck to fan the cards · edit or ✕ on a card", C: StackedDeck },
  { name: "Liquid drop", idea: "The action island holds a drop with the filter count. Tap it and the list pours out.", how: "Click the drop in the island · Esc or click away to pour it back", C: LiquidDrop },
  { name: "Ghost row", idea: "A thin muted row under the column heads shows each filter right under its column.", how: "✕ on a ghost cell removes that filter", C: GhostRow },
  { name: "Side tab", idea: "A slim tab on the card's left edge counts the filters; a drawer slides over the table edge with the list.", how: "Hover the tab · click to pin the drawer", C: SideTab },
  { name: "Count + rotating ticker", idea: "A chip with the count and one rule at a time, rolling through them every couple of seconds.", how: "Hover to pause · click for the full list", C: Ticker },
  { name: "Segmented breadcrumb", idea: "Filters as a path you drilled down: All campaigns › Enabled › SP › … Long trails fold their middle.", how: "Click a step to go back to it (drops everything after) · … unfolds · ✕ on the last", C: Breadcrumb },
  { name: "Totals-dock summary", idea: "The totals row at the bottom carries the filter count beside the totals they produce.", how: "Click “5 filters” in the totals row to raise the list", C: TotalsDock },
];

function Demo({ n, name, idea, how, C }: { n: number; name: string; idea: string; how: string; C: DemoC }) {
  const f = useFilterState();
  const changed = f.rules.length !== INITIAL.length || f.rules.some((r, i) => r.value !== INITIAL[i]?.value || r.id !== INITIAL[i]?.id);
  return (
    <section id={`option-${n}`} tabIndex={-1} className="scroll-mt-6 rounded-2xl border border-border bg-surface p-5 focus:outline-none">
      <header className="mb-4 flex items-start gap-3">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-tint text-xs font-semibold text-primary-text">{n}</span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold">{name}</h2>
          <p className="prose-ui text-xs text-muted-foreground">{idea}</p>
          <p className="mt-1 text-2xs text-faint">{how}</p>
        </div>
        {changed && (
          <button type="button" onClick={f.reset} className={cn("shrink-0 rounded-md px-2 py-1 text-2xs text-muted-foreground transition-colors duration-press hover:bg-hover hover:text-foreground", FOCUS)}>
            Restore sample filters
          </button>
        )}
      </header>
      <div className={cn(n === 7 && "pl-6")}>
        <C f={f} />
      </div>
    </section>
  );
}

export default function FiltersLab() {
  return (
    <div className="min-h-screen bg-background px-6 py-8 text-foreground">
      <svg aria-hidden width="0" height="0" style={{ position: "absolute" }}>
        <defs>
          <filter id="flab-goo" x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="blur" />
            <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10" result="goo" />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="space-y-1">
          <h1 className="text-xl font-semibold">Filters lab</h1>
          <p className="prose-ui text-sm text-muted-foreground">
            Ten ways to show the filters applied to a table without dumping them on it, while every one stays in reach. Each
            demo has the same five filters and its own copy of them: remove one, clear all, edit, and the rows really filter.
            Tell me the number you like (or a mix, e.g. "3 with the ticker from 8").
          </p>
          <nav className="flex flex-wrap gap-1.5 pt-2" aria-label="Jump to option">
            {DEMOS.map((d, i) => (
              <a key={d.name} href={`#option-${i + 1}`} className="rounded-full bg-muted px-2.5 py-1 text-2xs text-muted-foreground transition-colors duration-press hover:bg-hover hover:text-foreground">
                {i + 1} · {d.name}
              </a>
            ))}
          </nav>
        </header>
        {DEMOS.map((d, i) => <Demo key={d.name} n={i + 1} {...d} />)}
      </div>
    </div>
  );
}

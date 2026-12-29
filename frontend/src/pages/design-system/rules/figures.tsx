import type { ReactNode } from "react";
import { useThemeTokens, type Token } from "@/components/design-system/ThemeTokens";
import { innerRadius } from "@/lib/radius";
import radiusSource from "@/lib/radius.ts?raw";
import { STAGGER_MS } from "@/lib/motion";
import { cn } from "@/lib/utils";

/* The drawings and tables above the rules. Sizes and colors come from the app's own code where they can. The boxes in
   the drawings use bg-[hsl(var(--card))]: the app hides the border of anything with bg-card, and here it has to show. */

const v = (name: string) => `hsl(var(--${name}))`;

function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("rounded-lg bg-card p-6 shadow-card", className)}>{children}</div>;
}

function Caption({ title, note }: { title: string; note?: string }) {
  return (
    <div className="mb-3">
      <p className="text-sm font-medium text-foreground">{title}</p>
      {note && <p className="mt-0.5 max-w-[72ch] text-xs text-muted-foreground">{note}</p>}
    </div>
  );
}

/** A plain table: the first column is the name, the rest text. */
function Grid({ head, rows, columns }: { head: string[]; rows: ReactNode[][]; columns: string }) {
  const style = { gridTemplateColumns: columns };
  return (
    <div className="overflow-hidden rounded-lg bg-card shadow-card">
      <div aria-hidden className="grid gap-x-6 border-b border-border px-5 py-2.5 text-xs font-medium text-foreground" style={style}>
        {head.map((h) => <span key={h}>{h}</span>)}
      </div>
      {rows.map((r, i) => (
        <div key={i} className="grid items-center gap-x-6 border-t border-border px-5 py-2.5 text-xs text-muted-foreground first:border-t-0 [&>:first-child]:font-medium [&>:first-child]:text-foreground" style={style}>
          {r.map((c, k) => <div key={k} className="min-w-0">{c}</div>)}
        </div>
      ))}
    </div>
  );
}

/* ── Corners ─────────────────────────────────────────────────────────────────────────────────────────────────── */

const OUTER = 24;
const OWN = 10;
const GAPS = [4, 8, 12, 20, 36, 48];

/** Two boxes at real size. `inner` overrides the formula, to show what goes wrong. */
function Nested({ gap, inner, label, sub }: { gap: number; inner?: number; label: string; sub: string }) {
  const r = inner ?? innerRadius(OUTER, gap, 0, OWN);
  return (
    <div>
      <div className="border border-primary/40 bg-selected" style={{ width: 168, height: 144, padding: gap - 1, borderRadius: OUTER, cornerShape: "round" } as React.CSSProperties}>
        <div className="h-full w-full bg-primary" style={{ borderRadius: r, cornerShape: "round" } as React.CSSProperties} />
      </div>
      <p className="mt-2 text-xs font-medium text-foreground">{label}</p>
      <p className="text-2xs text-muted-foreground">{sub}</p>
    </div>
  );
}

const how = (gap: number) =>
  gap <= OUTER / 2 ? `24 − ${gap}` : gap <= OUTER * 1.25 ? "24 ÷ 2" : gap < OUTER * 2 ? "between 12 and its own 10" : "its own corner";

export function CornerExamples() {
  // the function itself, without its comment
  const code = radiusSource.slice(radiusSource.indexOf("export function")).trim();
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <Card>
        <Caption title="A 24px card, with the gap growing" note="Drawn at real size, by the app's own function. The part inside has a corner of its own, 10px, which it goes back to when it's far enough away." />
        <div className="flex flex-wrap gap-6">
          {GAPS.map((g) => (
            <Nested key={g} gap={g} label={`Gap ${g}px: inner ${Math.round(innerRadius(OUTER, g, 0, OWN) * 10) / 10}px`} sub={how(g)} />
          ))}
        </div>
      </Card>
      <div className="space-y-6">
        <Card>
          <Caption title="The same 8px gap, right and wrong" />
          <div className="flex flex-wrap gap-6">
            <Nested gap={8} label="Right: 16px" sub="Even gap around the corner" />
            <Nested gap={8} inner={24} label="Wrong: 24px" sub="The gap swells at the corner" />
          </div>
        </Card>
        <Card>
          <Caption title="The formula" note="src/lib/radius.ts" />
          <pre className="overflow-x-auto whitespace-pre font-mono text-2xs leading-relaxed text-foreground">{code}</pre>
        </Card>
      </div>
    </div>
  );
}

/* ── Color ───────────────────────────────────────────────────────────────────────────────────────────────────── */

const ROLES: (Token & { never: string })[] = [
  { name: "Primary", css: v("primary"), use: "Anything clickable, picked or focused: main buttons, links, the open tab", never: "Decoration, plain emphasis, a chart series" },
  { name: "Accent", css: v("accent"), use: "Ann, the Forecast card, unread marks", never: "Status, errors, the main button" },
  { name: "Secondary", css: v("selected"), use: "Selected rows and items, fields, wells", never: "The page background, buttons" },
  { name: "Hover", css: v("hover"), use: "Menu rows and controls under the pointer", never: "A state that stays" },
  { name: "Table hover", css: "hsl(var(--row-hover))", on: v("card"), use: "The row under the pointer, column heads, totals, a Total column", never: "A single cell inside a hovered row" },
  { name: "Secondary line", css: v("secondary-line"), use: "The 2px outline of search and bar controls", never: "Dividers inside a card" },
  { name: "Background", css: v("background"), use: "The page, and nothing else", never: "Cards, chips, fields, selected rows" },
  { name: "Card", css: v("card"), use: "Cards, tables, menus, the nav", never: "The page" },
  { name: "Strong text", css: v("foreground"), use: "Names, values, headings, every number in a table", never: "Switched-off controls" },
  { name: "Muted text", css: v("muted-foreground"), use: "Labels, second lines, “vs” values", never: "Numbers people compare, anything that must be noticed" },
  { name: "Green", css: v("success"), use: "Gains, done, live, edited but not saved", never: "A chart series, decoration" },
  { name: "Red", css: v("destructive"), use: "Losses, errors, over a limit, delete", never: "A change someone made on purpose" },
  { name: "Amber", css: v("warning"), use: "Needs a look: conflicts, partly done", never: "Errors, a chart series" },
  { name: "Border", css: v("border"), use: "Lines inside a card, between rows", never: "Around a card" },
];

function Swatch({ hex }: { hex?: string }) {
  return (
    <span className="flex items-center gap-2 tabular-nums">
      <span className="h-6 w-9 shrink-0 rounded-sm border border-border" style={{ background: hex }} />
      {hex}
    </span>
  );
}

export function ColorRoles() {
  const values = useThemeTokens(ROLES);
  return (
    <Grid
      columns="130px 120px 120px minmax(0,1.3fr) minmax(0,1fr)"
      head={["Color", "Light", "Dark", "Use it for", "Never for"]}
      rows={ROLES.map((r) => [r.name, <Swatch hex={values?.light[r.name]} />, <Swatch hex={values?.dark[r.name]} />, r.use, r.never])}
    />
  );
}

/* ── Layers ──────────────────────────────────────────────────────────────────────────────────────────────────── */

const LAYERS: [string, string, string][] = [
  ["Tooltips", "100", "Name anything, over everything"],
  ["Action island", "60", "Toasts come out from behind it"],
  ["Toasts", "55", "Over dialogs, so a failed save is still seen"],
  ["Menus, popovers, dialogs", "50", "Dialogs also dim and blur the page"],
  ["Pinned totals", "40", "Bottom of the window"],
  ["Page bar", "30", "Pinned at the top"],
  ["Pinned column heads", "25", "Under the page bar and tabs"],
  ["Pinned tabs, flow footer", "20", ""],
  ["Page", "0", "Cards, charts, tables"],
];

export function LayerOrder() {
  return <Grid columns="240px 90px minmax(0,1fr)" head={["From the top down", "z-index", "Note"]} rows={LAYERS} />;
}

/* ── Page layout ─────────────────────────────────────────────────────────────────────────────────────────────── */

/** A page at a quarter of its size, each part labelled with its real one. */
function Block({ h, name, size, className }: { h: number; name: string; size: string; className?: string }) {
  return (
    <div className={cn("flex items-center justify-between gap-4 rounded-md border border-line-strong/60 bg-[hsl(var(--card))] px-3 text-xs", className)} style={{ height: h }}>
      <span className="font-medium text-foreground">{name}</span>
      <span className="tabular-nums text-muted-foreground">{size}</span>
    </div>
  );
}
const Gap = ({ children }: { children: ReactNode }) => (
  <div className="flex h-6 items-center gap-2 text-2xs tabular-nums text-primary-text"><span className="h-full w-px bg-primary/50" />{children}</div>
);

export function PageAnatomy() {
  return (
    <Card>
      <div className="flex gap-0 overflow-hidden rounded-md border border-border bg-background">
        <div className="flex w-40 shrink-0 flex-col justify-between bg-card p-3 text-xs">
          <span className="font-medium text-foreground">Left nav</span>
          <span className="tabular-nums text-muted-foreground">234px pinned<br />54px unpinned</span>
        </div>
        <div className="min-w-0 flex-1 px-5 py-1">
          <Gap>27px page edge</Gap>
          <Block h={36} name="Page bar" size="54px tall, controls 30px, corner 24px" />
          <Gap>27px</Gap>
          <Block h={32} name="Tabs" size="45px tall, 2px line under the open one" className="rounded-none border-x-0 border-t-0 bg-transparent" />
          <Gap>27px</Gap>
          <div className="flex gap-3">
            <Block h={150} name="Figures" size="Dashboard: 648px, always" className="flex-1" />
            <Block h={150} name="Chart" size="Same height as the figures. 18px between" className="flex-1" />
          </div>
          <Gap>27px</Gap>
          <Block h={36} name="Table toolbar" size="57px tall, controls 30px" className="rounded-b-none" />
          <Block h={28} name="Column heads" size="32px" className="rounded-none border-t-0" />
          <Block h={96} name="Rows" size="48px each" className="rounded-none border-t-0" />
          <Block h={32} name="Totals" size="48px" className="rounded-none border-t-0" />
          <Block h={32} name="Table footer" size="50px" className="rounded-t-none border-t-0" />
          <Gap>64px, so the action island never covers the last row</Gap>
        </div>
      </div>
    </Card>
  );
}

/* ── Heights that don't move ─────────────────────────────────────────────────────────────────────────────────── */

const HEIGHT_STATES: { name: string; cards: number[]; open: number; right: string }[] = [
  { name: "All closed", cards: [1, 1, 1, 1, 1], open: -1, right: "Chart" },
  { name: "Today open", cards: [1.75, 1, 1, 1, 0.9], open: 0, right: "Chart" },
  { name: "Last month open", cards: [1, 1, 1, 1.75, 0.9], open: 3, right: "Chart" },
  { name: "View More", cards: [1.75, 1, 1, 1, 0.9], open: 0, right: "Breakdown, scrolls inside" },
];

const PATTERN = `.section        { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }

/* The cards set the height: room for the tallest state, always. */
.cards          { display: flex; flex-direction: column; min-height: 36rem; }
.card           { flex: 1 0 auto; }   /* closed cards share the spare room */

/* The chart fills the row, and can't make it taller. */
.chart          { position: relative; }
.chart > *      { position: absolute; inset: 0; }`;

export function HeightExample() {
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <Card>
        <Caption title="Four states, one height" note="Whatever is open, the table below starts on the same line." />
        <div className="relative grid grid-cols-4 gap-5">
          {HEIGHT_STATES.map((s) => (
            <div key={s.name}>
              <div className="flex h-[188px] gap-1.5">
                <div className="flex w-1/2 flex-col gap-1">
                  {s.cards.map((f, i) => (
                    <div
                      key={i}
                      className={cn("min-h-0 rounded-sm border", i === 4 ? "border-dashed border-accent" : "border-line-strong/60", i === s.open ? "border-l-[3px] border-l-primary bg-selected" : "bg-[hsl(var(--card))]")}
                      style={{ flexGrow: f, flexBasis: 0 }}
                    />
                  ))}
                </div>
                <div className="flex w-1/2 items-center justify-center rounded-sm border border-border bg-background px-2 text-center text-2xs text-muted-foreground">{s.right}</div>
              </div>
              <div className="mt-3 h-10 rounded-sm border border-border bg-background px-2 pt-1 text-2xs text-muted-foreground">Table</div>
              <p className="mt-2 text-xs font-medium text-foreground">{s.name}</p>
              <p className="text-2xs tabular-nums text-muted-foreground">648px</p>
            </div>
          ))}
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-[193px] border-t border-dashed border-primary" />
        </div>
      </Card>
      <Card>
        <Caption title="How it's built" note="The pattern behind the dashboard's first section." />
        <pre className="overflow-x-auto whitespace-pre font-mono text-2xs leading-relaxed text-foreground">{PATTERN}</pre>
      </Card>
    </div>
  );
}

/* ── Where a new option goes ─────────────────────────────────────────────────────────────────────────────────── */

export function SlotTable() {
  return (
    <Grid
      columns="minmax(0,1.2fr) minmax(0,1fr)"
      head={["A new option that…", "Goes in"]}
      rows={[
        ["Changes the whole page: dates, ad type, frequency", "Page bar, as a dropdown"],
        ["Finds things on the page", "Page bar, first on the left"],
        ["Changes what the table lists: Products or Orders", "Tabs above the table"],
        ["Works on the table: sort, filter, columns, export", "Table toolbar, in its fixed place"],
        ["Creates something new", "Table toolbar, far left. One per table"],
        ["Changes many rows at once", "Bulk actions, in edit mode"],
        ["Changes one chart: metrics, frequency", "Chart bar, on the right"],
        ["Changes one row", "In the row, in edit mode, or as an icon and word beside the name"],
        ["Is a preference for the whole app", "Preferences › General"],
      ]}
    />
  );
}

/* ── Which surface ───────────────────────────────────────────────────────────────────────────────────────────── */

export function SurfaceTable() {
  return (
    <Grid
      columns="minmax(0,1fr) 220px minmax(0,1fr)"
      head={["When someone…", "Open", "Because"]}
      rows={[
        ["Picks a value", "Menu", "It's quick, and closes by itself"],
        ["Sets up a filter, dates or a tag", "Popover", "It needs a few fields and an Apply"],
        ["Wants more about one thing: a product, a figure", "In-screen panel", "The page stays usable beside it"],
        ["Creates or edits something with its own form", "Dialog", "Only the form matters until it's done"],
        ["Edits a row's costs or settings", "Unfold under the row", "The row stays in view, and the table keeps its place"],
        ["Picks products for a campaign", "A page of its own", "Two tables need the room"],
        ["Goes a level deeper: campaign, ad group", "A page with a breadcrumb", "It has its own address"],
        ["Asks Ann, or reads notifications", "Side panel", "The only two that slide in"],
        ["Needs the name of an icon", "Tooltip", "One line, on hover or focus"],
        ["Did something", "Toast", "It says what happened, with Undo where it can"],
      ]}
    />
  );
}

/* ── Motion ──────────────────────────────────────────────────────────────────────────────────────────────────── */

export function StaggerExample() {
  return (
    <Card>
      <Caption title="When each item of a list starts" note="The gaps shrink: 60, 50, 40, 30, 20ms. Everything after the sixth starts with it." />
      <div className="space-y-1.5">
        {[...STAGGER_MS, STAGGER_MS[STAGGER_MS.length - 1]].map((ms, i) => (
          <div key={i} className="flex items-center gap-4 text-xs">
            <span className="w-24 shrink-0 text-muted-foreground">{i === 6 ? "Item 7 onward" : `Item ${i + 1}`}</span>
            <span className="relative h-5 flex-1 overflow-hidden rounded-sm bg-selected">
              <span className="absolute inset-y-0 rounded-sm bg-primary/70" style={{ left: `${(ms / 520) * 100}%`, width: `${(320 / 520) * 100}%` }} />
            </span>
            <span className="w-32 shrink-0 tabular-nums text-foreground">{ms}ms to {ms + 320}ms</span>
          </div>
        ))}
      </div>
    </Card>
  );
}

/* ── Building ────────────────────────────────────────────────────────────────────────────────────────────────── */

const mono = (s: string) => <span className="break-words font-mono text-2xs text-foreground">{s}</span>;

export function PartsTable() {
  return (
    <Grid
      columns="minmax(0,1fr) minmax(0,1fr) minmax(0,1.3fr)"
      head={["You need", "Use", "From"]}
      rows={[
        ["The bar at the top of a page", mono("AppTaskbar"), mono("components/layout/AppTaskbar")],
        ["A dropdown in a bar", mono("BarChip, BarChipTrigger"), mono("components/bars")],
        ["A search box", mono("BarSearch, MultiSearchPicker"), mono("components/bars")],
        ["Filters and what's applied", mono("FilterButton, AppliedRow"), mono("components/bars, components/kit")],
        ["A table", mono("Table (primary, compact, secondary)"), mono("components/ui/table")],
        ["Its tools", mono("DataTableToolbar"), mono("components/advertising/DataTableToolbar")],
        ["Its columns menu", mono("useTableColumns, ColumnList"), mono("hooks/useTableColumns, components/bars")],
        ["Its footer", mono("TablePagination"), mono("components/tables/TablePagination")],
        ["A chart", mono("ChartCard"), mono("components/charts/ChartCard")],
        ["Dates", mono("DateRangePicker, DatePicker, DateField"), mono("components/kit/DatePicker")],
        ["A form field", mono("Field, useFieldValidation"), mono("components/kit/Field")],
        ["A button that saves", mono("MorphButton, SaveButton"), mono("components/motion")],
        ["A button that deletes", mono("HoldButton"), mono("components/motion/HoldButton")],
        ["A reason on a switched-off button", mono("WithReason, ReasonMark"), mono("components/kit/DisabledHint")],
        ["More about something, on the page", mono("FloatingPanel"), mono("components/kit/FloatingPanel")],
        ["A form over the page", mono("Dialog"), mono("components/ui/dialog")],
        ["Steps and their footer", mono("StepFooter, StepIndicator, JourneySteps"), mono("components/kit")],
        ["Tabs", mono("UnderlineTabs"), mono("components/advertising/UnderlineTabs")],
        ["A status", mono("StatusDot, StatusBadge"), mono("components/kit/StatusDot, components/status")],
        ["A change against an earlier period", mono("ChangeChip, DeltaBadge"), mono("components/profitability, components/ui/delta-badge")],
        ["An empty list", mono("EmptyState, TableEmpty"), mono("components/kit/EmptyState")],
        ["A toast", mono("toast"), mono("lib/toast")],
        ["Undo", mono("removeWithUndo"), mono("lib/undo")],
        ["“Leave without saving?”", mono("useLeaveGuard"), mono("hooks/useLeaveGuard")],
        ["Remember a list's state", mono("usePersistentState"), mono("hooks/usePersistentState")],
        ["Export", mono("ExportButton, exportCsv"), mono("components/bars, lib/exportCsv")],
        ["Upload", mono("UploadFlowDialog"), mono("components/upload/UploadFlowDialog")],
        ["An icon", mono("Anx… icons"), mono("components/icons")],
      ]}
    />
  );
}

/* ── Numbers ─────────────────────────────────────────────────────────────────────────────────────────────────── */

const NUMBERS: { title: string; rows: [string, string][] }[] = [
  {
    title: "Sizes",
    rows: [["1rem", "18px"], ["Left nav, pinned", "234px"], ["Left nav, unpinned", "54px"], ["Page bar", "54px"], ["Controls in a bar", "30px"], ["Tabs", "45px, 13px text"], ["Table toolbar", "57px"], ["Column heads", "32px"], ["Rows and totals", "48px"], ["Table footer", "50px"], ["Pictures in rows", "36px"], ["Dashboard first section", "648px"], ["Charts", "240, 300, 400px"], ["Action island", "49px tall, 24px from the bottom"]],
  },
  {
    title: "Space",
    rows: [["Page edge", "27px"], ["Between blocks", "27px"], ["Between cards", "18px"], ["Inside a card", "18px"], ["Bottom of the page", "64px"], ["Tool strip padding", "2px"], ["Panel from what was clicked", "8px"], ["Panel from the window's edge", "16px"]],
  },
  {
    title: "Corners",
    rows: [["Cards, tables, page bar", "24px"], ["Yes or no questions", "24px"], ["Menus, popovers, period cards", "20px"], ["Toasts, KPI strip cells", "14px"], ["Dialogs with a close button", "10px"], ["Tool strip", "12px"], ["Controls, menu rows", "10px"], ["Tooltips", "8px"], ["Small parts", "7px"], ["Inside another corner", "outer − border − padding"]],
  },
  {
    title: "Lines",
    rows: [["Bar controls and search", "2px"], ["Open tab", "2px"], ["Open period card, left edge", "3px"], ["Forecast card", "1.5px dashed"], ["Edited row, left edge", "3px"], ["Popup edge", "1px, primary 55%"], ["Focus ring", "2px"], ["Under the breadcrumb", "3px"]],
  },
  {
    title: "Text",
    rows: [["Sizes", "11, 12.1, 13.2, 14.3, 15.4, 17.6, 22, 26.4px"], ["Added in tables", "2px"], ["Deltas beside a figure", "11.5px"], ["Paragraph width", "65ch"], ["Paragraph line height", "1.6"]],
  },
  {
    title: "Time",
    rows: [["Press and hover", "160ms, to 97%"], ["Menu, tooltip, dialog", "160ms in, 120ms out"], ["Arrow turns", "200ms"], ["List or strip opens", "240ms"], ["Editor, card, section", "320ms"], ["Search opens", "300ms"], ["List starts", "0, 60, 110, 150, 180, 200ms"], ["Hold to delete", "900ms"], ["Spinner, at least", "350ms"], ["Done tick", "0.9s"], ["Field shake", "360ms, 6px"], ["Reason tooltip", "150ms wait"], ["Toast", "1.7s + 0.29s a word, 2 to 10s"], ["Toast with an action", "6s at least"], ["Scroll bars hide", "after 2s, over 700ms"]],
  },
  {
    title: "Limits",
    rows: [["Period cards open", "1"], ["Nav sections open", "2"], ["Notifications open", "2"], ["Toasts at once", "3"], ["Metrics on a chart", "4"], ["Page numbers shown", "3"], ["Rows beside a chart", "10"], ["Rows on a full table", "17 to 19"], ["Column width", "56 to 720px"], ["Panel", "420 × 560px"], ["Schedule windows", "6"]],
  },
];

export function NumbersTable() {
  return (
    <div className="columns-1 gap-6 lg:columns-2 xl:columns-3">
      {NUMBERS.map((g) => (
        <div key={g.title} className="mb-6 break-inside-avoid rounded-lg bg-card p-5 shadow-card">
          <p className="mb-2 text-sm font-medium text-foreground">{g.title}</p>
          <dl className="divide-y divide-border text-xs">
            {g.rows.map(([k, val]) => (
              <div key={k} className="flex items-baseline justify-between gap-6 py-1.5">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="text-right font-medium tabular-nums text-foreground">{val}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  );
}

/* ── Checklist ───────────────────────────────────────────────────────────────────────────────────────────────── */

const CHECKS: { title: string; items: string[] }[] = [
  { title: "Look", items: ["Inner corners worked out from the outer ones, border included", "One thing on the page clearly leads", "Everything clickable is primary, and nothing else is", "Background color only on the page itself", "No gradients, pills in tables or stray dots", "Text sizes and corners come from the tokens"] },
  { title: "Layout", items: ["Opening, closing or comparing moves nothing below", "27px between blocks, 18px between cards", "Table heights and 48px rows match the other pages", "Page bar, tabs and heads pin with nothing showing around them", "Nothing cut off or overlapping in a narrow window"] },
  { title: "Buttons", items: ["Every press answers at once", "One request per press, however often it's pressed", "The tick shows only after it worked", "Switched-off buttons say why", "Save is one click, delete is a hold", "Cancel and Back look like the rest"] },
  { title: "States", items: ["Hover, press, focus and selected all look different", "Selected isn't shown by color alone", "Loading, empty, no match, filtered and error each have their own message", "Works with the keyboard, and focus is visible"] },
  { title: "Forms and editing", items: ["Labels stay, errors sit under the field and say the fix", "Edited fields and rows are green, mistakes are red", "Leaving with changes asks first", "Undo really brings it back"] },
  { title: "Tables and charts", items: ["One of the three tables, with the shared toolbar and footer", "Sort, name, pin in every head", "Totals always in sight", "Chart colors from VIZ, one color per metric", "Legend works as switches"] },
  { title: "Motion", items: ["The shared curve and times", "Lists arrive once, not on every refresh", "Panels leave the way they came", "Still, once it's settled", "Calm when less motion is asked for"] },
  { title: "Everywhere", items: ["Light and dark", "High contrast and one color mode", "Interface size at 80% and 130%", "Amazon and Walmart", "Glance, Signals, Campaign Creator and Notifications, if a shared part changed"] },
];

export function Checklist() {
  return (
    <div className="columns-1 gap-6 lg:columns-2 xl:columns-3">
      {CHECKS.map((g) => (
        <div key={g.title} className="mb-6 break-inside-avoid rounded-lg bg-card p-5 shadow-card">
          <p className="mb-2 text-sm font-medium text-foreground">{g.title}</p>
          <ul className="space-y-2 text-xs text-foreground">
            {g.items.map((t) => (
              <li key={t} className="flex items-start gap-2">
                <span aria-hidden className="mt-px h-3.5 w-3.5 shrink-0 rounded-[4px] border border-line-strong" />
                {t}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

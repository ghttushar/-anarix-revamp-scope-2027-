import { Fragment, useState } from "react";
import { ChevronRight, ChevronsUpDown } from "lucide-react";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { DeltaBadge } from "@/components/ui/delta-badge";
import { getDelta } from "@/lib/utils/deltaGenerator";
import { PnLRow } from "@/types/profitability";
import { cn } from "@/lib/utils";
import { SortableTableHead, usePinning } from "@/components/tables/SortableTableHead";
import { useCurrency } from "@/contexts/CurrencyContext";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/** Each part of the story wears its Profitability mood: sales lilac, cost of goods peach, expenses rose,
 *  orders and units sky, and the bottom line (profit, margin) mint. */
function toneOf(parameter: string): string | null {
  const p = parameter.toLowerCase();
  if (p.includes("profit") || p.includes("margin")) return "pf-tone-teal";
  if (p.includes("cogs")) return "pf-tone-peach";
  if (p.includes("expense")) return "pf-tone-plum";
  if (p.includes("order") || p.includes("unit")) return "pf-tone-sky";
  if (p.includes("sales")) return "pf-tone-lilac";
  return null;
}
const isBottomLine = (parameter: string) => /profit|margin/i.test(parameter) && !/%/.test(parameter);
type Kind = "money" | "count" | "ratio" | "percent";
function kindOf(parameter: string): Kind {
  if (/roas/i.test(parameter)) return "ratio";
  if (/tacos|acos|%/i.test(parameter)) return "percent";
  if (/order|unit/i.test(parameter)) return "count";
  return "money";
}

interface PnLParameterTableProps {
  data: PnLRow[];
  weeks: string[];
  showDeltas?: boolean;
  /** The page's Compare (P&L page bar): when on, every figure shows its change and "vs <compared value>". */
  compare?: string;
}

export function PnLParameterTable({ data, weeks, showDeltas = false, compare }: PnLParameterTableProps) {
  const comparing = !!compare && compare !== "off";
  const deltasOn = showDeltas || comparing;
  const { formatCurrency } = useCurrency();
  const formatValue = (value: number | null, kind: Kind): string => {
    if (value === null) return "–";
    if (kind === "ratio") return `${value.toFixed(2)}x`;
    if (kind === "percent") return `${value.toFixed(1)}%`;
    if (kind === "count") return new Intl.NumberFormat("en-US").format(value);
    return formatCurrency(value);
  };
  /** Next to a figure: its change, and with Compare on the compared value ("vs $1,204.10"), seeded by the compare mode
   *  so switching it changes the numbers (as the Dashboard and the products table do). */
  const Vs = ({ value, kind, seed }: { value: number; kind: Kind; seed: string }) => {
    const [rowId, col] = seed.split("|");
    const d = getDelta(comparing ? `${compare}:${rowId}` : rowId, col);
    return (
      <>
        {comparing && (
          <span className="whitespace-nowrap text-2xs tabular-nums">
            <span className="text-muted-foreground">vs </span>
            <span className="font-medium text-foreground/75">{formatValue(value / (1 + d / 100), kind)}</span>
          </span>
        )}
        <DeltaBadge value={d} />
      </>
    );
  };

  // Each money section shows its share of sales beside its name, so the statement reads as proportions too.
  const salesTotal = data.find((r) => /^sales$/i.test(r.parameter))?.total ?? null;
  const shareOfSales = (row: PnLRow) =>
    salesTotal && row.total !== null && row.indent === 0 && kindOf(row.parameter) === "money" && !/^sales$/i.test(row.parameter)
      ? Math.round((Math.abs(row.total) / salesTotal) * 100)
      : null;

  const collectExpandableIds = (rows: PnLRow[]): string[] => {
    const ids: string[] = [];
    rows.forEach((row) => {
      if (row.children && row.children.length > 0) {
        ids.push(row.id);
        ids.push(...collectExpandableIds(row.children));
      }
    });
    return ids;
  };

  const allExpandableIds = collectExpandableIds(data);

  // every line item starts collapsed; the header's Expand all opens them in one go
  const [expandedRows, setExpandedRows] = useState<Set<string>>(() => new Set());

  const toggleRow = (id: string) => {
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const expandAll = () => setExpandedRows(new Set(allExpandableIds));
  const collapseAll = () => setExpandedRows(new Set());

  // A P&L statement reads top to bottom in a fixed order (sales → costs → profit, parents over children), so rows
  // aren't sortable; the period and Total columns can be pinned.
  const { pinnedColumns, handlePinToggle, ps, pc } = usePinning([...weeks, "total"]);
  const pin = (field: string, className?: string, isHeader = false) => ({ style: ps(field), className: cn(className, pc(field, isHeader)) });

  const allExpanded = allExpandableIds.length > 0 && allExpandableIds.every((id) => expandedRows.has(id));

  const renderRow = (row: PnLRow, inherited: string | null = null, childIndex = 0, lastChild = false) => {
    const isExpanded = expandedRows.has(row.id);
    const hasChildren = !!row.children && row.children.length > 0;
    const top = row.indent === 0;
    const tone = top ? toneOf(row.parameter) : inherited;
    const bottomLine = top && isBottomLine(row.parameter);
    const kind = kindOf(row.parameter);
    const share = shareOfSales(row);
    // Money out (negatives) reads crimson, the bottom line jade when it is a profit; the rest stays in ink.
    const fig = (v: number | null) =>
      cn(
        "tabular-nums",
        v === null || v === 0
          ? "text-faint"
          : v < 0 && kind === "money"
            ? "text-destructive"
            : bottomLine
              ? "text-success"
              : top
                ? "text-foreground"
                : "text-foreground/80",
        bottomLine && v !== null && "font-semibold",
      );

    return (
      <Fragment key={row.id}>
        <TableRow
          style={!top ? { ["--pf-i" as string]: childIndex } : undefined}
          className={cn(
            "group transition-colors",
            tone,
            top && "border-t border-border",
            bottomLine && "border-t-2 border-border bg-[color-mix(in_srgb,hsl(var(--muted))_45%,hsl(var(--card)))]",
            !top && "pf-rise border-0 hover:bg-hover",
            top && !bottomLine && "hover:bg-hover",
            !top && lastChild && "border-b border-border/60",
          )}
        >
          <TableCell
            className={cn(
              "sticky left-0 z-10 transition-colors",
              top ? "py-3" : "py-2",
              bottomLine ? "bg-[color-mix(in_srgb,hsl(var(--muted))_45%,hsl(var(--card)))]" : "bg-card group-hover:bg-hover",
            )}
          >
            {/* Clean indent, no tree lines: each level steps in by the chevron + gap (28px), so a child's chevron sits
                right under its parent's label and every label of one level shares one left edge. */}
            <div className="flex items-center gap-2" style={{ paddingLeft: `${row.indent * 28}px` }}>
              {hasChildren ? (
                <button
                  onClick={() => toggleRow(row.id)}
                  aria-label={isExpanded ? `Collapse ${row.parameter}` : `Expand ${row.parameter}`}
                  className="flex h-5 w-5 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
                >
                  <ChevronRight className={cn("h-3 w-3 transition-transform duration-200", isExpanded && "rotate-90")} />
                </button>
              ) : (
                <span className="w-5 shrink-0" />
              )}
              <span
                className={cn(
                  top ? "text-sm font-medium text-foreground" : "text-xs text-muted-foreground",
                  bottomLine && "font-semibold",
                )}
              >
                {row.parameter}
              </span>
              {share !== null && (
                <span className="rounded bg-hover px-1.5 py-px text-2xs font-medium tabular-nums text-primary-text" title={bottomLine ? "Margin on sales" : "Share of sales"}>
                  {share}% {bottomLine ? "margin" : "of sales"}
                </span>
              )}
            </div>
          </TableCell>
          {weeks.map((week) => (
            <TableCell key={week} {...pin(week, cn("text-right", top ? "py-3 text-sm" : "py-2 text-xs"))}>
              <div className="flex items-center justify-end gap-1.5">
                <span className={fig(row.weeklyValues[week])}>{formatValue(row.weeklyValues[week], kind)}</span>
                {deltasOn && row.weeklyValues[week] !== null && <Vs value={row.weeklyValues[week]!} kind={kind} seed={`${row.id}|${week}`} />}
              </div>
            </TableCell>
          ))}
          <TableCell data-total-col {...pin("total", cn("border-l border-border bg-hover text-right", top ? "py-3 text-sm font-medium" : "py-2 text-xs"))}>
            <div className="flex items-center justify-end gap-1.5">
              <span className={cn(fig(row.total), top && "font-semibold")}>{formatValue(row.total, kind)}</span>
              {deltasOn && row.total !== null && <Vs value={row.total} kind={kind} seed={`${row.id}|total`} />}
            </div>
          </TableCell>
        </TableRow>
        {hasChildren &&
          isExpanded &&
          row.children!.map((child, i) => renderRow(child, tone, i, i === row.children!.length - 1))}
      </Fragment>
    );
  };

  return (
    <div data-table-frame data-table-natural className="rounded-lg border border-border bg-card overflow-hidden">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-card">
              <TableHead className="sticky top-0 left-0 z-20 bg-card min-w-[200px]">
                <div className="flex items-center gap-2">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        onClick={allExpanded ? collapseAll : expandAll}
                        aria-label={allExpanded ? "Collapse all" : "Expand all"}
                        className="flex h-5 w-5 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
                      >
                        <ChevronsUpDown className={cn("h-3 w-3 transition-transform duration-300", allExpanded && "rotate-180")} />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent>{allExpanded ? "Collapse all" : "Expand all"}</TooltipContent>
                  </Tooltip>
                  <span>Line item</span>
                </div>
              </TableHead>
              {weeks.map((week) => (
                <SortableTableHead key={week} field={week} pinnedColumns={pinnedColumns} onPinToggle={handlePinToggle} align="right" {...pin(week, "pf-tone-lilac pf-head bg-card text-right min-w-[100px] text-xs", true)}>
                  {week}
                </SortableTableHead>
              ))}
              <SortableTableHead data-total-col field="total" pinnedColumns={pinnedColumns} onPinToggle={handlePinToggle} align="right" {...pin("total", "pf-tone-teal pf-head border-l border-border bg-hover text-right min-w-[120px] font-semibold text-xs", true)}>Total</SortableTableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((row) =>
              renderRow(row)
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

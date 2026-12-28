import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { format, startOfDay, endOfDay, subDays } from "date-fns";
import { ChevronRight } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { MultiSearchPicker } from "@/components/bars";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SortableTableHead, usePinning } from "@/components/tables/SortableTableHead";
import { sortRows } from "@/components/tables/sortRows";
import { TablePagination } from "@/components/tables/TablePagination";
import { TableEmpty } from "@/components/kit/EmptyState";
import { Button } from "@/components/ui/button";
import { RunDetailDialog } from "@/components/rules/RunDetailDialog";
import { downloadCsv } from "@/components/rules/RunMarks";
import { NameCell } from "@/components/status/StatusBadge";
import { formatDuration, historyTypeFor, runsForRule, type RuleRun } from "@/data/mockRuleHistory";
import { appliedRules, type AppliedRule } from "@/data/mockRules";
import { cn } from "@/lib/utils";
import { GroupHeaderRow, groupSort, withGroupHeaders } from "@/components/tables/groupRows";

type SortField = "executedAt" | "rule" | "ruleType" | "processed" | "actioned" | "durationMs";
const PINNABLE: SortField[] = ["executedAt", "rule", "ruleType", "processed", "actioned", "durationMs"];
const COLUMNS = 7;

type LogRow = RuleRun & { rule: AppliedRule };
const ALL_RUNS: LogRow[] = appliedRules.flatMap((rule) => runsForRule(rule).map((run) => ({ ...run, rule })));
/** Drafts never ran, so there's nothing to look up for them. */
const RULES_WITH_RUNS = appliedRules.filter((r) => runsForRule(r).length > 0);
const RULE_TYPES = [...new Set(RULES_WITH_RUNS.map((r) => r.ruleType))].sort();

const STATUSES = ["success", "partial", "failed"] as const;
const STATUS_LABEL: Record<string, string> = { success: "Success", partial: "Partial", failed: "Failed" };
type GroupBy = "none" | "rule" | "status";
const GROUP_OPTIONS = [
  { value: "none", label: "No grouping", short: "None" },
  { value: "rule", label: "Automation" },
  { value: "status", label: "Status" },
];

const sortValue = (r: LogRow, field: string) => (field === "rule" ? r.rule.name : field === "ruleType" ? r.rule.ruleType : r[field as "executedAt" | "processed" | "actioned" | "durationMs"]);

/**
 * Automation › Rules History: every run of every rule, newest first. The page bar narrows it (dates, status, rule
 * type, and the rules picked in the search, which live in the URL as ?rule=…: Applied Rules' Last run links here with
 * one). Open a run for every entity it touched. The rules themselves live on Applied Rules.
 */
export default function RulesHistory() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const picked = useMemo(() => params.getAll("rule").filter((id) => RULES_WITH_RUNS.some((r) => r.id === id)), [params]);
  const [range, setRange] = useState(() => ({ from: subDays(new Date(), 90), to: new Date() }));
  const [status, setStatus] = useState(() => (STATUSES.some((s) => s === params.get("status")) ? params.get("status")! : "all"));
  const [ruleType, setRuleType] = useState("all");
  const [groupBy, setGroupBy] = useState<GroupBy>("none");
  const [sortField, setSortField] = useState<SortField>("executedAt");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [openRun, setOpenRun] = useState<LogRow | null>(null);

  const setPicked = (ids: string[]) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete("rule");
      ids.forEach((id) => next.append("rule", id));
      return next;
    }, { replace: true });
    setPage(1);
  };

  // Everything but the status filter, so each status option can say how many runs it holds.
  const inScope = useMemo(() => {
    const from = startOfDay(range.from).getTime();
    const to = endOfDay(range.to).getTime();
    return ALL_RUNS.filter((r) => {
      const t = r.executedAt.getTime();
      return t >= from && t <= to && (ruleType === "all" || r.rule.ruleType === ruleType) && (!picked.length || picked.includes(r.rule.id));
    });
  }, [range, ruleType, picked]);
  const runs = useMemo(
    () => sortRows(inScope.filter((r) => status === "all" || r.status === status), sortField, sortDirection, sortValue),
    [inScope, status, sortField, sortDirection],
  );

  // Group by (page bar): each group's runs sit together under a thin header row.
  const keyOf = groupBy === "status" ? (r: LogRow) => r.status : groupBy === "rule" ? (r: LogRow) => r.rule.name : null;
  const grouped = groupSort(runs, keyOf, groupBy === "status" ? ["failed", "partial", "success"] : []);
  const current = Math.min(page, Math.max(1, Math.ceil(runs.length / pageSize)));
  const pageRuns = grouped.rows.slice((current - 1) * pageSize, current * pageSize);

  // Header sort: newest-first is the default; a field cycles desc → asc → off (back to newest first).
  const onSort = (field: string) => {
    const f = field as SortField;
    if (sortField !== f) {
      setSortField(f);
      setSortDirection("desc");
    } else if (sortDirection === "desc") {
      setSortDirection("asc");
    } else {
      setSortField("executedAt");
      setSortDirection("desc");
    }
    setPage(1);
  };
  const { pinnedColumns, handlePinToggle, ps, pc } = usePinning(PINNABLE);
  const sp = { sortField, sortDirection, onSort, pinnedColumns, onPinToggle: handlePinToggle };
  /** Pinned column: sticky style + opaque background (header or body). */
  const pin = (field: SortField, className?: string, isHeader = false) => ({ style: ps(field), className: cn(className, pc(field, isHeader)) });

  const filtered = status !== "all" || ruleType !== "all" || picked.length > 0;
  const clearFilters = () => {
    setStatus("all");
    setRuleType("all");
    setPicked([]);
  };

  const exportRuns = () =>
    downloadCsv(
      "rules-history.csv",
      ["Run date & time", "Status", "Automation", "Automation type", "Entities processed", "Entities actioned", "Failed", "Duration"],
      runs.map((r) => [format(r.executedAt, "yyyy-MM-dd HH:mm"), r.status, r.rule.name, r.rule.ruleType, r.processed, r.actioned, r.failed, formatDuration(r.durationMs)]),
    );

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader title="Automation History" subtitle="Every time an automation ran, and what it changed" />

        <AppTaskbar
          showDateRange
          dateRangeOverride={range}
          onDateRangeOverrideChange={(r) => { setRange(r); setPage(1); }}
          filters={[
            {
              key: "status",
              label: "Status",
              value: status,
              options: [
                { value: "all", label: "All statuses", short: "All" },
                ...STATUSES.map((s) => ({ value: s as string, label: `${STATUS_LABEL[s]} · ${inScope.filter((r) => r.status === s).length}`, short: STATUS_LABEL[s] })),
              ],
              onChange: (v: string) => { setStatus(v); setPage(1); },
            },
            {
              key: "ruleType",
              label: "Automation type",
              value: ruleType,
              options: [{ value: "all", label: "All automation types", short: "All" }, ...RULE_TYPES.map((t) => ({ value: t, label: t }))],
              onChange: (v: string) => { setRuleType(v); setPage(1); },
            },
            { key: "group", label: "Group by", value: groupBy, options: GROUP_OPTIONS, onChange: (v: string) => { setGroupBy(v as GroupBy); setPage(1); } },
          ]}
          searchSlot={
            <MultiSearchPicker
              items={RULES_WITH_RUNS.map((r) => ({ id: r.id, name: r.name, meta: [{ value: r.ruleType }, { value: `${runsForRule(r).length} runs` }] }))}
              selected={picked}
              onChange={setPicked}
              noun="automations"
              placeholder="Search automations…"
            />
          }
        />

        <DataTableToolbar searchValue="" onSearchChange={() => {}} hideSearch onDownload={exportRuns} />
        <div data-table-frame className="rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <SortableTableHead field="executedAt" {...sp} {...pin("executedAt", "min-w-[190px]", true)}>Run date &amp; time</SortableTableHead>
                <SortableTableHead field="rule" {...sp} {...pin("rule", undefined, true)}>Automation name</SortableTableHead>
                <SortableTableHead field="ruleType" {...sp} {...pin("ruleType", undefined, true)}>Automation type</SortableTableHead>
                <SortableTableHead field="processed" {...sp} align="right" {...pin("processed", "text-right", true)}>Entities processed</SortableTableHead>
                <SortableTableHead field="actioned" {...sp} align="right" {...pin("actioned", "text-right", true)}>Entities actioned</SortableTableHead>
                <SortableTableHead field="durationMs" {...sp} align="right" {...pin("durationMs", "text-right", true)}>Duration</SortableTableHead>
                <TableHead className="w-[120px] text-right">
                  <span className="sr-only">Details</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {runs.length === 0 ? (
                <TableEmpty
                  colSpan={COLUMNS}
                  kind={filtered ? "filtered" : "empty"}
                  title={filtered ? "No runs match these filters" : "No runs in these dates"}
                  tip={filtered ? "Try another date range, or clear the filters." : "Try a wider date range. Runs show up here as soon as an automation runs."}
                  action={filtered ? { label: "Clear filters", onClick: clearFilters } : undefined}
                />
              ) : (
                withGroupHeaders(pageRuns, keyOf, (r) => (
                  <TableRow key={r.id} className="group cursor-pointer" onClick={() => setOpenRun(r)}>
                    <TableCell {...pin("executedAt")}>
                      <NameCell
                        status={r.status}
                        name={
                          <>
                            <span className="font-medium text-foreground">{format(r.executedAt, "dd MMM yyyy")}</span>
                            <span className="ml-1.5 text-muted-foreground">{format(r.executedAt, "HH:mm")}</span>
                          </>
                        }
                      />
                    </TableCell>
                    <TableCell {...pin("rule")}>
                      <button
                        type="button"
                        className="font-medium text-primary-text hover:underline"
                        title="Open this automation"
                        onClick={(e) => { e.stopPropagation(); navigate(`/advertising/rules/edit/${r.rule.id}`); }}
                      >
                        {r.rule.name}
                      </button>
                    </TableCell>
                    <TableCell {...pin("ruleType", "text-muted-foreground")}>{r.rule.ruleType}</TableCell>
                    <TableCell {...pin("processed", "text-right tabular-nums")}>{r.processed.toLocaleString()}</TableCell>
                    <TableCell {...pin("actioned", "text-right tabular-nums")}>
                      <span className={cn("font-medium", r.actioned > 0 ? "text-success" : "text-muted-foreground")}>{r.actioned.toLocaleString()}</span>
                      {r.failed > 0 && <span className="ml-1.5 text-2xs text-destructive">· {r.failed} failed</span>}
                    </TableCell>
                    <TableCell {...pin("durationMs", "text-right tabular-nums text-muted-foreground")}>{formatDuration(r.durationMs)}</TableCell>
                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                      <Button variant="outline" size="xs" className="gap-1" onClick={() => setOpenRun(r)} aria-label={`View details of ${r.rule.name}, ${format(r.executedAt, "dd MMM yyyy, HH:mm")}`}>
                        View details
                        <ChevronRight className="h-3 w-3" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ), (k) => <GroupHeaderRow key={`g-${k}`} label={STATUS_LABEL[k] ?? k} count={grouped.counts.get(k) ?? 0} colSpan={COLUMNS} noun="run" />)
              )}
            </TableBody>
          </Table>
          <TablePagination page={current} pageSize={pageSize} totalItems={runs.length} onPageChange={setPage} onPageSizeChange={(s) => { setPageSize(s); setPage(1); }} />
        </div>
      </div>

      {/* The popup's header names the run's own rule. */}
      <RunDetailDialog run={openRun} ruleType={historyTypeFor(openRun?.rule ?? appliedRules[0])} onOpenChange={(o) => !o && setOpenRun(null)} />
    </AppLayout>
  );
}

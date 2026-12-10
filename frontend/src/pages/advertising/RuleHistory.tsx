import { useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { format, startOfDay, endOfDay, subDays } from "date-fns";
import { ChevronRight, Pencil } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SortableTableHead, usePinning } from "@/components/tables/SortableTableHead";
import { TablePagination } from "@/components/tables/TablePagination";
import { Button } from "@/components/ui/button";
import { RunDetailDialog } from "@/components/rules/RunDetailDialog";
import { HistoryEmpty, TriggerMark, downloadCsv } from "@/components/rules/RunMarks";
import { NameCell } from "@/components/status/StatusBadge";
import { formatDuration, historyTypeFor, runsForRule, type RuleRun } from "@/data/mockRuleHistory";
import { ruleById, type AppliedRule } from "@/data/mockRules";
import { cn } from "@/lib/utils";
import { GroupHeaderRow, groupSort, withGroupHeaders } from "@/components/tables/groupRows";

type SortField = "executedAt" | "status" | "trigger" | "processed" | "actioned" | "durationMs";
const PINNABLE: SortField[] = ["executedAt", "trigger", "processed", "actioned", "durationMs"];
const STATUS_ORDER = { failed: 0, partial: 1, success: 2 } as const;

const STATUS_OPTIONS = [
  { value: "all", label: "All statuses", short: "All" },
  { value: "success", label: "Success" },
  { value: "partial", label: "Partial" },
  { value: "failed", label: "Failed" },
];
const GROUP_OPTIONS = [
  { value: "none", label: "No grouping", short: "None" },
  { value: "status", label: "Status" },
  { value: "trigger", label: "Trigger" },
];
const GROUP_LABEL: Record<string, string> = { success: "Success", partial: "Partial", failed: "Failed", scheduled: "Scheduled", manual: "Manual" };
const TRIGGER_OPTIONS = [
  { value: "all", label: "All triggers", short: "All" },
  { value: "scheduled", label: "Scheduled" },
  { value: "manual", label: "Manual" },
];

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Applied Rules › a rule: the second layer, like Campaign Manager › a campaign. Every time this one rule ran (date /
 * status / trigger filters in the page bar); open a run for every entity it touched (RunDetailDialog, the third layer).
 */
export default function RuleHistory() {
  const { ruleId } = useParams<{ ruleId: string }>();
  const rule = ruleById(ruleId);
  const navigate = useNavigate();
  if (!rule) {
    return (
      <AppLayout>
        <div className="space-y-4">
          <PageHeader title="Rules" />
          <AppTaskbar breadcrumbs={[{ label: "Applied Rules", href: "/advertising/rules/applied" }, { label: "Rule not found" }]} />
          <div className="rounded-lg border border-border bg-card">
            <HistoryEmpty
              title="This rule isn't here"
              hint="It may have been deleted, or the link is out of date."
              action={<Button size="xs" variant="outline" onClick={() => navigate("/advertising/rules/applied")}>Back to Applied Rules</Button>}
            />
          </div>
        </div>
      </AppLayout>
    );
  }
  return <RuleRuns rule={rule} />;
}

function RuleRuns({ rule }: { rule: AppliedRule }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [range, setRange] = useState(() => ({ from: subDays(new Date(), 90), to: new Date() }));
  const [status, setStatus] = useState(() => params.get("status") ?? "all");
  const [trigger, setTrigger] = useState("all");
  const [groupBy, setGroupBy] = useState<"none" | "status" | "trigger">("none");
  const [sortField, setSortField] = useState<SortField | null>("executedAt");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [openRun, setOpenRun] = useState<RuleRun | null>(null);

  const ruleType = useMemo(() => historyTypeFor(rule), [rule]);
  const allRuns = runsForRule(rule);

  const runs = useMemo(() => {
    const from = startOfDay(range.from).getTime();
    const to = endOfDay(range.to).getTime();
    const list = allRuns.filter(
      (r) =>
        r.executedAt.getTime() >= from &&
        r.executedAt.getTime() <= to &&
        (status === "all" || r.status === status) &&
        (trigger === "all" || r.trigger === trigger)
    );
    if (!sortField) return list;
    const dir = sortDirection === "asc" ? 1 : -1;
    const val = (r: RuleRun) =>
      sortField === "executedAt" ? r.executedAt.getTime() : sortField === "status" ? STATUS_ORDER[r.status] : r[sortField];
    if (sortField === "trigger") return [...list].sort((a, b) => a.trigger.localeCompare(b.trigger) * dir);
    return [...list].sort((a, b) => ((val(a) as number) - (val(b) as number)) * dir);
  }, [allRuns, range, status, trigger, sortField, sortDirection]);

  const filtered = status !== "all" || trigger !== "all";
  // How the runs in the date range went (ignores the status / trigger filters).
  const counts = useMemo(() => {
    const from = startOfDay(range.from).getTime();
    const to = endOfDay(range.to).getTime();
    const c = { success: 0, partial: 0, failed: 0 };
    allRuns.forEach((r) => { const t = r.executedAt.getTime(); if (t >= from && t <= to) c[r.status]++; });
    return c;
  }, [allRuns, range]);
  // Group by (page bar): each group's runs sit together under a thin header row.
  const keyOf = groupBy === "status" ? (r: RuleRun) => r.status : groupBy === "trigger" ? (r: RuleRun) => r.trigger : null;
  const grouped = groupSort(runs, keyOf, groupBy === "status" ? ["failed", "partial", "success"] : ["scheduled", "manual"]);
  const pageRuns = grouped.rows.slice((page - 1) * pageSize, page * pageSize);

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

  const clearFilters = () => {
    setStatus("all");
    setTrigger("all");
    setPage(1);
  };

  const exportRuns = () =>
    downloadCsv(
      `${rule.name.toLowerCase().replace(/\s+/g, "-")}-runs.csv`,
      ["Run date & time", "Status", "Trigger", "Entities processed", "Entities actioned", "Failed", "Duration"],
      runs.map((r) => [format(r.executedAt, "yyyy-MM-dd HH:mm"), r.status, r.trigger, r.processed, r.actioned, r.failed, formatDuration(r.durationMs)])
    );

  return (
    <AppLayout>
      <div className="space-y-4">
        <PageHeader title="Rules" />

        <AppTaskbar
          breadcrumbs={[{ label: "Applied Rules", href: "/advertising/rules/applied" }, { label: rule.name }]}
          showDateRange
          dateRangeOverride={range}
          onDateRangeOverrideChange={(r) => {
            setRange(r);
            setPage(1);
          }}
          filters={[
            { key: "status", label: "Status", value: status, options: STATUS_OPTIONS, onChange: (v: string) => { setStatus(v); setPage(1); } },
            { key: "trigger", label: "Trigger", value: trigger, options: TRIGGER_OPTIONS, onChange: (v: string) => { setTrigger(v); setPage(1); } },
            { key: "group", label: "Group by", value: groupBy, options: GROUP_OPTIONS, onChange: (v: string) => { setGroupBy(v as typeof groupBy); setPage(1); } },
          ]}
        />

        {/* The rule at a glance: status, type, schedule, scope, last run and how its runs went in this range. */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-2.5">
          <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <NameCell status={rule.status} name={<span className="font-medium text-foreground">{cap(rule.status)}</span>} />
            <span className="text-muted-foreground">{rule.ruleType}</span>
            <span className="text-muted-foreground">{rule.frequency}</span>
            <span className="text-muted-foreground"><span className="tabular-nums text-foreground">{rule.entitiesCount.toLocaleString()}</span> {rule.entityLabel}</span>
            <span className="text-muted-foreground">Last run <span className="text-foreground">{allRuns[0] ? format(allRuns[0].executedAt, "dd MMM yyyy, HH:mm") : "never"}</span></span>
            {allRuns.length > 0 && (
              <span className="text-muted-foreground">
                In this range: <span className="tabular-nums text-foreground">{counts.success}</span> successful
                {counts.partial > 0 && <> · <span className="tabular-nums text-foreground">{counts.partial}</span> partial</>}
                {counts.failed > 0 && <> · <span className="tabular-nums text-destructive">{counts.failed}</span> failed</>}
              </span>
            )}
          </div>
          <Button variant="outline" size="xs" className="gap-1.5" onClick={() => navigate(`/advertising/rules/edit/${rule.id}`)}>
            <Pencil className="h-3 w-3" />
            Edit rule
          </Button>
        </div>

        {/* Every run of this rule. Toolbar and table share one card. */}
        <DataTableToolbar
          searchValue=""
          onSearchChange={() => {}}
          hideSearch
          onDownload={exportRuns}
        />
        <div data-table-frame className="rounded-lg border border-border bg-card">
          {runs.length === 0 ? (
            allRuns.length === 0 ? (
              <HistoryEmpty
                title="No runs yet"
                hint={rule.status === "draft" ? "Drafts don't run. Apply the rule and its runs show up here." : `${rule.name} hasn't run yet. Its runs show up here after the first one.`}
              />
            ) : (
              <HistoryEmpty
                title="No runs match these filters"
                hint="Try another date range, or clear the status and trigger filters."
                action={filtered ? <Button size="xs" variant="outline" onClick={clearFilters}>Clear filters</Button> : undefined}
              />
            )
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <SortableTableHead field="executedAt" {...sp} {...pin("executedAt", "min-w-[180px]", true)}>Run date &amp; time</SortableTableHead>
                    <SortableTableHead field="trigger" {...sp} {...pin("trigger", undefined, true)}>Trigger</SortableTableHead>
                    <SortableTableHead field="processed" {...sp} align="right" {...pin("processed", "text-right", true)}>Entities processed</SortableTableHead>
                    <SortableTableHead field="actioned" {...sp} align="right" {...pin("actioned", "text-right", true)}>Entities actioned</SortableTableHead>
                    <SortableTableHead field="durationMs" {...sp} align="right" {...pin("durationMs", "text-right", true)}>Duration</SortableTableHead>
                    <TableHead className="w-[120px] text-right">
                      <span className="sr-only">Details</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {withGroupHeaders(pageRuns, keyOf, (r) => (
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
                      <TableCell {...pin("trigger")}><TriggerMark trigger={r.trigger} /></TableCell>
                      <TableCell {...pin("processed", "text-right tabular-nums")}>{r.processed.toLocaleString()}</TableCell>
                      <TableCell {...pin("actioned", "text-right tabular-nums")}>
                        <span className={cn("font-medium", r.actioned > 0 ? "text-success" : "text-muted-foreground")}>{r.actioned.toLocaleString()}</span>
                        <span className="ml-1 text-2xs text-faint">of {r.processed.toLocaleString()}</span>
                        {r.failed > 0 && <span className="ml-1.5 text-2xs text-destructive">· {r.failed} failed</span>}
                      </TableCell>
                      <TableCell {...pin("durationMs", "text-right tabular-nums text-muted-foreground")}>{formatDuration(r.durationMs)}</TableCell>
                      <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                        <Button variant="outline" size="xs" className="gap-1" onClick={() => setOpenRun(r)} aria-label="View run details">
                          View details
                          <ChevronRight className="h-3 w-3" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ), (k) => <GroupHeaderRow key={`g-${k}`} label={GROUP_LABEL[k] ?? k} count={grouped.counts.get(k) ?? 0} colSpan={6} noun="run" />)}
                </TableBody>
              </Table>
              <TablePagination
                page={page}
                pageSize={pageSize}
                totalItems={runs.length}
                onPageChange={setPage}
                onPageSizeChange={(s) => {
                  setPageSize(s);
                  setPage(1);
                }}
              />
            </>
          )}
        </div>
      </div>

      <RunDetailDialog run={openRun} ruleType={ruleType} onOpenChange={(o) => !o && setOpenRun(null)} />
    </AppLayout>
  );
}

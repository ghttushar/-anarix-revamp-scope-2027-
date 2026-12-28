import { useState } from "react";
import { SortableTableHead, usePinning } from "@/components/tables/SortableTableHead";
import { sortRows } from "@/components/tables/sortRows";
import { TableEmpty } from "@/components/kit/EmptyState";
import { usePersistentState } from "@/hooks/usePersistentState";
import { useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { MultiSearchPicker } from "@/components/bars";
import { isPicked } from "@/lib/adPickerItems";
import { TablePagination } from "@/components/tables/TablePagination";
import { ToneMark } from "@/components/status/StatusBadge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CircleStop, Edit, Pause, Play, Trash2 } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { HoldButton } from "@/components/motion/HoldButton";
import { StatusBulkAction } from "@/components/advertising/StatusBulkAction";
import { toast } from "@/lib/toast";
import { appliedRules, type AppliedRule } from "@/data/mockRules";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { runsForRule } from "@/data/mockRuleHistory";
import { GroupHeaderRow, groupSort, withGroupHeaders } from "@/components/tables/groupRows";

const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
/** The page bar's filters (they replace the old status tabs). Each option says how many rules it holds. */
const optionsOf = (rules: AppliedRule[], key: "status" | "ruleType" | "frequency", all: string, label = (v: string) => v) => [
  { value: "all", label: all, short: "All" },
  ...[...new Set(rules.map((r) => r[key]))].sort().map((v) => ({ value: v, label: `${label(v)} · ${rules.filter((r) => r[key] === v).length}`, short: label(v) })),
];
const GROUP_OPTIONS = [
  { value: "none", label: "No grouping", short: "None" },
  { value: "entity", label: "Entity", description: "Campaigns, keywords, products… each under its own header" },
];
const ENTITY_ORDER = ["campaigns", "keywords", "products", "brands"];
type BulkStatus = "active" | "paused" | "ended";
const BULK_VERB: Record<BulkStatus, string> = { active: "activated", paused: "paused", ended: "ended" };

type SortKey = "name" | "ruleType" | "entitiesCount" | "frequency" | "lastRun" | "status";
const SORT_KEYS: SortKey[] = ["name", "ruleType", "entitiesCount", "frequency", "lastRun", "status"];


const breadcrumbItems = [
  { label: "Automation", href: "/advertising/rules/applied" },
  { label: "Applied Automations" },
];
export default function AppliedRules() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  // Old links used ?tab=active; that now sets the Status filter.
  const initialStatus = searchParams.get("tab") || "all";

  const viewKey = useLocation().pathname; // this view's saved state (§15)
  const [status, setStatusFilter] = useState(initialStatus);
  const [ruleType, setRuleType] = usePersistentState(`${viewKey}:automationType`, "all");
  const [schedule, setSchedule] = usePersistentState(`${viewKey}:schedule`, "all");
  const [groupBy, setGroupByState] = usePersistentState<"none" | "entity">(`${viewKey}:groupBy`, "none");
  const grouping = groupBy !== "none";
  // Row actions (edit rule) only show in edit mode, as the first column.
  const [viewMode, setViewModeState] = useState<"view" | "edit">("view");
  const editing = viewMode === "edit";
  const cols = editing ? 7 : 5;
  // The rules (a working copy, so bulk actions change them) and the rows ticked in edit mode.
  const [rules, setRules] = useState<AppliedRule[]>(appliedRules);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  // Leaving edit mode clears the ticks (bulk actions only live in edit mode, as in Campaign Manager).
  const setViewMode = (m: "view" | "edit") => {
    setViewModeState(m);
    if (m === "view") setSelected(new Set());
  };
  // The page bar's multi-select search (empty = every rule shows).
  const [picked, setPicked] = usePersistentState<string[]>(`${viewKey}:picked`, []);
  const [rowsPerPage, setRowsPerPage] = usePersistentState(`${viewKey}:rows`, "10");
  const [page, setPage] = usePersistentState(`${viewKey}:page`, 0);
  const [sortKey, setSortKey] = usePersistentState<SortKey>(`${viewKey}:sortKey`, "name");
  const [sortDir, setSortDir] = usePersistentState<"asc" | "desc">(`${viewKey}:sortDir`, "asc");

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  // Grouped rows can't be edited: turning grouping on leaves edit mode (and clears the ticks).
  const setGroupBy = (g: "none" | "entity") => {
    setGroupByState(g);
    if (g !== "none") setViewMode("view");
    setPage(0);
  };
  const filtersOn = status !== "all" || ruleType !== "all" || schedule !== "all";
  const clearFilters = () => { setStatusFilter("all"); setRuleType("all"); setSchedule("all"); setPage(0); };

  const filteredRules = rules.filter((rule) =>
    (status === "all" || rule.status === status) &&
    (ruleType === "all" || rule.ruleType === ruleType) &&
    (schedule === "all" || rule.frequency === schedule) &&
    isPicked(picked, rule.id)
  );

  // Group by entity (the page bar): each entity's rules sit together under a thin header row.
  const keyOf = grouping ? (r: AppliedRule) => r.entityLabel : null;
  const grouped = groupSort(sortRows(filteredRules, sortKey, sortDir), keyOf, ENTITY_ORDER);
  const sorted = grouped.rows;

  const perPage = parseInt(rowsPerPage);
  const totalPages = Math.ceil(sorted.length / perPage);
  const pageData = sorted.slice(page * perPage, (page + 1) * perPage);

  // Ticking: the header box ticks / unticks the rows on this page.
  const pageAllTicked = pageData.length > 0 && pageData.every((r) => selected.has(r.id));
  const pageSomeTicked = pageData.some((r) => selected.has(r.id));
  const tickPage = (on: boolean) => setSelected((prev) => { const next = new Set(prev); pageData.forEach((r) => (on ? next.add(r.id) : next.delete(r.id))); return next; });
  const tick = (id: string, on: boolean) => setSelected((prev) => { const next = new Set(prev); if (on) next.add(id); else next.delete(id); return next; });
  const ticked = rules.filter((r) => selected.has(r.id));

  /** Move the ticked rules to a status. Rules already there (or that can't move: ended rules don't restart) are skipped. */
  const setStatus = (to: BulkStatus) => {
    const movable = ticked.filter((r) => r.status !== to && !(r.status === "ended" && to !== "ended") && !(r.status === "draft" && to === "paused"));
    if (movable.length === 0) {
      toast.info(`Nothing to change`, { description: `The ticked automations can't be ${BULK_VERB[to]} from their current status.` });
      return;
    }
    const before = rules;
    const ids = new Set(movable.map((r) => r.id));
    setRules((rs) => rs.map((r) => (ids.has(r.id) ? { ...r, status: to } : r)));
    setSelected(new Set());
    const skipped = ticked.length - movable.length;
    toast.success(`${movable.length} automation${movable.length === 1 ? "" : "s"} ${BULK_VERB[to]}`, {
      description: skipped ? `${skipped} skipped — already ${to} or can't change` : undefined,
      action: { label: "Undo", onClick: () => setRules(before) },
    });
  };
  const deleteTicked = () => {
    const before = rules;
    const n = ticked.length;
    setRules((rs) => rs.filter((r) => !selected.has(r.id)));
    setSelected(new Set());
    toast.success(`${n} automation${n === 1 ? "" : "s"} deleted`, { action: { label: "Undo", onClick: () => setRules(before) } });
  };
  const none = ticked.length === 0;
  const hint = none ? "Tick automations first" : `Applies to ${ticked.length} automation${ticked.length === 1 ? "" : "s"}`;

  const { pinnedColumns, handlePinToggle, ps, pc } = usePinning(SORT_KEYS);
  const sp = { sortField: sortKey, sortDirection: sortDir, onSort: (f: string) => handleSort(f as SortKey), pinnedColumns, onPinToggle: handlePinToggle };
  /** Pinned column: sticky style + opaque background (header or body). */
  const pin = (field: SortKey, className?: string, isHeader = false) => ({ style: ps(field), className: cn(className, pc(field, isHeader)) || undefined });
  const SortHeader = ({ label, field }: { label: string; field: SortKey }) => (
    <SortableTableHead field={field} {...sp} {...pin(field, undefined, true)}>{label}</SortableTableHead>
  );

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Applied Automations"
          subtitle="Every automation you've switched on — and what each one is up to"
        />
        <AppTaskbar
          filters={[
            { key: "status", label: "Status", value: status, options: optionsOf(rules, "status", "All statuses", cap), onChange: (v: string) => { setStatusFilter(v); setPage(0); } },
            { key: "ruleType", label: "Automation type", value: ruleType, options: optionsOf(rules, "ruleType", "All automation types"), onChange: (v: string) => { setRuleType(v); setPage(0); } },
            { key: "schedule", label: "Schedule", value: schedule, options: optionsOf(rules, "frequency", "All schedules"), onChange: (v: string) => { setSchedule(v); setPage(0); } },
            { key: "group", label: "Group by", value: groupBy, options: GROUP_OPTIONS, onChange: (v: string) => setGroupBy(v as "none" | "entity") },
          ]}
          searchSlot={
            <MultiSearchPicker
              items={rules.map((r) => ({ id: r.id, name: r.name, meta: [{ value: r.ruleType }, { value: ((x: string) => x.charAt(0).toUpperCase() + x.slice(1))(r.status) }, { label: r.frequency, value: `· ${r.entitiesCount} ${r.entityLabel}` }] }))}
              selected={picked}
              onChange={(ids) => { setPicked(ids); setPage(0); }}
              noun="automations"
              placeholder="Search automations…"
            />
          }
        />

        <DataTableToolbar
          searchValue=""
          onSearchChange={() => {}}
          hideSearch
          primaryAction={{ label: "Create automation", write: true, onClick: () => navigate("/advertising/rules/agents") }}
          showViewToggle
          editDisabledReason={grouping ? "Grouped rows can't be edited. Set Group by to None first." : undefined}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          selection={{
            count: ticked.length,
            total: sorted.length,
            onClear: () => setSelected(new Set()),
            onSelectAll: () => setSelected(new Set(sorted.map((r) => r.id))),
            actions: (
              <>
                {/* One Status dropdown (Active / Paused / End), not a button per status. */}
                <StatusBulkAction<BulkStatus>
                  none={none}
                  hint={hint}
                  onSelect={setStatus}
                  options={[
                    { value: "active", label: "Active", icon: Play, tone: "on" },
                    { value: "paused", label: "Pause", icon: Pause, tone: "off" },
                    { value: "ended", label: "End", icon: CircleStop, tone: "danger" },
                  ]}
                />
                <HoldButton aria-label="Hold to delete the ticked automations" disabled={none} onConfirm={deleteTicked}>
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </HoldButton>
              </>
            ),
          }}
        />

        <div data-table-frame className="rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="bg-card hover:bg-card">
                {editing && (
                  <TableHead className="w-10 text-center [&>button]:mx-auto [&>button]:flex">
                    <Checkbox checked={pageAllTicked ? true : pageSomeTicked ? "indeterminate" : false} onCheckedChange={(c) => tickPage(c === true)} aria-label="Select all automations on this page" />
                  </TableHead>
                )}
                {editing && <TableHead className="w-[72px] text-center">Actions</TableHead>}
                <SortHeader label="Automation Name" field="name" />
                <SortHeader label="Automation Type" field="ruleType" />
                <SortHeader label="Entities Count" field="entitiesCount" />
                <SortHeader label="Schedule" field="frequency" />
                <SortHeader label="Last Run" field="lastRun" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageData.length === 0 ? (
                picked.length > 0 ? (
                  <TableEmpty colSpan={cols} kind="filtered" title="None of the kept automations match the filters" tip="Clear the search in the page bar to see every automation." action={{ label: "Clear search", onClick: () => setPicked([]) }} />
                ) : !filtersOn ? (
                  <TableEmpty colSpan={cols} title="No automations yet" tip="Automations watch your campaigns and adjust bids and budgets for you. Start from a template or describe one to Ann." action={{ label: "Create automation", onClick: () => navigate("/advertising/rules/agents") }} />
                ) : (
                  <TableEmpty colSpan={cols} kind="filtered" title="No automations match these filters" tip="Try another status, automation type or schedule." action={{ label: "Clear filters", onClick: clearFilters }} />
                )
              ) : (
                withGroupHeaders(pageData, keyOf, (rule) => (
                  <TableRow key={rule.id} className="group" data-state={selected.has(rule.id) ? "selected" : undefined}>
                    {editing && (
                      <TableCell className="text-center [&>button]:mx-auto [&>button]:flex">
                        <Checkbox checked={selected.has(rule.id)} onCheckedChange={(c) => tick(rule.id, c === true)} aria-label={`Select ${rule.name}`} />
                      </TableCell>
                    )}
                    {editing && (
                      <TableCell className="text-center">
                        <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={`Edit ${rule.name}`} title="Edit automation" onClick={() => navigate(`/advertising/rules/edit/${rule.id}`)}>
                          <Edit className="h-3.5 w-3.5" />
                        </Button>
                      </TableCell>
                    )}
                    <TableCell {...pin("name")}>
                      {/* One line here: the name, then its status. */}
                      <div className="flex min-w-0 items-center gap-2">
                          <button
                            className="min-w-0 truncate font-medium text-primary-text hover:underline"
                            title={rule.status === "draft" ? "Open the draft" : "Open this automation"}
                            onClick={() => navigate(`/advertising/rules/edit/${rule.id}`)}
                          >
                            {rule.name}
                          </button>
                          <ToneMark status={rule.status} />
                      </div>
                    </TableCell>
                    <TableCell {...pin("ruleType", "text-muted-foreground")}>{rule.ruleType}</TableCell>
                    <TableCell {...pin("entitiesCount")}>
                      <button className="text-primary-text hover:underline">
                        {rule.entitiesCount} {rule.entityLabel}
                      </button>
                    </TableCell>
                    <TableCell {...pin("frequency", "text-muted-foreground")}>{rule.frequency}</TableCell>
                    <TableCell {...pin("lastRun", "text-muted-foreground")}>
                      {(() => {
                        const last = runsForRule(rule)[0];
                        return last ? (
                          <span className="flex items-center gap-2 whitespace-nowrap">
                            {/* Its runs live on Rules History; this opens them with the rule picked. */}
                            <button className="hover:text-primary-text hover:underline" title={`See every run of ${rule.name}`} onClick={() => navigate(`/advertising/rules/history?rule=${rule.id}`)}>
                              {format(last.executedAt, "dd MMM yyyy, HH:mm")}
                            </button>
                            <ToneMark status={last.status} />
                          </span>
                        ) : (
                          <span className="text-faint">Never run</span>
                        );
                      })()}
                    </TableCell>
                  </TableRow>
                ), (k) => <GroupHeaderRow key={`g-${k}`} label={cap(k)} count={grouped.counts.get(k) ?? 0} colSpan={cols} noun="automation" />)
              )}
            </TableBody>
          </Table>
          <TablePagination
            page={page + 1}
            pageSize={perPage}
            totalItems={sorted.length}
            onPageChange={(n) => setPage(n - 1)}
            onPageSizeChange={(n) => setRowsPerPage(String(n))}
          />
        </div>
      </div>
</AppLayout>
  );
}

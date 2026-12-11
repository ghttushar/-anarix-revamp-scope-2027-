import { useState } from "react";
import { SortableTableHead, usePinning } from "@/components/tables/SortableTableHead";
import { sortRows } from "@/components/tables/sortRows";
import { TableEmpty } from "@/components/kit/EmptyState";
import { usePersistentState } from "@/hooks/usePersistentState";
import { useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { UnderlineTabs } from "@/components/advertising/UnderlineTabs";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { MultiSearchPicker } from "@/components/bars";
import { isPicked } from "@/lib/adPickerItems";
import { TablePagination } from "@/components/tables/TablePagination";
import { NameCell } from "@/components/status/StatusBadge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CircleStop, Edit, Pause, Play, Trash2 } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { HoldButton } from "@/components/motion/HoldButton";
import { BarIconButton } from "@/components/bars";
import { toast } from "@/lib/toast";
import { appliedRules, type AppliedRule } from "@/data/mockRules";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { runsForRule } from "@/data/mockRuleHistory";

const tabsFor = (rules: AppliedRule[]) => [
  { value: "all", label: "All Rules", count: rules.length },
  { value: "active", label: "Active", count: rules.filter((r) => r.status === "active").length },
  { value: "paused", label: "Paused", count: rules.filter((r) => r.status === "paused").length },
  { value: "draft", label: "Drafts", count: rules.filter((r) => r.status === "draft").length },
  { value: "ended", label: "Ended", count: rules.filter((r) => r.status === "ended").length },
];
type BulkStatus = "active" | "paused" | "ended";
const BULK_VERB: Record<BulkStatus, string> = { active: "activated", paused: "paused", ended: "ended" };

type SortKey = "name" | "ruleType" | "entitiesCount" | "frequency" | "lastRun" | "status";
const SORT_KEYS: SortKey[] = ["name", "ruleType", "entitiesCount", "frequency", "lastRun", "status"];


const breadcrumbItems = [
  { label: "Rules", href: "/advertising/rules/applied" },
  { label: "Applied Rules" },
];
export default function AppliedRules() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") || "all";

  const viewKey = useLocation().pathname; // this view's saved state (§15)
  const [activeTab, setActiveTab] = useState(initialTab);
  // Row actions (edit rule) only show in edit mode, as the first column.
  const [viewMode, setViewModeState] = useState<"view" | "edit">("view");
  const editing = viewMode === "edit";
  const cols = editing ? 7 : 5;
  // The rules (a working copy, so bulk actions change them) and the rows ticked in edit mode.
  const [rules, setRules] = useState<AppliedRule[]>(appliedRules);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const statusTabs = tabsFor(rules);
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

  const handleTabChange = (value: string) => {
    setActiveTab(value);
    setPage(0);
  };

  const filteredRules = (activeTab === "all"
    ? rules
    : rules.filter((rule) => rule.status === activeTab)
  ).filter((rule) => isPicked(picked, rule.id));

  const sorted = sortRows(filteredRules, sortKey, sortDir);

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
      toast.info(`Nothing to change`, { description: `The ticked rules can't be ${BULK_VERB[to]} from their current status.` });
      return;
    }
    const before = rules;
    const ids = new Set(movable.map((r) => r.id));
    setRules((rs) => rs.map((r) => (ids.has(r.id) ? { ...r, status: to } : r)));
    setSelected(new Set());
    const skipped = ticked.length - movable.length;
    toast.success(`${movable.length} rule${movable.length === 1 ? "" : "s"} ${BULK_VERB[to]}`, {
      description: skipped ? `${skipped} skipped — already ${to} or can't change` : undefined,
      action: { label: "Undo", onClick: () => setRules(before) },
    });
  };
  const deleteTicked = () => {
    const before = rules;
    const n = ticked.length;
    setRules((rs) => rs.filter((r) => !selected.has(r.id)));
    setSelected(new Set());
    toast.success(`${n} rule${n === 1 ? "" : "s"} deleted`, { action: { label: "Undo", onClick: () => setRules(before) } });
  };
  const none = ticked.length === 0;
  const hint = none ? "Tick rules first" : `Applies to ${ticked.length} rule${ticked.length === 1 ? "" : "s"}`;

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
          title="Applied Rules"
          subtitle="Every rule you've switched on — and what each one is up to"
        />
        <AppTaskbar
          searchSlot={
            <MultiSearchPicker
              items={rules.map((r) => ({ id: r.id, name: r.name, meta: [{ value: r.ruleType }, { value: ((x: string) => x.charAt(0).toUpperCase() + x.slice(1))(r.status) }, { label: r.frequency, value: `· ${r.entitiesCount} ${r.entityLabel}` }] }))}
              selected={picked}
              onChange={(ids) => { setPicked(ids); setPage(0); }}
              noun="rules"
              placeholder="Search rules…"
            />
          }
        />

        {/* Status Filter Tabs */}
        <UnderlineTabs tabs={statusTabs} value={activeTab} onChange={handleTabChange} />

        <DataTableToolbar
          searchValue=""
          onSearchChange={() => {}}
          hideSearch
          primaryAction={{ label: "Create rule", write: true, onClick: () => navigate("/advertising/rules/agents") }}
          showViewToggle
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          selection={{
            count: ticked.length,
            total: sorted.length,
            onClear: () => setSelected(new Set()),
            onSelectAll: () => setSelected(new Set(sorted.map((r) => r.id))),
            actions: (
              <>
                <BarIconButton data-write-action icon={Play} name="Activate" label="Activate the ticked rules" hint={hint} disabled={none} onClick={() => setStatus("active")} />
                <BarIconButton data-write-action icon={Pause} name="Pause" label="Pause the ticked rules" hint={hint} disabled={none} onClick={() => setStatus("paused")} />
                <HoldButton aria-label="Hold to end the ticked rules" disabled={none} onConfirm={() => setStatus("ended")}>
                  <CircleStop className="h-3.5 w-3.5" /> End
                </HoldButton>
                <HoldButton aria-label="Hold to delete the ticked rules" disabled={none} onConfirm={deleteTicked}>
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
                    <Checkbox checked={pageAllTicked ? true : pageSomeTicked ? "indeterminate" : false} onCheckedChange={(c) => tickPage(c === true)} aria-label="Select all rules on this page" />
                  </TableHead>
                )}
                {editing && <TableHead className="w-[72px] text-center">Actions</TableHead>}
                <SortHeader label="Rule Name" field="name" />
                <SortHeader label="Rule Type" field="ruleType" />
                <SortHeader label="Entities Count" field="entitiesCount" />
                <SortHeader label="Schedule" field="frequency" />
                <SortHeader label="Last Run" field="lastRun" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageData.length === 0 ? (
                picked.length > 0 ? (
                  <TableEmpty colSpan={cols} kind="filtered" title="None of the kept rules are on this tab" tip="Clear the search in the page bar to see every rule." action={{ label: "Clear search", onClick: () => setPicked([]) }} />
                ) : activeTab === "all" ? (
                  <TableEmpty colSpan={cols} title="No rules yet" tip="Rules watch your campaigns and adjust bids and budgets for you. Start from a template or describe one to Aan." action={{ label: "Create rule", onClick: () => navigate("/advertising/rules/agents") }} />
                ) : (
                  <TableEmpty colSpan={cols} kind="filtered" title={`No ${activeTab} rules`} tip="Rules move here when their status changes." action={{ label: "Show all rules", onClick: () => setActiveTab("all") }} />
                )
              ) : (
                pageData.map((rule) => (
                  <TableRow key={rule.id} className="group" data-state={selected.has(rule.id) ? "selected" : undefined}>
                    {editing && (
                      <TableCell className="text-center [&>button]:mx-auto [&>button]:flex">
                        <Checkbox checked={selected.has(rule.id)} onCheckedChange={(c) => tick(rule.id, c === true)} aria-label={`Select ${rule.name}`} />
                      </TableCell>
                    )}
                    {editing && (
                      <TableCell className="text-center">
                        <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={`Edit ${rule.name}`} title="Edit rule" onClick={() => navigate(`/advertising/rules/edit/${rule.id}`)}>
                          <Edit className="h-3.5 w-3.5" />
                        </Button>
                      </TableCell>
                    )}
                    <TableCell {...pin("name")}>
                      <NameCell
                        status={rule.status}
                        name={
                          <button
                            className="text-sm font-medium text-primary-text hover:underline"
                            title={rule.status === "draft" ? "Open the draft" : "See every run of this rule"}
                            // One layer deeper: this rule's run history. Drafts never ran, so they open in the editor.
                            onClick={() => navigate(rule.status === "draft" ? `/advertising/rules/edit/${rule.id}` : `/advertising/rules/applied/${rule.id}`)}
                          >
                            {rule.name}
                          </button>
                        }
                      />
                    </TableCell>
                    <TableCell {...pin("ruleType", "text-muted-foreground")}>{rule.ruleType}</TableCell>
                    <TableCell {...pin("entitiesCount")}>
                      <button className="text-sm text-primary-text hover:underline">
                        {rule.entitiesCount} {rule.entityLabel}
                      </button>
                    </TableCell>
                    <TableCell {...pin("frequency", "text-muted-foreground")}>{rule.frequency}</TableCell>
                    <TableCell {...pin("lastRun", "text-muted-foreground text-xs")}>
                      {(() => {
                        const last = runsForRule(rule)[0];
                        return last ? (
                          <NameCell status={last.status} name={<span className="text-xs text-muted-foreground">{format(last.executedAt, "dd MMM yyyy, HH:mm")}</span>} />
                        ) : (
                          <span className="text-faint">Never run</span>
                        );
                      })()}
                    </TableCell>
                  </TableRow>
                ))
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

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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Edit, Plus, ChevronLeft, ChevronRight } from "lucide-react";
import { appliedRules, type AppliedRule } from "@/data/mockRules";
import { cn } from "@/lib/utils";
const statusStyles: Record<string, string> = {
  active: "bg-success/10 text-success border-success/20",
  paused: "bg-warning/10 text-warning border-warning/20",
  draft: "bg-muted text-muted-foreground border-muted",
  ended: "bg-destructive/10 text-destructive border-destructive/20",
};

const statusTabs = [
  { value: "all", label: "All Rules", count: appliedRules.length },
  { value: "active", label: "Active", count: appliedRules.filter((r) => r.status === "active").length },
  { value: "paused", label: "Paused", count: appliedRules.filter((r) => r.status === "paused").length },
  { value: "draft", label: "Drafts", count: appliedRules.filter((r) => r.status === "draft").length },
  { value: "ended", label: "Ended", count: appliedRules.filter((r) => r.status === "ended").length },
];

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
    ? appliedRules
    : appliedRules.filter((rule) => rule.status === activeTab)
  ).filter((rule) => isPicked(picked, rule.id));

  const sorted = sortRows(filteredRules, sortKey, sortDir);

  const perPage = parseInt(rowsPerPage);
  const totalPages = Math.ceil(sorted.length / perPage);
  const pageData = sorted.slice(page * perPage, (page + 1) * perPage);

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
              items={appliedRules.map((r) => ({ id: r.id, name: r.name, meta: [{ value: r.ruleType }, { value: ((x: string) => x.charAt(0).toUpperCase() + x.slice(1))(r.status) }, { label: r.frequency, value: `· ${r.entitiesCount} ${r.entityLabel}` }] }))}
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
        />

        <div data-table-frame className="rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="bg-card hover:bg-card">
                <SortHeader label="Rule Name" field="name" />
                <SortHeader label="Rule Type" field="ruleType" />
                <SortHeader label="Entities Count" field="entitiesCount" />
                <SortHeader label="Schedule" field="frequency" />
                <SortHeader label="Last Run" field="lastRun" />
                <SortHeader label="Status" field="status" />
                <TableHead className="w-[60px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageData.length === 0 ? (
                picked.length > 0 ? (
                  <TableEmpty colSpan={7} kind="filtered" title="None of the kept rules are on this tab" tip="Clear the search in the page bar to see every rule." action={{ label: "Clear search", onClick: () => setPicked([]) }} />
                ) : activeTab === "all" ? (
                  <TableEmpty colSpan={7} title="No rules yet" tip="Rules watch your campaigns and adjust bids and budgets for you. Start from a template or describe one to Aan." action={{ label: "Create rule", onClick: () => navigate("/advertising/rules/agents") }} />
                ) : (
                  <TableEmpty colSpan={7} kind="filtered" title={`No ${activeTab} rules`} tip="Rules move here when their status changes." action={{ label: "Show all rules", onClick: () => setActiveTab("all") }} />
                )
              ) : (
                pageData.map((rule) => (
                  <TableRow key={rule.id} className="group">
                    <TableCell {...pin("name")}>
                      <button
                        className="text-sm font-medium text-primary hover:underline"
                        onClick={() => navigate(`/advertising/rules/edit/${rule.id}`)}
                      >
                        {rule.name}
                      </button>
                    </TableCell>
                    <TableCell {...pin("ruleType", "text-muted-foreground")}>{rule.ruleType}</TableCell>
                    <TableCell {...pin("entitiesCount")}>
                      <button className="text-sm text-primary hover:underline">
                        {rule.entitiesCount} {rule.entityLabel}
                      </button>
                    </TableCell>
                    <TableCell {...pin("frequency", "text-muted-foreground")}>{rule.frequency}</TableCell>
                    <TableCell {...pin("lastRun", "text-muted-foreground text-xs")}>{rule.lastRun}</TableCell>
                    <TableCell {...pin("status")}>
                      <Badge variant="outline" className={statusStyles[rule.status]}>{rule.status}</Badge>
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => navigate(`/advertising/rules/edit/${rule.id}`)}
                      >
                        <Edit className="h-3.5 w-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>Rows per page</span>
            <Select value={rowsPerPage} onValueChange={(v) => { setRowsPerPage(v); setPage(0); }}>
              <SelectTrigger className="h-7 w-[65px] text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="5">5</SelectItem>
                <SelectItem value="10">10</SelectItem>
                <SelectItem value="25">25</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>Page {page + 1} of {Math.max(totalPages, 1)}</span>
            <Button variant="ghost" size="icon" className="h-7 w-7" disabled={page === 0} onClick={() => setPage((p) => p - 1)} title="Previous page">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" className="h-7 w-7" disabled={page >= totalPages - 1} onClick={() => setPage((p) => p + 1)} title="Next page">
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
</AppLayout>
  );
}

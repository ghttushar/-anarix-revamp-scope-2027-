import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { exportVisibleTable } from "@/lib/exportCsv";
import { TablePagination } from "@/components/tables/TablePagination";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { UnderlineTabs } from "@/components/advertising/UnderlineTabs";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { AddKeywordTargetModal } from "@/components/advertising/AddKeywordTargetModal";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SortableTableHead, getSortHandler, usePinning } from "@/components/tables/SortableTableHead";
import { sortRows } from "@/components/tables/sortRows";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import {
  mockTargetingActions,
  mockTargetCampaigns,
  mockTargetAdGroups,
  mockTargetingHistory,
  mockTargetingArchive,
  targetingActionProduct,
  TARGETING_CURRENT_USER,
  TARGETING_MATCH_LABEL,
  type TargetingArchiveEntry,
  type TargetingHistoryEntry,
  type TargetingLogMatchType,
} from "@/data/mockTargetingActions";
import { TargetingArchiveTable, TargetingHistoryTable, formatLogTime } from "@/components/advertising/TargetingActionsLog";
import { exportCsv } from "@/lib/exportCsv";
import { MatchTypePicker } from "@/components/advertising/MatchTypePicker";
import { TargetingBulkActions, type BidMode, type MatchChange, type TermType } from "@/components/advertising/TargetingBulkActions";
import { cn } from "@/lib/utils";
import { DeltaBadge } from "@/components/ui/delta-badge";
import { getDelta } from "@/lib/utils/deltaGenerator";
import { toast } from "@/lib/toast";
import { useCurrency } from "@/contexts/CurrencyContext";
import { useMarketplace } from "@/contexts/MarketplaceContext";
import { AnimatePresence } from "framer-motion";
import { MotionTableRow, rowMotion, rowToggle } from "@/components/kit/AnimatedList";
import { TableEmpty } from "@/components/kit/EmptyState";
import { removeWithUndo } from "@/lib/undo";
import { mockRequest } from "@/lib/mockApi";
import { BarIconButton, MultiSearchPicker } from "@/components/bars";
import { ArchiveRestore, Star } from "lucide-react";
import { ProductThumb } from "@/components/kit/ProductThumb";
import { isPicked } from "@/lib/adPickerItems";

type TargetingTab = "keyword-action" | "product-action" | "keyword-negation" | "product-negation" | "history" | "archive";

/** The same six tabs on every marketplace, Amazon and Walmart alike. */
const TABS: { value: TargetingTab; label: string }[] = [
  { value: "keyword-action", label: "Keyword Action" },
  { value: "product-action", label: "Product Action" },
  { value: "keyword-negation", label: "Keyword Negation" },
  { value: "product-negation", label: "Product Negation" },
  { value: "history", label: "History" },
  { value: "archive", label: "Archive" },
];

const FILTER_FIELDS = ["Search Term", "Term Type", "Match Type", "ROAS", "ACOS", "Ad Spend", "Ad Sales", "Impressions", "Clicks"];

const SORTABLE_FIELDS = [
  { id: "searchTerm", label: "Search Term" },
  { id: "impressions", label: "Impressions" },
  { id: "clicks", label: "Clicks" },
  { id: "adSpend", label: "Ad Spend" },
  { id: "adSales", label: "Ad Sales" },
  { id: "roas", label: "ROAS" },
];

/** Data columns that can be pinned (the checkbox and Search Term columns are already fixed). */
const PINNABLE = ["normalizedTerm", "sourceCampaignName", "sourceAdGroupName", "targetCampaign", "targetAdGroup", "matchTypes", "impressions", "clicks", "ctr", "cpc", "adSpend", "adSales", "adUnits", "cvr", "roas", "acos"];
/** A row control outside edit mode: shown as it is, not greyed out, and not clickable. */
const LOCKED = "disabled:cursor-default disabled:opacity-100 data-[disabled]:cursor-default [&[disabled]>svg]:hidden";

const breadcrumbItems = [
  { label: "Advertising", href: "/advertising/targeting" },
  { label: "Targeting Actions" },
];

const NumCell = ({ formatted, id, metric, show, className }: { formatted: string; id: string; metric: string; show: boolean; className?: string }) => (
  <div className="flex flex-col items-end">
    <span className={cn("text-foreground", className)}>{formatted}</span>
    {show && <DeltaBadge value={getDelta(id, metric)} />}
  </div>
);

export default function TargetingActions() {
  const navigate = useNavigate();
  const [actionType, setActionType] = useState("auto-manual");
  const [priority, setPriority] = useState("high");
  const { isWalmart } = useMarketplace();

  const [activeTab, setActiveTab] = useState<TargetingTab>("keyword-action");
  // The page bar's multi-select search, kept per tab (empty = everything shows).
  const [pickedByTab, setPickedByTab] = useState<Record<string, string[]>>({});
  const picked = pickedByTab[activeTab] ?? [];
  const setPicked = (ids: string[]) => setPickedByTab((prev) => ({ ...prev, [activeTab]: ids }));
  const [addKeywordsOpen, setAddKeywordsOpen] = useState(false);
  const productTab = activeTab === "product-action";
  // The main button per tab: product actions add products, negation tabs negate, History and Archive have none.
  const negateNoun = activeTab === "keyword-negation" ? "keyword" : activeTab === "product-negation" ? "product" : null;
  const logTab = activeTab === "history" || activeTab === "archive";
  const showPrimary = !logTab;
  // Old design's columns per tab: the action tabs carry a bid on each match type, and Archive; Product Negation has no Match Type to Add.
  const actionTab = activeTab === "keyword-action" || activeTab === "product-action";
  const showMatchTypes = activeTab !== "product-negation";
  const [activeFilters, setActiveFilters] = useState<{ id: string; field: string; operator: string; value: string }[]>([]);
  const [showDeltas, setShowDeltas] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  // History and Archive logs (old design: keyword-history-table / keyword-archive-table)
  const [historyEntries, setHistoryEntries] = useState<TargetingHistoryEntry[]>(mockTargetingHistory);
  const [archiveEntries, setArchiveEntries] = useState<TargetingArchiveEntry[]>(mockTargetingArchive);
  const [dateRange] = useState("Last 7 days");
  const [sortField, setSortField] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [matchTypeState, setMatchTypeState] = useState<Record<string, any>>(() =>
    Object.fromEntries(mockTargetingActions.map((a) => [a.id, a.matchTypes]))
  );
  const [archivedIds, setArchivedIds] = useState<Set<string>>(
    () => new Set(mockTargetingActions.filter((a) => a.archived).map((a) => a.id))
  );
  const [selectedRowIds, setSelectedRowIds] = useState<Set<string>>(new Set());
  // Nothing on a row can be changed (term type, target, match types, bids) or archived until the table is in edit
  // mode; edit mode also brings the bulk actions.
  const [viewMode, setViewMode] = useState<"view" | "edit">("view");
  const editing = viewMode === "edit";
  // Each row's term type and target, editable inline (edit mode) or in bulk.
  const [rowEdits, setRowEdits] = useState<Record<string, { termType: string; targetCampaignId: string; targetAdGroupId: string }>>(() =>
    Object.fromEntries(mockTargetingActions.map((a, i) => {
      // Each row comes with a suggested target (a campaign and one of its ad groups); edit mode can change it.
      const campaign = a.targetCampaignId || mockTargetCampaigns[i % mockTargetCampaigns.length].id;
      const adGroup = a.targetAdGroupId || mockTargetAdGroups.find((g) => g.campaignId === campaign)?.id || "";
      return [a.id, { termType: a.termType, targetCampaignId: campaign, targetAdGroupId: adGroup }];
    })),
  );
  const setRowEdit = (id: string, patch: Partial<{ termType: string; targetCampaignId: string; targetAdGroupId: string }>) =>
    setRowEdits((r) => ({ ...r, [id]: { ...r[id], ...patch } }));

  // a new marketplace starts back on the first tab with nothing selected
  useMemo(() => {
    setActiveTab("keyword-action");
    setSelectedRowIds(new Set());
  }, [isWalmart]);

  // The action tabs list every search term that isn't archived; History and Archive have their own rows.
  const matchingActions = logTab ? [] : mockTargetingActions.filter((action) => isPicked(picked, action.id) && !archivedIds.has(action.id));
  const historyRows = historyEntries.filter((h) => isPicked(picked, h.id));
  const archiveRows = archiveEntries.filter((a) => isPicked(picked, a.id));
  const logLabel = (r: { product?: { title: string }; matchType: TargetingLogMatchType }, text: string) => r.product?.title ?? text;
  /** Page-bar search items: search terms on the action tabs, logged keywords/products on History and Archive. */
  const searchItems =
    activeTab === "history"
      ? historyEntries.map((h) => ({ id: h.id, name: logLabel(h, h.keywordText), meta: [{ label: "Match", value: TARGETING_MATCH_LABEL[h.matchType] }, { label: "Campaign", value: h.campaignName }], keywords: `${h.adGroupName} ${h.userName} ${h.product?.itemId ?? ""}` }))
      : activeTab === "archive"
        ? archiveEntries.map((a) => ({ id: a.id, name: logLabel(a, a.searchTerm), meta: [{ label: "Match", value: TARGETING_MATCH_LABEL[a.matchType] }, { label: "Campaign", value: a.campaignName }], keywords: `${a.adGroupName} ${a.userName} ${a.product?.itemId ?? ""}` }))
        : mockTargetingActions.filter((a) => !archivedIds.has(a.id)).map((a) => ({
            id: a.id,
            name: a.searchTerm,
            meta: [{ label: "Normalized", value: a.normalizedTerm }, { label: "Campaign", value: a.sourceCampaignName }],
            keywords: a.sourceAdGroupName,
          }));
  // Header and toolbar share one sort. Computed columns sort by what the cell shows.
  const filteredActions = sortRows(matchingActions, sortField, sortDirection, (a, f) => {
    if (f === "acos") return a.adSales > 0 ? (a.adSpend / a.adSales) * 100 : 0;
    if (f === "targetCampaign") return mockTargetCampaigns.find((c) => c.id === a.targetCampaignId)?.name ?? null;
    if (f === "targetAdGroup") return mockTargetAdGroups.find((g) => g.id === a.targetAdGroupId)?.name ?? null;
    return (a as unknown as Record<string, unknown>)[f];
  });
  const { pinnedColumns, handlePinToggle, ps } = usePinning(PINNABLE);
  const sp = { sortField, sortDirection, onSort: getSortHandler(sortField, setSortField, sortDirection, setSortDirection), pinnedColumns, onPinToggle: handlePinToggle };
  /** Pinned column: sticky style + opaque background (header or body). */
  const pin = (field: string, className?: string, isHeader = false) => ({
    style: ps(field),
    className: cn(className, pinnedColumns.has(field) && (isHeader ? "bg-card" : "bg-card group-hover:bg-hover group-data-[state=selected]:bg-selected transition-colors")) || undefined,
  });

  const { formatCurrency } = useCurrency();
  const formatNumber = (value: number) => new Intl.NumberFormat("en-US").format(value);
  const formatPercent = (value: number) => `${value.toFixed(2)}%`;

  const handleFetchKeywords = () => mockRequest();
  const handleDownload = () => { exportVisibleTable(null, "targeting-actions.csv", "targets"); };
  const MATCH_KEYS = ["broad", "exact", "phrase"] as const;
  const tickedMatchTypes = (id: string) => MATCH_KEYS.filter((m) => matchTypeState[id]?.[m]?.selected);
  const campaignName = (id?: string) => mockTargetCampaigns.find((c) => c.id === id)?.name;
  const adGroupName = (id?: string) => mockTargetAdGroups.find((g) => g.id === id)?.name;
  /** Log what was just done to the History tab (newest first), as the old History table records it. */
  const logHistory = (entries: Omit<TargetingHistoryEntry, "id" | "userName" | "createdAt" | "status">[]) => {
    const now = new Date().toISOString();
    setHistoryEntries((prev) => [
      ...entries.map((e, i) => ({ ...e, id: `th-${Date.now()}-${i}`, userName: TARGETING_CURRENT_USER, createdAt: now, status: "Success" as const })),
      ...prev,
    ]);
  };
  const handleNegate = () => {
    const n = selectedRowIds.size;
    const rows = mockTargetingActions.filter((a) => selectedRowIds.has(a.id));
    logHistory(
      rows.flatMap((a) =>
        negateNoun === "product"
          ? [{ keywordText: a.searchTerm, matchType: "NEGATIVE_EXACT" as const, campaignName: a.sourceCampaignName, adGroupName: a.sourceAdGroupName, bid: null }]
          : (tickedMatchTypes(a.id).some((m) => m === "phrase") ? (["NEGATIVE_EXACT", "NEGATIVE_PHRASE"] as const) : (["NEGATIVE_EXACT"] as const)).map((m) => ({
              keywordText: a.searchTerm, matchType: m, campaignName: a.sourceCampaignName, adGroupName: a.sourceAdGroupName, bid: null,
            })),
      ),
    );
    toast.success(`Negated ${n} ${negateNoun}${n === 1 ? "" : "s"}`, { description: "They are added as negatives to the source ad groups, and logged in History." });
    setSelectedRowIds(new Set());
  };
  const handleAddKeywords = (keywords: { keyword: string; broad: boolean; exact: boolean; phrase: boolean; bid: string }[], campaignId: string, adGroupId: string) => {
    logHistory(
      keywords.flatMap((k) =>
        MATCH_KEYS.filter((m) => k[m]).map((m) => ({
          keywordText: k.keyword,
          matchType: m.toUpperCase() as TargetingLogMatchType,
          campaignName: campaignName(campaignId) ?? "",
          adGroupName: adGroupName(adGroupId) ?? "",
          bid: parseFloat(k.bid) || null,
        })),
      ),
    );
    toast.success(`Added ${keywords.length} keyword(s) to target campaign`, { description: "Logged in History." });
    setSelectedRowIds(new Set());
  };

  const toggleRow = (id: string) => {
    setSelectedRowIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };
  const toggleAll = () => {
    const ids = filteredActions.map((a) => a.id);
    const allSelected = ids.length > 0 && ids.every((id) => selectedRowIds.has(id));
    if (allSelected) setSelectedRowIds(new Set());
    else setSelectedRowIds(new Set(ids));
  };

  /** One Archive row per ticked match type (the old design archives search term × match type × ad group). */
  const archiveEntriesFor = (ids: string[]): TargetingArchiveEntry[] => {
    const now = new Date().toISOString();
    return ids.flatMap((id) => {
      const a = mockTargetingActions.find((x) => x.id === id);
      if (!a) return [];
      return tickedMatchTypes(id).map((m) => ({
        id: `tar-${id}-${m}`,
        actionId: id,
        searchTerm: a.searchTerm,
        matchType: m.toUpperCase() as TargetingLogMatchType,
        campaignName: campaignName(a.targetCampaignId) ?? a.sourceCampaignName,
        adGroupName: adGroupName(a.targetAdGroupId) ?? a.sourceAdGroupName,
        dateRange,
        userName: TARGETING_CURRENT_USER,
        createdAt: now,
      }));
    });
  };
  const archive = (ids: string[], label: string, restoredLabel: string, detail?: string) => {
    const entries = archiveEntriesFor(ids);
    const entryIds = new Set(entries.map((e) => e.id));
    removeWithUndo({
      label,
      detail,
      remove: () => {
        setArchivedIds((prev) => { const next = new Set(prev); ids.forEach((id) => next.add(id)); return next; });
        setArchiveEntries((prev) => [...entries, ...prev.filter((e) => !entryIds.has(e.id))]);
        setSelectedRowIds((prev) => { const next = new Set(prev); ids.forEach((id) => next.delete(id)); return next; });
      },
      restore: () => {
        setArchivedIds((prev) => { const next = new Set(prev); ids.forEach((id) => next.delete(id)); return next; });
        setArchiveEntries((prev) => prev.filter((e) => !entryIds.has(e.id)));
      },
      restoredLabel,
    });
  };
  const archiveSelected = () => {
    const ids = Array.from(selectedRowIds).filter((id) => tickedMatchTypes(id).length > 0);
    const skipped = selectedRowIds.size - ids.length;
    if (ids.length === 0) {
      toast.error("Select Match Type to Archive", { description: "None of the selected rows has a match type ticked." });
      return;
    }
    if (skipped > 0) toast.warning(`${skipped} row${skipped === 1 ? "" : "s"} skipped`, { description: "Rows without a ticked match type stay in Actions." });
    archive(ids, `${ids.length} search term${ids.length === 1 ? "" : "s"} archived`, `${ids.length} search term${ids.length === 1 ? "" : "s"} restored`);
  };
  // Bulk actions (edit mode): each applies to the ticked rows, with a toast and Undo.
  const ticked = () => Array.from(selectedRowIds);
  const withUndo = <T,>(get: () => T, set: (v: T) => void, label: string) => {
    const before = get();
    return (description: string) =>
      toast.success(label, { description, action: { label: "Undo", onClick: () => set(before) } });
  };
  const rowsWord = (n: number) => `${n} search term${n === 1 ? "" : "s"}`;
  const bulkMatchTypes = (change: MatchChange) => {
    const ids = ticked();
    const say = withUndo(() => matchTypeState, setMatchTypeState, "Match types updated");
    setMatchTypeState((s) => {
      const next = { ...s };
      for (const id of ids) {
        const row = { ...next[id] };
        for (const [k, on] of Object.entries(change)) row[k] = { ...row[k], selected: on };
        next[id] = row;
      }
      return next;
    });
    say(`${Object.entries(change).map(([k, on]) => `${k[0].toUpperCase()}${k.slice(1)} ${on ? "on" : "off"}`).join(", ")} · ${rowsWord(ids.length)}`);
  };
  const bulkBids = (mode: BidMode, value: number) => {
    const ids = ticked();
    const say = withUndo(() => matchTypeState, setMatchTypeState, "Bids updated");
    const nextBid = (b: number) => Math.max(0.02, Math.round((mode === "set_to" ? value : b * (1 + (mode === "increase_pct" ? value : -value) / 100)) * 100) / 100);
    setMatchTypeState((s) => {
      const next = { ...s };
      for (const id of ids) {
        const row = { ...next[id] };
        for (const k of MATCH_KEYS) if (row[k]?.selected) row[k] = { ...row[k], bid: nextBid(row[k].bid) };
        next[id] = row;
      }
      return next;
    });
    say(`${mode === "set_to" ? `Set to ${value.toFixed(2)}` : `${mode === "increase_pct" ? "Raised" : "Lowered"} by ${value}%`} · match types that are on, ${rowsWord(ids.length)}`);
  };
  const bulkTermType = (type: TermType) => {
    const ids = ticked();
    const say = withUndo(() => rowEdits, setRowEdits, "Term type updated");
    setRowEdits((r) => { const next = { ...r }; ids.forEach((id) => { next[id] = { ...next[id], termType: type }; }); return next; });
    say(`${type[0].toUpperCase()}${type.slice(1)} · ${rowsWord(ids.length)}`);
  };
  const bulkTarget = (campaignId: string | null, adGroupId: string | null) => {
    const ids = ticked();
    const say = withUndo(() => rowEdits, setRowEdits, "Target updated");
    setRowEdits((r) => {
      const next = { ...r };
      ids.forEach((id) => { next[id] = { ...next[id], ...(campaignId ? { targetCampaignId: campaignId } : {}), ...(adGroupId ? { targetAdGroupId: adGroupId } : {}) }; });
      return next;
    });
    say(rowsWord(ids.length));
  };

  /** Unarchive the ticked Archive rows (edit mode); a search term goes back to Actions once none of its match types are archived. */
  const [archiveTicked, setArchiveTicked] = useState<Set<string>>(new Set());
  const [unarchiving, setUnarchiving] = useState(false);
  const unarchiveTicked = async () => {
    const ids = new Set(archiveTicked);
    if (ids.size === 0 || unarchiving) return;
    setUnarchiving(true);
    try {
      await mockRequest();
    } catch {
      toast.error("Couldn't unarchive", { description: "The request didn't go through. Try again." });
      return;
    } finally {
      setUnarchiving(false);
    }
    const left = archiveEntries.filter((e) => !ids.has(e.id));
    const backIds = new Set(archiveEntries.filter((e) => ids.has(e.id) && e.actionId && !left.some((l) => l.actionId === e.actionId)).map((e) => e.actionId!));
    setArchiveEntries(left);
    setArchivedIds((prev) => { const s = new Set(prev); backIds.forEach((id) => s.delete(id)); return s; });
    setArchiveTicked(new Set());
    toast.success(`${ids.size} row${ids.size === 1 ? "" : "s"} removed from archive`, { description: backIds.size ? `${backIds.size} search term${backIds.size === 1 ? " is" : "s are"} back in Actions.` : undefined });
  };
  const handleArchiveDownload = (scope: "filtered" | "all") => {
    const rows = scope === "all" ? archiveEntries : archiveRows;
    exportCsv(
      "archive-search-terms.csv",
      ["Keyword/Product", "Match Type", "Campaign Name", "AdGroup Name", "Date Range", "User", "Created At"],
      rows.map((r) => [r.product ? `${r.product.itemId} ${r.product.title}` : r.searchTerm, TARGETING_MATCH_LABEL[r.matchType], r.campaignName, r.adGroupName, r.dateRange, r.userName, formatLogTime(r.createdAt)]),
      "archived search terms",
    );
  };

  const hasSelection = selectedRowIds.size > 0;
  const allSelected = filteredActions.length > 0 && filteredActions.every((a) => selectedRowIds.has(a.id));
  const someSelected = filteredActions.some((a) => selectedRowIds.has(a.id));

  return (
    <AppLayout>
      <div className="flex h-full min-h-0 flex-col space-y-6">
        <PageHeader
          title="Targeting Actions"
          subtitle="Turn the search terms that sell into keywords that keep selling"
        />
        <AppTaskbar
          showDateRange={!logTab}
          filters={logTab ? undefined : [
            { key: "action", label: "Action", value: actionType, onChange: setActionType, options: [
              { value: "auto-manual", label: "Auto to Manual" },
              { value: "manual-manual", label: "Manual to Manual" },
              { value: "new-keywords", label: "New Keywords" },
            ] },
            { key: "priority", label: "Priority", value: priority, onChange: setPriority, options: [
              { value: "high", label: "High" },
              { value: "medium", label: "Medium" },
              { value: "low", label: "Low" },
            ] },
          ]}
          showRunButton={!logTab}
          onRun={handleFetchKeywords}
          searchSlot={
            <MultiSearchPicker
              key={activeTab}
              items={searchItems}
              selected={picked}
              onChange={setPicked}
              noun={logTab ? "keywords" : "search terms"}
              placeholder={activeTab === "history" ? "Search keywords in history…" : activeTab === "archive" ? "Search keywords in archive…" : "Search terms…"}
            />
          }
        />

        <UnderlineTabs sticky tabs={TABS} value={activeTab} onChange={(v) => setActiveTab(v as TargetingTab)} />

        {activeTab === "archive" && (
          <DataTableToolbar
            searchValue=""
            onSearchChange={() => {}}
            hideSearch
            onDownload={handleArchiveDownload}
            showViewToggle
            viewMode={viewMode}
            onViewModeChange={(m) => { setViewMode(m); if (m === "view") setArchiveTicked(new Set()); }}
            selection={{
              count: archiveTicked.size,
              total: archiveRows.length,
              onClear: () => setArchiveTicked(new Set()),
              onSelectAll: () => setArchiveTicked(new Set(archiveRows.map((r) => r.id))),
              actions: (
                <BarIconButton data-write-action icon={ArchiveRestore} name="Unarchive" label="Unarchive the ticked rows" hint={archiveTicked.size ? `Back to the recommended list` : "Tick rows first"} aria-disabled={archiveTicked.size === 0 || undefined} disabled={unarchiving} onClick={() => void unarchiveTicked()} />
              ),
            }}
          />
        )}

        {activeTab === "history" ? (
          <TargetingHistoryTable rows={historyRows} searching={picked.length > 0} onClearSearch={() => setPicked([])} />
        ) : activeTab === "archive" ? (
          <TargetingArchiveTable rows={archiveRows} editing={viewMode === "edit"} ticked={archiveTicked} onTick={(ids, on) => setArchiveTicked((p) => { const n = new Set(p); ids.forEach((id) => (on ? n.add(id) : n.delete(id))); return n; })} searching={picked.length > 0} onClearSearch={() => setPicked([])} onBack={() => setActiveTab("keyword-action")} />
        ) : (
        <>
        <DataTableToolbar
          searchValue=""
          onSearchChange={() => {}}
          hideSearch
          activeFilters={activeFilters}
          onFiltersChange={setActiveFilters}
          filterFields={FILTER_FIELDS}
          onDownload={handleDownload}
          showDeltas={showDeltas}
          onShowDeltasChange={setShowDeltas}
          sortableFields={SORTABLE_FIELDS}
          sortField={sortField}
          sortDirection={sortDirection}
          onSortChange={(f, d) => { setSortField(f); setSortDirection(d); }}
          showViewToggle
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          selection={{
            count: selectedRowIds.size,
            onClear: () => setSelectedRowIds(new Set()),
            actions: (
              <TargetingBulkActions
                count={selectedRowIds.size}
                showMatchTypes={showMatchTypes}
                showBids={actionTab}
                canArchive={actionTab}
                campaigns={mockTargetCampaigns}
                adGroups={mockTargetAdGroups}
                onMatchTypes={bulkMatchTypes}
                onBids={bulkBids}
                onTermType={bulkTermType}
                onTarget={bulkTarget}
                onArchive={archiveSelected}
              />
            ),
          }}
          primaryAction={showPrimary ? {
            label: `${negateNoun ? `Negate ${negateNoun}` : productTab ? "Add products" : "Add keyword"}${hasSelection ? ` (${selectedRowIds.size})` : ""}`,
            write: true,
            disabled: !hasSelection,
            hint: hasSelection ? undefined : negateNoun ? `Select a search term to negate it as a ${negateNoun}` : productTab ? "Select a search term to add products for it" : "Select a search term to add it as a keyword",
            onClick: () => (negateNoun ? handleNegate() : productTab ? navigate("/advertising/targeting/add-products") : setAddKeywordsOpen(true)),
          } : undefined}
        />

        <div data-table-frame data-table-fill className="flex min-h-[360px] flex-1 flex-col rounded-lg border border-border bg-card">
            <Table>
              <TableHeader>
                <TableRow className="bg-card hover:bg-card">
                  <TableHead className="w-10 sticky left-0 z-10 bg-card">
                    <Checkbox
                      checked={allSelected ? true : someSelected ? "indeterminate" : false}
                      onCheckedChange={toggleAll}
                      aria-label="Select all rows"
                    />
                  </TableHead>
                  <SortableTableHead field="searchTerm" {...sp} isFixed className="min-w-[200px] sticky left-10 z-10 bg-card">Search Term</SortableTableHead>
                  <SortableTableHead field="normalizedTerm" {...sp} {...pin("normalizedTerm", "min-w-[160px]", true)}>Normalized Term</SortableTableHead>
                  <SortableTableHead field="sourceCampaignName" {...sp} {...pin("sourceCampaignName", "min-w-[140px]", true)}>Source Campaign</SortableTableHead>
                  <SortableTableHead field="sourceAdGroupName" {...sp} {...pin("sourceAdGroupName", "min-w-[130px]", true)}>Source AdGroup</SortableTableHead>
                  <SortableTableHead field="targetCampaign" {...sp} {...pin("targetCampaign", "min-w-[150px]", true)}>Target Campaign</SortableTableHead>
                  <SortableTableHead field="targetAdGroup" {...sp} {...pin("targetAdGroup", "min-w-[150px]", true)}>Target Ad Group</SortableTableHead>
                  {/* Old design: on the action tabs each match type is an on/off chip joined to its bid box, in one column. */}
                  {showMatchTypes && <SortableTableHead field="matchTypes" {...sp} onSort={undefined} {...pin("matchTypes", actionTab ? "min-w-[380px]" : "min-w-[230px]", true)}>Match Type to Add</SortableTableHead>}
                  <SortableTableHead field="impressions" {...sp} align="right" {...pin("impressions", "text-right", true)}>Impressions</SortableTableHead>
                  <SortableTableHead field="clicks" {...sp} align="right" {...pin("clicks", "text-right", true)}>Clicks</SortableTableHead>
                  <SortableTableHead field="ctr" {...sp} align="right" {...pin("ctr", "text-right", true)}>CTR</SortableTableHead>
                  <SortableTableHead field="cpc" {...sp} align="right" {...pin("cpc", "text-right", true)}>CPC</SortableTableHead>
                  <SortableTableHead field="adSpend" {...sp} align="right" {...pin("adSpend", "text-right", true)}>Ad Spend</SortableTableHead>
                  <SortableTableHead field="adSales" {...sp} align="right" {...pin("adSales", "text-right", true)}>Ad Sales</SortableTableHead>
                  <SortableTableHead field="adUnits" {...sp} align="right" {...pin("adUnits", "text-right", true)}>Ad Units</SortableTableHead>
                  <SortableTableHead field="cvr" {...sp} align="right" {...pin("cvr", "text-right", true)}>CVR</SortableTableHead>
                  <SortableTableHead field="roas" {...sp} align="right" {...pin("roas", "text-right", true)}>ROAS</SortableTableHead>
                  <SortableTableHead field="acos" {...sp} align="right" {...pin("acos", "text-right", true)}>ACOS</SortableTableHead>
                </TableRow>
              </TableHeader>
              <TableBody empty={null}>
                <AnimatePresence initial={false}>
                {filteredActions.slice((page - 1) * pageSize, page * pageSize).map((action) => {
                  const acos = action.adSales > 0 ? (action.adSpend / action.adSales) * 100 : 0;
                  const isSelected = selectedRowIds.has(action.id);
                  return (
                    <MotionTableRow key={action.id} {...rowMotion} data-state={isSelected ? "selected" : undefined} onClick={rowToggle(() => toggleRow(action.id))} className={cn("group cursor-pointer data-[state=selected]:bg-selected")}>
                      <TableCell className="sticky left-0 z-10 bg-card group-hover:bg-hover group-data-[state=selected]:bg-selected transition-colors">
                        <Checkbox checked={isSelected} onCheckedChange={() => toggleRow(action.id)} aria-label={`Select ${action.searchTerm}`} />
                      </TableCell>
                      <TableCell className="sticky left-10 z-10 bg-card group-hover:bg-hover group-data-[state=selected]:bg-selected transition-colors">
                        {productTab ? (() => {
                          // Product Action: the search term with the product it led to (picture, id, title, price · rating · reviews), its type menu under it.
                          const product = targetingActionProduct(mockTargetingActions.indexOf(action), isWalmart);
                          return (
                            <div className="w-[360px] space-y-2">
                              <div className="flex min-w-0 items-start gap-2.5">
                                <ProductThumb src={product.image} info={{ name: product.title, itemId: product.itemId, price: product.price, rating: product.ratings, reviewCount: product.reviews }} />
                                <div className="min-w-0 flex-1 space-y-0.5">
                                  <p className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 text-sm leading-snug">
                                    <span className="font-medium text-foreground">{action.searchTerm}</span>
                                    <span className="text-2xs text-muted-foreground">{isWalmart ? "Item ID" : "ASIN"} <span className="tabular-nums">{product.itemId}</span></span>
                                  </p>
                                  <p className="truncate text-xs font-medium text-primary-text" title={product.title}>{product.title}</p>
                                  <p className="flex flex-wrap items-center gap-x-1.5 text-2xs text-muted-foreground tabular-nums">
                                    <span>{formatCurrency(product.price)}</span>
                                    <span aria-hidden>|</span>
                                    <span className="inline-flex items-center gap-0.5">Ratings: {product.ratings.toFixed(1)} <Star className="h-3 w-3 fill-current text-warning" /></span>
                                    <span aria-hidden>|</span>
                                    <span>Reviews: {product.reviews.toLocaleString()}</span>
                                  </p>
                                </div>
                              </div>
                              <Select value={rowEdits[action.id]?.termType} onValueChange={(v) => setRowEdit(action.id, { termType: v })} disabled={!editing}>
                                <SelectTrigger className={cn("h-8 w-[160px] text-xs", LOCKED)} onClick={(e) => e.stopPropagation()}><SelectValue /></SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="generic">Generic</SelectItem>
                                  <SelectItem value="branded">Branded</SelectItem>
                                  <SelectItem value="competitor">Competitor</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          );
                        })() : (
                        /* term on the left (a long one wraps to a second line); its type menu always at the same spot, right */
                        <div className="flex w-[320px] items-center justify-between gap-3">
                          <span className="min-w-0 flex-1 whitespace-normal break-words text-sm font-medium leading-snug text-foreground">{action.searchTerm}</span>
                          <Select value={rowEdits[action.id]?.termType} onValueChange={(v) => setRowEdit(action.id, { termType: v })} disabled={!editing}>
                            <SelectTrigger className={cn("h-6 w-[104px] shrink-0 border-dashed text-2xs", LOCKED)} onClick={(e) => e.stopPropagation()}><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="generic">Generic</SelectItem>
                              <SelectItem value="branded">Branded</SelectItem>
                              <SelectItem value="competitor">Competitor</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        )}
                      </TableCell>
                      <TableCell {...pin("normalizedTerm", "text-muted-foreground text-sm")}>{action.normalizedTerm}</TableCell>
                      <TableCell {...pin("sourceCampaignName", "text-muted-foreground text-sm")}>{action.sourceCampaignName}</TableCell>
                      <TableCell {...pin("sourceAdGroupName", "text-muted-foreground text-sm")}>{action.sourceAdGroupName}</TableCell>
                      <TableCell {...pin("targetCampaign")}>
                        <Select value={rowEdits[action.id]?.targetCampaignId || undefined} onValueChange={(v) => setRowEdit(action.id, { targetCampaignId: v })} disabled={!editing}>
                          <SelectTrigger className={cn("h-8 text-xs", LOCKED)} onClick={(e) => e.stopPropagation()}><SelectValue placeholder="Select..." /></SelectTrigger>
                          <SelectContent>{mockTargetCampaigns.map((c) => (<SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>))}</SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell {...pin("targetAdGroup")}>
                        <Select value={rowEdits[action.id]?.targetAdGroupId || undefined} onValueChange={(v) => setRowEdit(action.id, { targetAdGroupId: v })} disabled={!editing}>
                          <SelectTrigger className={cn("h-8 text-xs", LOCKED)} onClick={(e) => e.stopPropagation()}><SelectValue placeholder="Select..." /></SelectTrigger>
                          <SelectContent>{mockTargetAdGroups.map((ag) => (<SelectItem key={ag.id} value={ag.id}>{ag.name}</SelectItem>))}</SelectContent>
                        </Select>
                      </TableCell>
                      {showMatchTypes && (
                      <TableCell {...pin("matchTypes", "px-2")}>
                        <MatchTypePicker
                          part={actionTab ? "all" : "types"}
                          kind={productTab ? "product" : "keyword"}
                          readOnly={!editing}
                          value={matchTypeState[action.id]}
                          onChange={(next) => setMatchTypeState((s) => ({ ...s, [action.id]: next }))}
                        />
                      </TableCell>
                      )}
                      <TableCell {...pin("impressions", "text-right tabular-nums")}><NumCell formatted={formatNumber(action.impressions)} id={action.id} metric="impressions" show={showDeltas} /></TableCell>
                      <TableCell {...pin("clicks", "text-right tabular-nums")}><NumCell formatted={formatNumber(action.clicks)} id={action.id} metric="clicks" show={showDeltas} /></TableCell>
                      <TableCell {...pin("ctr", "text-right tabular-nums")}><NumCell formatted={formatPercent(action.ctr)} id={action.id} metric="ctr" show={showDeltas} /></TableCell>
                      <TableCell {...pin("cpc", "text-right tabular-nums")}><NumCell formatted={formatCurrency(action.cpc)} id={action.id} metric="cpc" show={showDeltas} /></TableCell>
                      <TableCell {...pin("adSpend", "text-right tabular-nums")}><NumCell formatted={formatCurrency(action.adSpend)} id={action.id} metric="adSpend" show={showDeltas} /></TableCell>
                      <TableCell {...pin("adSales", "text-right tabular-nums")}><NumCell formatted={formatCurrency(action.adSales)} id={action.id} metric="adSales" show={showDeltas} /></TableCell>
                      <TableCell {...pin("adUnits", "text-right tabular-nums")}><NumCell formatted={formatNumber(action.adUnits)} id={action.id} metric="adUnits" show={showDeltas} /></TableCell>
                      <TableCell {...pin("cvr", "text-right tabular-nums")}><NumCell formatted={formatPercent(action.cvr)} id={action.id} metric="cvr" show={showDeltas} /></TableCell>
                      <TableCell {...pin("roas", "text-right tabular-nums")}><NumCell formatted={action.roas.toFixed(2)} id={action.id} metric="roas" show={showDeltas} className="font-medium" /></TableCell>
                      <TableCell {...pin("acos", "text-right tabular-nums")}><NumCell formatted={formatPercent(acos)} id={action.id} metric="acos" show={showDeltas} /></TableCell>
                    </MotionTableRow>
                  );
                })}
                </AnimatePresence>
                {filteredActions.length === 0 && (
                  picked.length > 0 ? (
                    <TableEmpty colSpan={20} kind="filtered" title="None of the kept search terms are on this tab" tip="Clear the search in the page bar to see them all." action={{ label: "Clear search", onClick: () => setPicked([]) }} />
                  ) : (
                    <TableEmpty colSpan={20} title="No search terms to act on" tip="Run a fresh fetch for the date range above, or widen it." action={{ label: "Fetch search terms", onClick: () => void handleFetchKeywords() }} />
                  )
                )}
              </TableBody>
            </Table>
            <TablePagination page={page} pageSize={pageSize} totalItems={filteredActions.length} onPageChange={setPage} onPageSizeChange={setPageSize} />
        </div>
        </>
        )}
      </div>

      <AddKeywordTargetModal isOpen={addKeywordsOpen} onClose={() => setAddKeywordsOpen(false)} onAdd={handleAddKeywords} />
    </AppLayout>
  );
}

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
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SortableTableHead, getSortHandler, usePinning } from "@/components/tables/SortableTableHead";
import { sortRows } from "@/components/tables/sortRows";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Archive, DollarSign } from "lucide-react";
import { BarIconButton } from "@/components/bars";
import {
  mockTargetingActions,
  mockTargetCampaigns,
  mockTargetAdGroups,
  mockTargetingHistory,
  mockTargetingArchive,
  TARGETING_CURRENT_USER,
  TARGETING_MATCH_LABEL,
  type TargetingArchiveEntry,
  type TargetingHistoryEntry,
  type TargetingLogMatchType,
} from "@/data/mockTargetingActions";
import { TargetingArchiveTable, TargetingHistoryTable, formatLogTime } from "@/components/advertising/TargetingActionsLog";
import { exportCsv } from "@/lib/exportCsv";
import { MatchTypePicker } from "@/components/advertising/MatchTypePicker";
import { cn } from "@/lib/utils";
import { DeltaBadge } from "@/components/ui/delta-badge";
import { getDelta } from "@/lib/utils/deltaGenerator";
import { toast } from "@/lib/toast";
import { useCurrency } from "@/contexts/CurrencyContext";
import { useMarketplace } from "@/contexts/MarketplaceContext";
import { HoldButton } from "@/components/motion/HoldButton";
import { AnimatePresence } from "framer-motion";
import { MotionTableRow, rowMotion, rowToggle } from "@/components/kit/AnimatedList";
import { TableEmpty } from "@/components/kit/EmptyState";
import { Field } from "@/components/kit/Field";
import { ReasonMark, WithReason } from "@/components/kit/DisabledHint";
import { removeWithUndo } from "@/lib/undo";
import { mockRequest } from "@/lib/mockApi";
import { MultiSearchPicker } from "@/components/bars";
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
const PINNABLE = ["normalizedTerm", "sourceCampaignName", "sourceAdGroupName", "targetCampaign", "targetAdGroup", "matchTypes", "bid", "impressions", "clicks", "ctr", "cpc", "adSpend", "adSales", "adUnits", "cvr", "roas", "acos"];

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
  const [bidAction, setBidAction] = useState("increase_pct");
  const [bidValue, setBidValue] = useState("");
  const [addKeywordsOpen, setAddKeywordsOpen] = useState(false);
  const productTab = activeTab === "product-action";
  // The main button per tab: product actions add products, negation tabs negate, History and Archive have none.
  const negateNoun = activeTab === "keyword-negation" ? "keyword" : activeTab === "product-negation" ? "product" : null;
  const logTab = activeTab === "history" || activeTab === "archive";
  const showPrimary = !logTab;
  // Old design's columns per tab: the action tabs carry Bid and Archive; Product Negation has no Match Type to Add.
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
  const [applyingBid, setApplyingBid] = useState(false);
  const handleDownload = () => { exportVisibleTable(null, "targeting-actions.csv", "targets"); };
  const handleApplyBid = async () => {
    if (!bidValue || applyingBid) return;
    setApplyingBid(true);
    try {
      await mockRequest();
      const how = bidAction === "set_to" ? `set to $${bidValue}` : `${bidAction === "increase_pct" ? "raised" : "lowered"} by ${bidValue}%`;
      toast.success(`Bids ${how}`, { description: `${selectedRowIds.size} target${selectedRowIds.size === 1 ? "" : "s"} updated` });
      setBidValue("");
    } catch {
      toast.error("Bids weren't changed", { description: "The request didn't go through. Try again." });
    } finally {
      setApplyingBid(false);
    }
  };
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

  const termOf = (id: string) => mockTargetingActions.find((a) => a.id === id)?.searchTerm;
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
  const archiveOne = (id: string) => {
    // As in the old design, a row needs a match type to archive.
    if (tickedMatchTypes(id).length === 0) {
      toast.error("Select Match Type to Archive", { description: "Tick at least one match type on this row first." });
      return;
    }
    archive([id], "Moved to Archive", "Back in Actions", termOf(id));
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
  /** Unarchive one Archive row; its search term goes back to Actions once none of its match types are archived. */
  const unarchiveEntry = async (entry: TargetingArchiveEntry) => {
    try {
      await mockRequest();
    } catch {
      toast.error("Couldn't unarchive", { description: "The request didn't go through. Try again." });
      return;
    }
    const { actionId } = entry;
    const lastOfItsTerm = !!actionId && !archiveEntries.some((e) => e.id !== entry.id && e.actionId === actionId);
    setArchiveEntries((prev) => prev.filter((e) => e.id !== entry.id));
    if (lastOfItsTerm) setArchivedIds((ids) => { const s = new Set(ids); s.delete(actionId); return s; });
    toast.success("Search term removed from archive", { description: entry.product?.title ?? entry.searchTerm });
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

        <UnderlineTabs tabs={TABS} value={activeTab} onChange={(v) => setActiveTab(v as TargetingTab)} />

        {activeTab === "archive" && (
          <DataTableToolbar searchValue="" onSearchChange={() => {}} hideSearch onDownload={handleArchiveDownload} />
        )}

        {activeTab === "history" ? (
          <TargetingHistoryTable rows={historyRows} searching={picked.length > 0} onClearSearch={() => setPicked([])} />
        ) : activeTab === "archive" ? (
          <TargetingArchiveTable rows={archiveRows} onUnarchive={unarchiveEntry} searching={picked.length > 0} onClearSearch={() => setPicked([])} onBack={() => setActiveTab("keyword-action")} />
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
          tools={
          <Popover>
            <PopoverTrigger asChild>
              <BarIconButton icon={DollarSign} label="Custom bid" disabled={!hasSelection} hint={hasSelection ? undefined : "Select rows to change their bids"} />
            </PopoverTrigger>
            <PopoverContent className="w-72" align="start">
            <div className="space-y-3">
              <p className="text-sm font-medium">Adjust Bids</p>
              <Select value={bidAction} onValueChange={setBidAction}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="increase_pct">Increase By %</SelectItem>
                  <SelectItem value="decrease_pct">Decrease By %</SelectItem>
                  <SelectItem value="set_to">Set To</SelectItem>
                </SelectContent>
              </Select>
              <Field label={bidAction === "set_to" ? "New bid" : "Change by"} hint={bidAction === "set_to" ? "In dollars, e.g. 0.75" : "Percent, e.g. 10"}>
                <Input type="number" placeholder={bidAction === "set_to" ? "0.75" : "10"} value={bidValue} onChange={(e) => setBidValue(e.target.value)} className="h-8 text-xs" step={bidAction === "set_to" ? 0.01 : 1} />
              </Field>
              <p className="prose-ui text-xs text-muted-foreground">Changes the bid on {selectedRowIds.size} selected target{selectedRowIds.size === 1 ? "" : "s"}. Spend follows the new bids from the next auction.</p>
              <WithReason reason={!bidValue ? (bidAction === "set_to" ? "Enter the new bid to apply" : "Enter a percentage to apply") : null} className="w-full">
                <Button size="sm" className="w-full" onClick={handleApplyBid} disabled={!bidValue} loading={applyingBid}><ReasonMark show={!bidValue} />Apply new bids</Button>
              </WithReason>
            </div>
          </PopoverContent>
          </Popover>
          }
          selection={{
            count: selectedRowIds.size,
            onClear: () => setSelectedRowIds(new Set()),
            actions: (
              <HoldButton onConfirm={archiveSelected} aria-label="Hold to archive the selected rows">
                <Archive /> Archive
              </HoldButton>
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
                  {showMatchTypes && <SortableTableHead field="matchTypes" {...sp} onSort={undefined} {...pin("matchTypes", "min-w-[230px]", true)}>Match Type to Add</SortableTableHead>}
                  {actionTab && <SortableTableHead field="bid" {...sp} onSort={undefined} {...pin("bid", "min-w-[300px]", true)}>Bid</SortableTableHead>}
                  {actionTab && <TableHead className="w-[80px] text-center">Archive</TableHead>}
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
                        {/* term on the left (a long one wraps to a second line); its type menu always at the same spot, right */}
                        <div className="flex w-[320px] items-center justify-between gap-3">
                          <span className="min-w-0 flex-1 whitespace-normal break-words text-sm font-medium leading-snug text-foreground">{action.searchTerm}</span>
                          <Select defaultValue={action.termType}>
                            <SelectTrigger className="h-6 w-[104px] shrink-0 border-dashed text-2xs" onClick={(e) => e.stopPropagation()}><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="generic">Generic</SelectItem>
                              <SelectItem value="branded">Branded</SelectItem>
                              <SelectItem value="competitor">Competitor</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </TableCell>
                      <TableCell {...pin("normalizedTerm", "text-muted-foreground text-sm")}>{action.normalizedTerm}</TableCell>
                      <TableCell {...pin("sourceCampaignName", "text-muted-foreground text-sm")}>{action.sourceCampaignName}</TableCell>
                      <TableCell {...pin("sourceAdGroupName", "text-muted-foreground text-sm")}>{action.sourceAdGroupName}</TableCell>
                      <TableCell {...pin("targetCampaign")}>
                        <Select defaultValue={action.targetCampaignId || ""}>
                          <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select..." /></SelectTrigger>
                          <SelectContent>{mockTargetCampaigns.map((c) => (<SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>))}</SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell {...pin("targetAdGroup")}>
                        <Select defaultValue={action.targetAdGroupId || ""}>
                          <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select..." /></SelectTrigger>
                          <SelectContent>{mockTargetAdGroups.map((ag) => (<SelectItem key={ag.id} value={ag.id}>{ag.name}</SelectItem>))}</SelectContent>
                        </Select>
                      </TableCell>
                      {showMatchTypes && (
                      <TableCell {...pin("matchTypes", "px-2")}>
                        <MatchTypePicker
                          part="types"
                          value={matchTypeState[action.id]}
                          onChange={(next) => setMatchTypeState((s) => ({ ...s, [action.id]: next }))}
                        />
                      </TableCell>
                      )}
                      {actionTab && (
                      <TableCell {...pin("bid", "px-2")}>
                        <MatchTypePicker
                          part="bids"
                          value={matchTypeState[action.id]}
                          onChange={(next) => setMatchTypeState((s) => ({ ...s, [action.id]: next }))}
                        />
                      </TableCell>
                      )}
                      {actionTab && (
                      <TableCell className="text-center" onClick={(e) => e.stopPropagation()}>
                        <span className="inline-flex">
                          <HoldButton variant="icon" hint="Hold to archive" aria-label={`Hold to archive ${action.searchTerm}`} onConfirm={() => archiveOne(action.id)}>
                            <Archive className="h-3.5 w-3.5" />
                          </HoldButton>
                        </span>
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

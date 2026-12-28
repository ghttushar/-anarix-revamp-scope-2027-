import { useMemo, useState, type ComponentProps } from "react";
import { Check } from "lucide-react";
import { usePersistentState } from "@/hooks/usePersistentState";
import { useLeaveGuard } from "@/hooks/useLeaveGuard";
import { mockRequest } from "@/lib/mockApi";
import { exportVisibleTable } from "@/lib/exportCsv";
import { toast } from "@/lib/toast";
import { removeWithUndo } from "@/lib/undo";
import { isPicked } from "@/lib/adPickerItems";
import { applyOrder } from "@/components/tables/columnOrder";
import { matchesFilters, type FilterRule } from "@/lib/tableFilters";
import { AD_TAB_NOUN, COLUMN_DEFS, FILTER_FIELDS, FILTER_GETTERS, SORTABLE_FIELDS, nounFor, type AdTab } from "@/lib/adTableConfig";
import type { DataTableToolbar, TablePrimaryAction } from "@/components/advertising/DataTableToolbar";
import { CampaignBulkActions } from "@/components/advertising/CampaignBulkActionsBar";
import { AdBulkActions, type AdBulkUpdate } from "@/components/advertising/AdBulkActions";
import { CampaignTable } from "@/components/tables/CampaignTable";
import { AdGroupsTable } from "@/components/tables/AdGroupsTable";
import { ProductAdsTable } from "@/components/tables/ProductAdsTable";
import { KeywordTargetingTable } from "@/components/tables/KeywordTargetingTable";
import { ProductTargetingTable } from "@/components/tables/ProductTargetingTable";
import { SearchTermsTable } from "@/components/tables/SearchTermsTable";
import { PageTypeTable } from "@/components/tables/PageTypeTable";
import { PlatformTable } from "@/components/tables/PlatformTable";
import { NegativeTargetingTable } from "@/components/tables/NegativeTargetingTable";
import { PlacementsTable } from "@/components/tables/PlacementsTable";
import { mockPlacements, negativeTargetsFor } from "@/data/mockCampaignExtras";
import { mockCampaigns } from "@/data/mockCampaigns";
import { mockAdGroups } from "@/data/mockAdGroups";
import { mockProductAds } from "@/data/mockProductAds";
import { mockKeywords } from "@/data/mockKeywords";
import { mockProductTargets } from "@/data/mockProductTargeting";
import { mockSearchTerms } from "@/data/mockSearchTerms";
import { mockPageTypes, mockPlatforms } from "@/data/mockPageTypePlatform";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = { id: string } & Record<string, any>;
type ByTab<T> = Partial<Record<AdTab, T>>;
type ToolbarProps = ComponentProps<typeof DataTableToolbar>;

const initialRows = (): Record<AdTab, Row[]> => ({
  campaigns: mockCampaigns as unknown as Row[],
  "ad-groups": mockAdGroups as unknown as Row[],
  "product-ads": mockProductAds as unknown as Row[],
  keywords: mockKeywords as unknown as Row[],
  "product-targeting": mockProductTargets as unknown as Row[],
  "search-terms": mockSearchTerms as unknown as Row[],
  "page-type": mockPageTypes as unknown as Row[],
  platform: mockPlatforms as unknown as Row[],
  "negative-targeting": negativeTargetsFor("") as unknown as Row[],
  placements: mockPlacements as unknown as Row[],
});

const EMPTY = new Set<string>();

interface Options {
  /** This view's saved-state prefix ("cm", or the detail page's path). */
  storageKey: string;
  tab: AdTab;
  /** The page bar's multi-select picks for this tab (empty = every row). */
  pickedIds: string[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  /** The CSV name for Export ("campaign-manager" → campaign-manager-keywords.csv). */
  exportName: string;
  /** The view-mode primary action (Create campaign, Add product ad…). Edit mode swaps in Save changes, like Campaigns. */
  primaryAction?: TablePrimaryAction;
  /** Extra commit / drop on save and discard (Campaign Manager's tag drafts). */
  onSave?: () => void;
  onDiscard?: () => void;
}

/**
 * The Campaign Manager table toolbar, one place for every level and tab (Campaign Manager, a campaign's tabs, an ad
 * group's tabs, a product ad). Per tab it keeps edit mode, selection, unsaved edits, hidden columns, sort and filters,
 * and hands back the same DataTableToolbar props for each: Edit · Delta · Sort · Filter · Columns · Export, the edit
 * mode's bulk actions and "n of N selected", and Save changes (hold) / Save–Discard dialog.
 */
export function useAdTableToolbar({ storageKey, tab, pickedIds, searchQuery, onSearchChange, exportName, primaryAction, onSave, onDiscard }: Options) {
  const [rowsByTab, setRowsByTab] = useState<Record<AdTab, Row[]>>(initialRows);
  const [viewModes, setViewModes] = useState<ByTab<"view" | "edit">>({});
  const [selectionByTab, setSelectionByTab] = useState<ByTab<Set<string>>>({});
  const [editedByTab, setEditedByTab] = useState<ByTab<Set<string>>>({});
  // The rows as they were when edit mode began: Discard puts them back.
  const [snapshots, setSnapshots] = useState<ByTab<Row[]>>({});
  const [hiddenByTab, setHiddenByTab] = usePersistentState<ByTab<Set<string>>>(`${storageKey}:hiddenByTab`, {});
  const [orderByTab, setOrderByTab] = usePersistentState<ByTab<string[]>>(`${storageKey}:columnOrderByTab`, {});
  const [filtersByTab, setFiltersByTab] = usePersistentState<ByTab<FilterRule[]>>(`${storageKey}:filtersByTab`, {});
  const [sortByTab, setSortByTab] = usePersistentState<ByTab<{ field: string | null; dir: "asc" | "desc" }>>(`${storageKey}:sortByTab`, {});
  const [showDeltas, setShowDeltas] = usePersistentState(`${storageKey}:deltas`, false);

  const rows = rowsByTab[tab];
  const viewMode = viewModes[tab] ?? "view";
  const isEdit = viewMode === "edit";
  const selectedIds = selectionByTab[tab] ?? EMPTY;
  const edited = editedByTab[tab] ?? EMPTY;
  const hiddenColumns = hiddenByTab[tab] ?? EMPTY;
  const activeFilters = filtersByTab[tab] ?? [];
  const sort = sortByTab[tab] ?? { field: null, dir: "asc" as const };

  const setViewMode = (mode: "view" | "edit") => {
    if (mode === "edit" && !isEdit) setSnapshots((s) => ({ ...s, [tab]: rowsByTab[tab] }));
    setViewModes((v) => ({ ...v, [tab]: mode }));
  };
  const setSelectedIds = (ids: Set<string>) => setSelectionByTab((s) => ({ ...s, [tab]: ids }));
  const setEdited = (ids: Set<string>) => setEditedByTab((e) => ({ ...e, [tab]: ids }));
  const markEdited = (ids: string[]) => isEdit && setEditedByTab((e) => ({ ...e, [tab]: new Set([...(e[tab] ?? []), ...ids]) }));
  const setHidden = (next: Set<string>) => setHiddenByTab((h) => ({ ...h, [tab]: next }));

  /** Replace a tab's rows (this tab by default; e.g. a new campaign). */
  const setRows = (update: (prev: Row[]) => Row[], forTab: AdTab = tab) => setRowsByTab((r) => ({ ...r, [forTab]: update(r[forTab]) }));
  /** Edit one row inline. */
  const updateRow = (id: string, updates: Record<string, unknown>) => {
    markEdited([id]);
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...updates } : r)));
  };
  /** Edit every selected row (bulk actions). */
  const bulkUpdate = (update: AdBulkUpdate) => {
    markEdited(Array.from(selectedIds));
    setRows((prev) => prev.map((r) => (selectedIds.has(r.id) ? { ...r, ...(typeof update === "function" ? update(r) : update) } : r)));
  };

  // Unsaved edits on any tab keep the leave guard up.
  const editedTotal = Object.entries(editedByTab).reduce((n, [t, s]) => n + (viewModes[t as AdTab] === "edit" ? s?.size ?? 0 : 0), 0);
  const guard = useLeaveGuard(editedTotal > 0, `Your edits to ${editedTotal} row${editedTotal === 1 ? "" : "s"} haven't been saved and will be lost.`);

  const saveEdits = async () => {
    await mockRequest();
    onSave?.();
    const n = edited.size;
    setSelectedIds(new Set());
    setEdited(new Set());
    setSnapshots((s) => ({ ...s, [tab]: undefined }));
    toast.success(n ? `Changes saved · ${nounFor(tab, n)} updated` : "Nothing changed", { description: n ? "They're live on Amazon within a few minutes." : undefined });
  };
  const discardEdits = () => {
    onDiscard?.();
    const before = snapshots[tab];
    const current = rowsByTab[tab];
    const changed = edited;
    setSelectedIds(new Set());
    setEdited(new Set());
    setSnapshots((s) => ({ ...s, [tab]: undefined }));
    if (!before || changed.size === 0) return;
    const t = tab;
    removeWithUndo({
      label: "Edits discarded",
      detail: `${nounFor(t, changed.size)} put back as they were`,
      remove: () => setRowsByTab((r) => ({ ...r, [t]: before })),
      restore: () => {
        setRowsByTab((r) => ({ ...r, [t]: current }));
        setEditedByTab((e) => ({ ...e, [t]: changed }));
        setSnapshots((s) => ({ ...s, [t]: before }));
        setViewModes((v) => ({ ...v, [t]: "edit" }));
      },
      restoredLabel: "Edits restored",
    });
  };

  const rowFilter = activeFilters.length ? (row: unknown) => matchesFilters(row, activeFilters, FILTER_GETTERS[tab]) : undefined;
  // Every row the table holds across all its pages (what "select all" ticks).
  const matchingIds = useMemo(
    () => rows.filter((r) => isPicked(pickedIds, r.id) && (!rowFilter || rowFilter(r))).map((r) => r.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, pickedIds, activeFilters, tab],
  );

  const columnDefs = applyOrder(COLUMN_DEFS[tab], orderByTab[tab]);
  const columns = columnDefs.map((c) => ({ ...c, visible: !hiddenColumns.has(c.id) }));
  const onSortChange = (field: string | null, dir: "asc" | "desc") => setSortByTab((s) => ({ ...s, [tab]: { field, dir } }));
  const plural = AD_TAB_NOUN[tab][1];

  const editActions = tab === "campaigns"
    ? <CampaignBulkActions selectedIds={Array.from(selectedIds)} onBulkUpdate={bulkUpdate as never} />
    : <AdBulkActions tab={tab} selectedIds={Array.from(selectedIds)} rows={rows} onBulkUpdate={bulkUpdate} />;

  const toolbarProps: ToolbarProps = {
    searchValue: searchQuery,
    onSearchChange,
    searchPlaceholder: `Search ${plural}…`,
    hideSearch: true,
    viewMode,
    onViewModeChange: setViewMode,
    showViewToggle: true,
    columns,
    onColumnToggle: (id) => {
      const next = new Set(hiddenColumns);
      if (next.has(id)) next.delete(id); else next.add(id);
      setHidden(next);
    },
    onReorderColumns: (ids) => setOrderByTab((o) => ({ ...o, [tab]: ids })),
    onSelectAllColumns: () => setHidden(new Set()),
    onClearAllColumns: () => setHidden(new Set(columnDefs.map((c) => c.id))),
    activeFilters,
    onFiltersChange: (f) => setFiltersByTab((all) => ({ ...all, [tab]: f })),
    filterFields: FILTER_FIELDS[tab],
    onDownload: () => exportVisibleTable(null, `${exportName}-${tab}.csv`, plural),
    showDeltas,
    onShowDeltasChange: setShowDeltas,
    sortableFields: SORTABLE_FIELDS[tab],
    sortField: sort.field,
    sortDirection: sort.dir,
    onSortChange,
    onEditSave: saveEdits,
    onEditDiscard: discardEdits,
    editDirty: isEdit && edited.size > 0,
    selection: isEdit
      ? {
          count: selectedIds.size,
          total: matchingIds.length,
          onClear: () => setSelectedIds(new Set()),
          onSelectAll: () => setSelectedIds(new Set(matchingIds)),
        }
      : undefined,
    editActions,
    primaryAction: isEdit
      ? { label: "Save changes", icon: Check, write: true, onClick: saveEdits, progress: { onDone: () => setViewMode("view") } }
      : primaryAction,
  };

  /** The props every level's table takes (CampaignTable maps rows / updates to its own names). */
  const tableProps = {
    rows,
    searchQuery,
    pickedIds,
    rowFilter,
    showDeltas,
    viewMode,
    hiddenColumns,
    columnOrder: columnDefs.map((c) => c.id),
    selectedIds,
    onSelectionChange: setSelectedIds,
    editedIds: edited,
    onRowUpdate: updateRow,
    sortField: sort.field,
    sortDirection: sort.dir,
    onSortChange,
  };

  return { toolbarProps, tableProps, rows, rowsByTab, setRows, updateRow, guard, viewMode };
}

type TableProps = ReturnType<typeof useAdTableToolbar>["tableProps"];

/**
 * The table for a tab, wired to useAdTableToolbar's tableProps. onRowClick opens the row's own page (campaign, ad group,
 * product ad); levels without one leave it out.
 */
export function AdLevelTable({ tab, props, onRowClick }: { tab: AdTab; props: TableProps; onRowClick?: (row: Row) => void }) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const p = props as any;
  switch (tab) {
    case "campaigns":
      return (
        <CampaignTable
          {...p}
          campaigns={p.rows}
          onActiveToggle={(id, on) => p.onRowUpdate(id, { isActive: on, status: on ? "live" : "paused" })}
          onCampaignUpdate={p.onRowUpdate}
          onRowClick={onRowClick ? (id) => onRowClick({ id }) : undefined}
        />
      );
    case "ad-groups": return <AdGroupsTable {...p} onRowClick={onRowClick} />;
    case "product-ads": return <ProductAdsTable {...p} onRowClick={onRowClick} />;
    case "keywords": return <KeywordTargetingTable {...p} onRowClick={onRowClick} />;
    case "product-targeting": return <ProductTargetingTable {...p} onRowClick={onRowClick} />;
    case "search-terms": return <SearchTermsTable {...p} onRowClick={onRowClick} />;
    case "page-type": return <PageTypeTable {...p} onRowClick={onRowClick} />;
    case "platform": return <PlatformTable {...p} onRowClick={onRowClick} />;
    case "negative-targeting": return <NegativeTargetingTable {...p} onRowClick={onRowClick} />;
    case "placements": return <PlacementsTable {...p} onRowClick={onRowClick} />;
  }
}

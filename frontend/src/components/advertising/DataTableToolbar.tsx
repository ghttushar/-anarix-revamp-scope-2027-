import { useEffect, useRef, useState, type ReactNode } from "react";
import { DisabledReason } from "@/components/kit/DisabledReason";
import { Trash2, type LucideIcon } from "lucide-react";
import {
  AnxSearch as Search, AnxFilter as Filter, AnxExport as Download, AnxColumns as Columns, AnxClose as X, AnxEdit as Pencil,
  AnxPlus as Plus, AnxDelta as TrendingUp, AnxUpload as Upload, AnxUploadCogs, AnxPin as Pin, AnxPinOff as PinOff, AnxSort as ArrowUpDown,
  AnxSortUp as ArrowUp, AnxSortDown as ArrowDown, type AnxIcon,
} from "@/components/icons";
import { BarDivider, BarIconButton, BarSegmented, SearchField, type SegmentItem } from "@/components/bars";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { UploadDialog } from "@/components/advertising/UploadDialog";
import { cn } from "@/lib/utils";
import { Check as CheckIcon, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { GlideTooltipGroup } from "@/components/motion/GlideTooltip";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { EASE } from "@/lib/motion";
import { MagnifyDock } from "@/components/motion/MagnifyDock";
import { HoldButton } from "@/components/motion/HoldButton";
import { RollingNumber } from "@/components/motion/RollingNumber";

interface FilterRule {
  id: string;
  field: string;
  operator: string;
  value: string;
}

interface Column {
  id: string;
  label: string;
  visible: boolean;
}

interface SortableField {
  id: string;
  label: string;
}

interface DataTableToolbarProps {
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  activeFilters?: FilterRule[];
  onFiltersChange?: (filters: FilterRule[]) => void;
  columns?: Column[];
  onColumnToggle?: (columnId: string) => void;
  onSelectAllColumns?: () => void;
  onClearAllColumns?: () => void;
  /** Run the export (may return a promise); the button shows done only after it finishes. */
  onDownload?: () => void | Promise<void>;
  viewMode?: "view" | "edit";
  onViewModeChange?: (mode: "view" | "edit") => void;
  /** Called by the leave-edit-mode dialog before switching back to view (commit or drop the edits). */
  onEditSave?: () => void;
  onEditDiscard?: () => void;
  showViewToggle?: boolean;
  filterFields?: string[];
  /** A segmented switch before the search (Products | Orders, State | Product). */
  view?: { value: string; onChange: (value: string) => void; items: SegmentItem<string>[] };
  /** Sits in the toolbar's top-left corner, before everything else (e.g. an EdgeRailTabs view switcher). */
  leading?: ReactNode;
  /** Page-specific row tools (e.g. Custom bid), first in the tool dock; always shown, usually disabled until rows are ticked. */
  tools?: ReactNode;
  /** The one labelled button (Create campaign, Add keyword…). */
  primaryAction?: TablePrimaryAction;
  /** The page puts its search somewhere else (the page bar), so the toolbar shows none. */
  hideSearch?: boolean;
  /** While rows are selected the left zone shows the count, Clear and these actions instead of the view and search. */
  selection?: {
    count: number;
    onClear: () => void;
    actions?: ReactNode;
    total?: number;
    /** Select every row on every page (not just the visible page). Shows a checkbox inside the "n of N" count. */
    onSelectAll?: () => void;
  };
  /**
   * Edit mode's bulk actions (Active, Pause, Tag, End date, budgets, Bulk upload). While the table is in edit mode they
   * replace the view actions (Delta, Group, Filter, Columns, Upload, Export) on the right, after the Edit toggle, and
   * the left zone keeps search plus an "n of N selected" count.
   */
  editActions?: ReactNode;
  showDeltas?: boolean;
  onShowDeltasChange?: (show: boolean) => void;
  onUpload?: (files: File[]) => void;
  /** Override: when provided, the Upload button calls this instead of opening the internal UploadDialog. */
  onUploadClick?: () => void;
  showUpload?: boolean;
  uploadAccept?: string;
  /** The Upload tooltip (default "Upload COGS"). */
  uploadTitle?: string;
  pinnedColumns?: string[];
  onPinColumn?: (columnId: string) => void;
  // Sort props
  sortableFields?: SortableField[];
  sortField?: string | null;
  sortDirection?: "asc" | "desc";
  onSortChange?: (field: string | null, direction: "asc" | "desc") => void;
}

export interface TablePrimaryAction {
  label: string;
  icon?: LucideIcon | AnxIcon;
  onClick?: () => void;
  disabled?: boolean;
  /** Tooltip, e.g. why it is disabled. */
  hint?: string;
  /** A write action: hidden on mobile, like the other write actions. */
  write?: boolean;
  /** Hold to save (a primary HoldButton): onClick runs once the hold completes (may return a promise → working → done); onDone runs after "done" has shown. */
  hold?: { working?: string; done?: string; onDone?: () => void };
}

const OPERATORS = [
  "is", "is not", "contains", "starts with",
  "is less than", "is greater than",
  "is less than or equal to", "is greater than or equal to",
];

export function DataTableToolbar({
  searchValue,
  onSearchChange,
  searchPlaceholder = "Search...",
  activeFilters = [],
  onFiltersChange,
  columns = [],
  onColumnToggle,
  onSelectAllColumns,
  onClearAllColumns,
  onDownload,
  viewMode = "view",
  onViewModeChange,
  onEditSave,
  onEditDiscard,
  showViewToggle = false,
  filterFields = [],
  view,
  leading,
  tools,
  primaryAction,
  selection,
  editActions,
  hideSearch = false,
  showDeltas,
  onShowDeltasChange,
  onUpload,
  onUploadClick,
  showUpload = false,
  uploadAccept,
  uploadTitle = "Upload COGS",
  pinnedColumns = [],
  onPinColumn,
  sortableFields = [],
  sortField,
  sortDirection = "asc",
  onSortChange,
}: DataTableToolbarProps) {
  const [draftFilters, setDraftFilters] = useState<FilterRule[]>(activeFilters);
  const [columnSearch, setColumnSearch] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [editConfirmOpen, setEditConfirmOpen] = useState(false);
  const [sortPopoverOpen, setSortPopoverOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  // The Filter tool opens the editor on click; the applied-filters row under the toolbar lists what's applied.

  const handleOpenFilter = () => {
    setDraftFilters(activeFilters.length > 0 ? [...activeFilters] : [{ id: crypto.randomUUID(), field: filterFields[0] || "", operator: "is", value: "" }]);
    setFilterOpen(true);
  };
  const removeApplied = (id: string) => {
    const next = activeFilters.filter((f) => f.id !== id);
    onFiltersChange?.(next);
    if (next.length === 0) setFilterOpen(false);
  };

  const addFilterRule = () => {
    setDraftFilters([...draftFilters, { id: crypto.randomUUID(), field: filterFields[0] || "", operator: "is", value: "" }]);
  };

  const removeFilterRule = (id: string) => {
    setDraftFilters(draftFilters.filter((f) => f.id !== id));
  };

  const updateFilterRule = (id: string, key: keyof FilterRule, value: string) => {
    setDraftFilters(draftFilters.map((f) => f.id === id ? { ...f, [key]: value } : f));
  };

  const applyFilters = () => {
    const valid = draftFilters.filter((f) => f.field && f.value);
    onFiltersChange?.(valid);
    setFilterOpen(false);
  };

  const cancelFilters = () => {
    setFilterOpen(false);
    setDraftFilters(activeFilters);
  };

  const clearAllFilters = () => {
    onFiltersChange?.([]);
    setFilterOpen(false);
    setDraftFilters([]);
  };

  const editing = viewMode === "edit" && editActions !== undefined;

  const handleEditToggle = () => {
    if (viewMode === "edit") {
      setEditConfirmOpen(true);
    } else {
      onViewModeChange?.("edit");
    }
  };

  const handleEditSave = () => {
    setEditConfirmOpen(false);
    onEditSave?.();
    onViewModeChange?.("view");
  };

  const handleEditDiscard = () => {
    setEditConfirmOpen(false);
    onEditDiscard?.();
    onViewModeChange?.("view");
  };

  // Sort field toggle: 3-state per field (inactive → asc → desc → inactive)
  const handleSortFieldToggle = (fieldId: string) => {
    if (sortField !== fieldId) {
      // Different field selected → activate with asc
      onSortChange?.(fieldId, "asc");
    } else if (sortDirection === "asc") {
      onSortChange?.(fieldId, "desc");
    } else {
      // desc → inactive
      onSortChange?.(null, "asc");
    }
  };

  const filteredColumns = columns.filter((c) =>
    c.label.toLowerCase().includes(columnSearch.toLowerCase())
  );


  // Export → Exporting ↻ → Exported ✓, then back
  const [exportPhase, setExportPhase] = useState<"idle" | "working" | "done">("idle");
  // The export is the real work: done ✓ only once it has actually run (no fake wait).
  const runExport = async () => {
    if (exportPhase !== "idle") return;
    setExportPhase("working");
    try {
      await onDownload?.();
      setExportPhase("done");
      window.setTimeout(() => setExportPhase("idle"), 1400);
    } catch {
      setExportPhase("idle");
    }
  };

  const primaryButton = primaryAction && primaryAction.hold ? (
    <span className="inline-flex" data-write-action={primaryAction.write || undefined} data-tb-primary>
      <HoldButton
        tone="primary"
        size="xs"
        workingLabel={primaryAction.hold.working}
        doneLabel={primaryAction.hold.done}
        onConfirm={async () => {
          await (primaryAction.onClick?.() as unknown);
          const done = primaryAction.hold?.onDone;
          if (done) window.setTimeout(done, 700);
        }}
        disabled={primaryAction.disabled}
        aria-describedby={primaryAction.disabled && primaryAction.hint ? "tb-primary-why" : undefined}
      >
        {primaryAction.label}
      </HoldButton>
    </span>
  ) : primaryAction && (
    <Button
      size="xs"
      className="gap-1.5"
      onClick={primaryAction.onClick}
      disabled={primaryAction.disabled}
      aria-describedby={primaryAction.disabled && primaryAction.hint ? "tb-primary-why" : undefined}
      data-write-action={primaryAction.write || undefined}
      data-tb-primary
    >
      {primaryAction.icon ? <primaryAction.icon /> : <Plus />}
      {primaryAction.label}
    </Button>
  );
  // A disabled primary says why, visibly, right beside it (§8) — not only in a hover title.
  const primaryWithReason = primaryButton && (
    <span className="inline-flex items-center gap-2">
      {primaryAction?.disabled && primaryAction.hint && <DisabledReason id="tb-primary-why" reason={primaryAction.hint} />}
      {primaryButton}
    </span>
  );

  return (
    <div className={"space-y-1.5"} data-table-toolbar>
      {/* One row with fixed zones (components/bars/README.md):
          [Primary] [view] [search] or [Primary] [n selected · actions]   ·····   ✎ | Δ ⇅ ⏷ ▥ | ⤒ ⤓
          The primary (Create / Add / Save) has exactly one home on every table: the far left, away from the table tools.
          The icon actions keep this order on every table; a table only switches them on or off. */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          {/* Search always sits at the toolbar's far left, before everything else. */}
          {!hideSearch && !(selection && selection.count > 0 && !editing) && (
            <ToolbarSearch value={searchValue} onChange={onSearchChange} hint={searchPlaceholder} />
          )}
          {leading}
          {primaryWithReason}
          {editing ? (
            <>
              {selection && (
                <div className="flex h-7 items-center gap-1 text-xs text-muted-foreground" data-tb-selection>
                  {/* The count doubles as "select all across pages": its checkbox ticks every row in the table, on
                      every page — the column-head checkbox only covers the page you're on. */}
                  {selection.onSelectAll && selection.total !== undefined ? (
                    <label
                      className="flex h-7 cursor-pointer items-center gap-2 rounded-md px-1.5 transition-colors hover:bg-hover"
                      title={selection.count === selection.total ? "Clear the selection" : `Select all ${selection.total} rows on every page`}
                    >
                      <Checkbox
                        checked={selection.count > 0 && selection.count === selection.total ? true : selection.count > 0 ? "indeterminate" : false}
                        onCheckedChange={() => (selection.count === selection.total ? selection.onClear() : selection.onSelectAll!())}
                        aria-label={`Select all ${selection.total} rows across every page`}
                      />
                      <span>
                        <RollingNumber value={selection.count} className={cn("font-medium", selection.count > 0 ? "text-primary" : "text-foreground")} />
                        {" "}of {selection.total} selected
                      </span>
                    </label>
                  ) : (
                    <span>
                      <RollingNumber value={selection.count} className={cn("font-medium", selection.count > 0 ? "text-primary" : "text-foreground")} />
                      {selection.total !== undefined && <> of {selection.total}</>} selected
                    </span>
                  )}
                  {selection.count > 0 && (
                    <Button variant="ghost" size="xs" className="h-6 px-1.5 text-muted-foreground" onClick={selection.onClear}>Clear</Button>
                  )}
                </div>
              )}
            </>
          ) : selection && selection.count > 0 ? (
            <div className="flex h-8 items-center gap-1 rounded-md bg-primary/[0.08] pl-2.5 pr-1 text-xs">
              <span className="font-medium text-primary"><RollingNumber value={selection.count} /> selected</span>
              <Button variant="ghost" size="xs" className="h-6 px-2 text-muted-foreground" onClick={selection.onClear}>Clear</Button>
              {selection.actions && <><BarDivider />{selection.actions}</>}
            </div>
          ) : (
            <>
              {view && <BarSegmented value={view.value} onChange={view.onChange} items={view.items} aria-label="View" />}
            </>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-0.5" data-tb-actions>
          {/* Edit mode: the bulk actions slide out of the tool dock's left edge, as an extension of the toolbar. */}
          <AnimatePresence initial={false}>
            {editing && (
              <motion.div
                key="bulk"
                data-tb-bulk
                className="flex items-center overflow-hidden"
                initial={reduceMotion ? { opacity: 0 } : { width: 0 }}
                animate={reduceMotion ? { opacity: 1 } : { width: "auto" }}
                exit={reduceMotion ? { opacity: 0 } : { width: 0 }}
                transition={{ duration: 0.55, ease: EASE }}
              >
                {/* Like a drawer: the whole strip slides out from behind the dock (clipped by the opening), rather
                    than fading in place. */}
                <motion.div
                  className="flex shrink-0 items-center gap-0.5 whitespace-nowrap pr-1"
                  initial={reduceMotion ? false : { x: "100%" }}
                  animate={{ x: 0 }}
                  exit={reduceMotion ? undefined : { x: "100%" }}
                  transition={{ duration: 0.55, ease: EASE }}
                >
                  <span className="mr-1 pl-1 text-2xs font-medium uppercase tracking-wider text-faint">Bulk actions</span>
                  <GlideTooltipGroup className="flex items-center gap-0.5" side="top">
                    {editActions}
                  </GlideTooltipGroup>
                  <BarDivider className="ml-1 mr-0.5" />
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
          {(() => {
            // The same tools in view and edit mode; edit mode only adds the bulk actions on the left.
            const groups: ReactNode[][] = [
              [tools && <span key="tools" className="contents">{tools}</span>],
              [
                showViewToggle && onViewModeChange && (
                  <BarIconButton
                    key="edit"
                    data-write-action
                    icon={Pencil}
                    label={viewMode === "edit" ? "Save & exit edit mode" : "Edit table"}
                    active={viewMode === "edit"}
                    tone="danger"
                    onClick={handleEditToggle}
                  />
                ),
              ],
              [
                onShowDeltasChange !== undefined && (
                  <BarIconButton
                    key="delta"
                    icon={TrendingUp}
                    label={showDeltas ? "Hide deltas" : "Show deltas"}
                    hint="Change vs the previous period"
                    active={!!showDeltas}
                    onClick={() => onShowDeltasChange(!showDeltas)}
                  />
                ),
                sortableFields.length > 0 && onSortChange && (
                  <Popover key="sort" open={sortPopoverOpen} onOpenChange={setSortPopoverOpen}>
                    <PopoverTrigger asChild>
                      <BarIconButton
                        icon={!sortField ? ArrowUpDown : sortDirection === "asc" ? ArrowUp : ArrowDown}
                        label="Group by"
                        hint={sortField ? `By ${sortableFields.find((s) => s.id === sortField)?.label ?? sortField}` : undefined}
                        active={!!sortField}
                      />
                    </PopoverTrigger>
                    <PopoverContent align="end" className="w-[220px] p-2 space-y-0.5">
                <p className="text-2xs font-medium text-muted-foreground px-2 pb-1">Group by</p>
                {sortableFields.map((field) => {
                  const isActive = sortField === field.id;
                  return (
                    <button
                      key={field.id}
                      onClick={() => handleSortFieldToggle(field.id)}
                      className={cn(
                        "flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs transition-colors cursor-pointer",
                        isActive ? "bg-primary/10 text-primary" : "text-foreground hover:bg-hover"
                      )}
                    >
                      <span>{field.label}</span>
                      {isActive ? (
                        sortDirection === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                      ) : (
                        <ArrowUpDown className="h-3 w-3 opacity-30" />
                      )}
                    </button>
                  );
                })}
              </PopoverContent>
                  </Popover>
                ),
                filterFields.length > 0 && (
                  <Popover key="filter" open={filterOpen} onOpenChange={setFilterOpen}>
                    <PopoverTrigger asChild>
                      <BarIconButton
                        icon={Filter}
                        label="Filter"
                        hint={activeFilters.length > 0 ? `${activeFilters.length} applied` : undefined}
                        active={activeFilters.length > 0}
                        badge={activeFilters.length}
                        onClick={handleOpenFilter}
                      />
                    </PopoverTrigger>
                    {/* Compact editor: one tight line per rule, Add + Cancel/Apply in a slim footer. */}
                    <PopoverContent align="end" className="w-auto max-w-[92vw] p-0">
                      <div className="space-y-1 p-1.5">
                        {draftFilters.map((rule, idx) => (
                          <div key={rule.id} className="flex items-center gap-1">
                            <span className="w-9 shrink-0 pl-1 text-2xs text-muted-foreground">{idx === 0 ? "Where" : "And"}</span>
                            <Select value={rule.field} onValueChange={(v) => updateFilterRule(rule.id, "field", v)}>
                              <SelectTrigger className="h-6 w-[112px] px-2 text-2xs"><SelectValue placeholder="Field" /></SelectTrigger>
                              <SelectContent>
                                {filterFields.map((f) => (<SelectItem key={f} value={f} className="text-xs">{f}</SelectItem>))}
                              </SelectContent>
                            </Select>
                            <Select value={rule.operator} onValueChange={(v) => updateFilterRule(rule.id, "operator", v)}>
                              <SelectTrigger className="h-6 w-[96px] px-2 text-2xs"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                {OPERATORS.map((op) => (<SelectItem key={op} value={op} className="text-xs">{op}</SelectItem>))}
                              </SelectContent>
                            </Select>
                            <Input
                              value={rule.value}
                              onChange={(e) => updateFilterRule(rule.id, "value", e.target.value)}
                              onKeyDown={(e) => { if (e.key === "Enter") applyFilters(); }}
                              placeholder="Value"
                              className="h-6 w-[96px] px-2 text-2xs"
                            />
                            <button onClick={() => removeFilterRule(rule.id)} className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-hover hover:text-foreground" title="Remove rule" aria-label="Remove rule">
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                      <div className="flex items-center gap-1 border-t border-border px-1.5 py-1">
                        <button onClick={addFilterRule} className="flex h-6 items-center gap-1 rounded px-1.5 text-2xs font-medium text-primary hover:bg-hover">
                          <Plus className="h-3 w-3" />Add rule
                        </button>
                        <span className="flex-1" />
                        <Button variant="text" size="xs" onClick={cancelFilters}>Cancel</Button>
                        <Button size="xs" onClick={applyFilters}>Apply</Button>
                      </div>
              </PopoverContent>
                  </Popover>
                ),
                columns.length > 0 && onColumnToggle && (
                  <DropdownMenu key="columns">
                    <DropdownMenuTrigger asChild>
                      <BarIconButton
                        icon={Columns}
                        label="Columns"
                        hint={pinnedColumns.length > 0 ? `${pinnedColumns.length} pinned` : "Show, hide and pin columns"}
                      />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-56 p-0">
                <div className="p-2 border-b border-border">
                  <div onKeyDown={(e) => e.stopPropagation()}>
                    <SearchField size="fill" ariaLabel="Search columns" value={columnSearch} onChange={setColumnSearch} placeholder="Search columns..." />
                  </div>
                </div>
                <div className="flex items-center justify-between px-3 py-1 border-b border-border">
                  <button onClick={onSelectAllColumns} className="text-xs text-primary hover:underline cursor-pointer">Select All</button>
                  <button onClick={onClearAllColumns} className="text-xs text-muted-foreground hover:text-foreground cursor-pointer">Clear All</button>
                </div>
                <div className="max-h-[240px] overflow-auto p-1">
                  {pinnedColumns.length > 0 && onPinColumn && (
                    <>
                      <div className="px-2 py-1 text-2xs font-semibold uppercase tracking-wider text-muted-foreground">Pinned</div>
                      {filteredColumns.filter(c => pinnedColumns.includes(c.id)).map((column) => (
                        <div key={`pinned-${column.id}`} className="flex w-full items-center gap-2 rounded-sm px-2 py-1 text-xs hover:bg-hover transition-colors">
                          <button onClick={() => onColumnToggle(column.id)} className="flex items-center gap-2 flex-1 cursor-pointer">
                            <Checkbox checked={column.visible} className="pointer-events-none h-3.5 w-3.5" />
                            <span className="text-foreground">{column.label}</span>
                          </button>
                          <button onClick={() => onPinColumn(column.id)} className="p-0.5 rounded hover:bg-primary/10 cursor-pointer" title="Unpin column">
                            <PinOff className="h-3 w-3 text-primary" />
                          </button>
                        </div>
                      ))}
                      <div className="h-px bg-border mx-1 my-1" />
                      <div className="px-2 py-1 text-2xs font-semibold uppercase tracking-wider text-muted-foreground">All Columns</div>
                    </>
                  )}
                  {filteredColumns.filter(c => !pinnedColumns.includes(c.id)).map((column) => (
                    <div key={column.id} className="flex w-full items-center gap-2 rounded-sm px-2 py-1 text-xs hover:bg-hover transition-colors group">
                      <button onClick={() => onColumnToggle(column.id)} className="flex items-center gap-2 flex-1 cursor-pointer">
                        <Checkbox checked={column.visible} className="pointer-events-none h-3.5 w-3.5" />
                        <span className="text-foreground">{column.label}</span>
                      </button>
                      {onPinColumn && (
                        <button onClick={() => onPinColumn(column.id)} className="p-0.5 rounded opacity-0 group-hover:opacity-100 hover:bg-primary/10 cursor-pointer transition-opacity" title="Pin column">
                          <Pin className="h-3 w-3 text-muted-foreground" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </DropdownMenuContent>
                  </DropdownMenu>
                ),
              ],
              [
                (showUpload || onUpload || onUploadClick) && (
                  <BarIconButton
                    key="upload"
                    data-write-action
                    icon={/cogs/i.test(uploadTitle) ? AnxUploadCogs : Upload}
                    label={uploadTitle}
                    onClick={() => (onUploadClick ? onUploadClick() : setUploadOpen(true))}
                  />
                ),
                onDownload && (
                  <BarIconButton
                    key="export"
                    data-write-action
                    icon={exportPhase === "working" ? Loader2 : exportPhase === "done" ? CheckIcon : Download}
                    label="Export CSV"
                    className={cn(exportPhase === "working" && "[&_svg]:animate-spin", exportPhase === "done" && "text-success hover:text-success")}
                    disabled={exportPhase !== "idle"}
                    onClick={runExport}
                  />
                ),
              ],
            ].map((g) => g.filter(Boolean)).filter((g) => g.length > 0);
            // One grouped strip: related actions read as a set, divided by hairlines between groups.
            return groups.length > 0 ? (
              <GlideTooltipGroup className="k-group" side="top">
                {/* icons only; the one under the pointer swells like a dock and the glide tooltip names it */}
                <MagnifyDock className="gap-0.5">
                  {groups.map((g, i) => (
                    <div key={i} className="flex items-center gap-0.5">
                      {i > 0 && <BarDivider className="mx-0.5" />}
                      {g}
                    </div>
                  ))}
                </MagnifyDock>
              </GlideTooltipGroup>
            ) : null;
          })()}

        </div>
      </div>

      {/* The applied-filters row: the toolbar's second line, shown only while a search or filter narrows the table.
          [⏷ Filtered by +] [search chip] [Field op value ×]…   ·····   [n rows?] [Clear all] */}
      <AnimatePresence initial={false}>
        {(activeFilters.length > 0 || (!hideSearch && !!searchValue.trim())) && (
          <motion.div
            key="applied"
            data-tb-applied
            initial={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={reduceMotion ? { opacity: 1 } : { height: "auto", opacity: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="overflow-hidden"
          >
            <div className="flex items-start gap-2 border-t border-border/70 py-1.5">
              <span className="flex h-6 shrink-0 items-center gap-1 text-2xs font-medium uppercase tracking-wider text-faint">
                <Filter className="h-3 w-3" />
                Filtered by
              </span>
              {filterFields.length > 0 && (
                <button
                  type="button"
                  onClick={handleOpenFilter}
                  aria-label="Add filter"
                  title="Add filter"
                  className="-ml-1 flex h-6 w-6 shrink-0 items-center justify-center rounded text-primary transition-colors hover:bg-primary/10"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              )}
              <ThinScrollRow>
                {!hideSearch && !!searchValue.trim() && (
                  <AppliedChip
                    field="Search"
                    operator="contains"
                    value={`“${searchValue.trim()}”`}
                    onRemove={() => onSearchChange("")}
                  />
                )}
                {activeFilters.map((f) => (
                  <AppliedChip
                    key={f.id}
                    field={f.field}
                    operator={f.operator}
                    value={f.value}
                    onEdit={filterFields.length > 0 ? handleOpenFilter : undefined}
                    onRemove={() => removeApplied(f.id)}
                  />
                ))}
              </ThinScrollRow>
              <Button
                variant="text"
                size="xs"
                className="h-6 shrink-0"
                onClick={() => {
                  if (activeFilters.length > 0) clearAllFilters();
                  if (searchValue && !hideSearch) onSearchChange("");
                }}
              >
                Clear all
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Upload Dialog */}
      <UploadDialog
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUpload={onUpload}
        accept={uploadAccept}
        title={uploadTitle}
      />

      {/* Edit Save Confirmation */}
      <AlertDialog open={editConfirmOpen} onOpenChange={setEditConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Save?</AlertDialogTitle>
            <AlertDialogDescription>
              You have made edits to this table. Would you like to save your changes or discard them?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={handleEditDiscard}>Discard</AlertDialogCancel>
            <HoldButton tone="primary" size="default" onConfirm={handleEditSave}>Save</HoldButton>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}


/**
 * Search as a magnifier: a quiet icon until you need it, then it opens into a field (width animates) with focus.
 * Esc or leaving it empty closes it again; with a query it stays open so the filter stays visible. The page's
 * longer description ("Search by Product Name / Item ID / SKU…") becomes the tooltip, not the placeholder.
 */
function ToolbarSearch({ value, onChange, hint }: { value: string; onChange: (v: string) => void; hint?: string }) {
  const [open, setOpen] = useState(!!value);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (value) setOpen(true);
  }, [value]);
  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);
  const label = hint && hint !== "Search..." ? hint.replace(/(\.\.\.|…)$/, "") : "Search";
  // Search always shows a solid outline, closed or open.
  if (!open) return <BarIconButton icon={Search} name="Search" label={label} hint="Click to search" onClick={() => setOpen(true)} className="border border-[hsl(var(--control-border))]" />;
  return (
    <div className="relative h-[var(--k-control-h)] w-60 shrink-0 overflow-hidden rounded-md border border-[hsl(var(--control-border))] bg-field animate-in fade-in-0 slide-in-from-left-1 duration-200 focus-within:border-primary/50">
      <Search
        aria-hidden
        className={cn("pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground transition-opacity", open ? "opacity-100" : "opacity-0")}
      />
      <Input
        ref={inputRef}
        value={value}
        tabIndex={open ? 0 : -1}
        aria-label={label}
        title={label}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => { if (!value) setOpen(false); }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            onChange("");
            setOpen(false);
            (e.target as HTMLInputElement).blur();
          }
        }}
        placeholder="Search…"
        className={cn(
          "h-full w-60 border-transparent bg-transparent pl-8 pr-7 text-xs shadow-none transition-opacity focus-visible:ring-1 focus-visible:ring-offset-0",
          open ? "opacity-100" : "pointer-events-none opacity-0"
        )}
      />
      {open && value && (
        <button
          type="button"
          aria-label="Clear search"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => { onChange(""); inputRef.current?.focus(); }}
          className="absolute right-1.5 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:bg-hover hover:text-foreground"
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}

/** One applied filter in the toolbar's applied-filters row: "Field op value ×". Clicking the chip opens the editor. */
function AppliedChip({ field, operator, value, onEdit, onRemove }: {
  field: string;
  operator: string;
  value: string;
  onEdit?: () => void;
  onRemove: () => void;
}) {
  return (
    <span className="group/chip flex h-6 max-w-[280px] shrink-0 items-center rounded-md border border-primary/25 bg-primary/[0.06] text-2xs animate-in fade-in-0 zoom-in-95 duration-150">
      <button
        type="button"
        onClick={onEdit}
        disabled={!onEdit}
        title={`${field} ${operator} ${value}`}
        className="flex min-w-0 items-center gap-1 truncate rounded-l-md py-0.5 pl-2 pr-1 enabled:hover:bg-primary/[0.08] disabled:cursor-default"
      >
        <span className="font-medium text-foreground">{field}</span>
        <span className="text-muted-foreground">{operator}</span>
        <span className="truncate font-medium text-primary">{value}</span>
      </button>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove filter ${field} ${operator} ${value}`}
        className="mr-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-primary/10 hover:text-foreground"
      >
        <X className="h-3 w-3" />
      </button>
    </span>
  );
}

/** A row of chips that scrolls sideways. When it overflows, a 2px track sits under the chips (with a gap) between ‹ ›
 *  buttons that scroll it; the native bar is hidden. The chips stay on the first line, level with the label and
 *  Clear all. Edges fade where there's more. */
function ThinScrollRow({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [bar, setBar] = useState({ left: 0, width: 100, start: true, end: true });
  const measure = () => {
    const el = ref.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    const next = {
      left: scrollWidth > 0 ? (scrollLeft / scrollWidth) * 100 : 0,
      width: scrollWidth > 0 ? Math.min(100, (clientWidth / scrollWidth) * 100) : 100,
      start: scrollLeft <= 1,
      end: scrollLeft + clientWidth >= scrollWidth - 1,
    };
    // only update when something moved, so measuring after each render can't loop
    setBar((b) => (b.left === next.left && b.width === next.width && b.start === next.start && b.end === next.end ? b : next));
  };
  useEffect(() => {
    measure();
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    Array.from(el.children).forEach((c) => ro.observe(c));
    return () => ro.disconnect();
  });
  const by = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * Math.max(160, ref.current.clientWidth * 0.6), behavior: "smooth" });
  const overflow = bar.width < 99.5;
  const fade = `linear-gradient(to right, ${bar.start ? "black" : "transparent"}, black 16px, black calc(100% - 16px), ${bar.end ? "black" : "transparent"})`;
  const arrow = "flex h-4 w-4 shrink-0 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-hover hover:text-foreground disabled:pointer-events-none disabled:opacity-30";
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <div
        ref={ref}
        onScroll={measure}
        onWheel={(e) => {
          // a vertical wheel scrolls the row sideways
          if (ref.current && Math.abs(e.deltaY) > Math.abs(e.deltaX)) ref.current.scrollLeft += e.deltaY;
        }}
        className="no-scrollbar flex h-6 min-w-0 items-center gap-1.5 overflow-x-auto"
        style={{ maskImage: fade, WebkitMaskImage: fade }}
      >
        {children}
      </div>
      {overflow && (
        <div data-scrollbar className="flex items-center gap-1">
          <button type="button" aria-label="Scroll filters left" disabled={bar.start} onClick={() => by(-1)} className={arrow}>
            <ChevronLeft className="h-3 w-3" />
          </button>
          <div aria-hidden className="relative h-0.5 flex-1 rounded-full bg-border/60">
            <div className="absolute inset-y-0 rounded-full bg-muted-foreground/50 transition-[left] duration-75" style={{ left: `${bar.left}%`, width: `${bar.width}%` }} />
          </div>
          <button type="button" aria-label="Scroll filters right" disabled={bar.end} onClick={() => by(1)} className={arrow}>
            <ChevronRight className="h-3 w-3" />
          </button>
        </div>
      )}
    </div>
  );
}

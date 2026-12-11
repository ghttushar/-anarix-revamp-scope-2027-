import { useEffect, useRef, useState, type ReactNode } from "react";
import { DisabledReason } from "@/components/kit/DisabledReason";
import { AppliedChip, AppliedRow } from "@/components/kit/AppliedRow";
import { Trash2, type LucideIcon } from "lucide-react";
import {
  AnxSearch as Search, AnxFilter as Filter, AnxExport as Download, AnxColumns as Columns, AnxClose as X, AnxEdit as Pencil,
  AnxPlus as Plus, AnxDelta as TrendingUp, AnxUpload as Upload, AnxUploadCogs, AnxPin as Pin, AnxPinOff as PinOff, AnxSort as ArrowUpDown,
  AnxSortUp as ArrowUp, AnxSortDown as ArrowDown, type AnxIcon,
} from "@/components/icons";
import { BarNamesContext, BarDivider, BarIconButton, BarSegmented, MultiSearchPicker, SearchField, type PickerItem, type SegmentItem } from "@/components/bars";
import { BarAppliedSlot } from "@/components/bars/appliedSlot";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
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
import { Check as CheckIcon, Filter as Funnel, GripVertical, Loader2 } from "lucide-react";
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

/** The table's multi-select search: find rows by name/id, tick to keep them; nothing kept = all rows. */
export interface ToolbarPicker {
  items: PickerItem[];
  selected: string[];
  onChange: (ids: string[]) => void;
  /** Plural noun ("products", "queries"). */
  noun?: string;
}

interface DataTableToolbarProps {
  /** Replaces the text search with the multi-select search; the picks show as chips under the toolbar. */
  picker?: ToolbarPicker;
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
  /** Runs the export. "filtered" = what the table shows now; "all" = the toolbar's filters lifted for the export. */
  onDownload?: (scope: "filtered" | "all") => void | Promise<void>;
  viewMode?: "view" | "edit";
  onViewModeChange?: (mode: "view" | "edit") => void;
  /** Called by the leave-edit-mode dialog before switching back to view (commit or drop the edits). */
  onEditSave?: () => void | Promise<void>;
  onEditDiscard?: () => void;
  /** Edit mode has unsaved edits: a click outside the table and its toolbar (nav, metrics, page bar…) asks to save first. */
  editDirty?: boolean;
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
  /** Given: each column in the Columns menu gets a drag handle (right edge); dragging reorders, and this receives
   *  every column id in the new order. */
  onReorderColumns?: (orderedIds: string[]) => void;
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
  picker,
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
  viewMode: viewModeProp = "view",
  onViewModeChange: onViewModeChangeProp,
  onEditSave,
  onEditDiscard,
  editDirty = false,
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
  onReorderColumns,
  sortableFields = [],
  sortField,
  sortDirection = "asc",
  onSortChange,
}: DataTableToolbarProps) {
  const [draftFilters, setDraftFilters] = useState<FilterRule[]>(activeFilters);
  const [pickSlot, setPickSlot] = useState<HTMLDivElement | null>(null);
  const [columnSearch, setColumnSearch] = useState("");
  // Columns menu reorder: a row becomes draggable only while its handle is held, so clicks still toggle / pin.
  const [dragArmed, setDragArmed] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const dragRow = (id: string) =>
    onReorderColumns
      ? {
          draggable: dragArmed === id,
          onDragStart: (e: React.DragEvent) => { setDragId(id); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", id); },
          onDragOver: (e: React.DragEvent) => {
            if (!dragId) return;
            e.preventDefault();
            if (dragId === id) return;
            const ids = columns.map((c) => c.id);
            const from = ids.indexOf(dragId);
            const to = ids.indexOf(id);
            if (from < 0 || to < 0) return;
            ids.splice(to, 0, ids.splice(from, 1)[0]);
            onReorderColumns(ids);
          },
          onDrop: (e: React.DragEvent) => e.preventDefault(),
          onDragEnd: () => { setDragId(null); setDragArmed(null); },
        }
      : {};
  const dragHandle = (id: string, label: string) =>
    onReorderColumns ? (
      <span
        role="button"
        aria-label={`Drag to reorder ${label}`}
        title="Drag to reorder"
        data-keep-ink
        onPointerDown={() => setDragArmed(id)}
        onPointerUp={() => !dragId && setDragArmed(null)}
        className="flex h-5 w-4 shrink-0 cursor-grab items-center justify-center rounded text-muted-foreground/60 hover:bg-hover hover:text-muted-foreground active:cursor-grabbing"
      >
        <GripVertical className="h-3.5 w-3.5" />
      </span>
    ) : null;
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

  // Bulk actions live only in edit mode, app-wide, as in Campaign Manager. A table that gives row bulk actions
  // (selection.actions) but doesn't run its own view/edit mode gets one here: the Edit table button shows, and the
  // actions appear in the Bulk actions strip once editing (dimmed until rows are ticked).
  const ownMode = !onViewModeChangeProp && !!selection?.actions;
  const [ownViewMode, setOwnViewMode] = useState<"view" | "edit">("view");
  const viewMode = ownMode ? ownViewMode : viewModeProp;
  const onViewModeChange = ownMode ? setOwnViewMode : onViewModeChangeProp;
  const bulkContent = editActions ?? selection?.actions;
  const editing = viewMode === "edit" && bulkContent !== undefined;
  const bulkStrip = editing ? bulkContent : null;
  const bulkIdle = editing && editActions === undefined && !!selection && selection.count === 0;

  // Edit mode with unsaved edits: a click anywhere outside the table and its toolbar is held back and asks to save
  // first; after Save or Discard the click goes through (the nav link opens, the metric card selects…).
  const awayRef = useRef<(() => void) | null>(null);
  const [awayOpen, setAwayOpen] = useState(false);
  /** The held click, run once the dialog has fully closed (so its focus return can't shut a menu the click opens). */
  const replayRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (viewMode !== "edit" || !editDirty) return;
    const inside = (t: EventTarget | null) => {
      const el = t instanceof Element ? t : null;
      if (!el || el === document.documentElement || el === document.body) return true;
      return !!el.closest(
        "[data-table-toolbar], [data-table-frame], [data-radix-popper-content-wrapper], [role=dialog], [role=alertdialog], [role=menu], [role=listbox], [data-sonner-toaster], [data-edit-ok]",
      );
    };
    const hold = (e: Event) => {
      if (inside(e.target)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.type === "click") {
        const target = e.target as HTMLElement;
        // Replay the whole press (menus and popovers open on pointerdown, links and buttons on click).
        awayRef.current = () => {
          if (!target.isConnected) return;
          const init = { bubbles: true, cancelable: true, button: 0, view: window };
          target.dispatchEvent(new PointerEvent("pointerdown", { ...init, pointerType: "mouse", isPrimary: true }));
          target.dispatchEvent(new MouseEvent("mousedown", init));
          target.dispatchEvent(new PointerEvent("pointerup", { ...init, pointerType: "mouse", isPrimary: true }));
          target.dispatchEvent(new MouseEvent("mouseup", init));
          target.click();
        };
        setAwayOpen(true);
      }
    };
    // window capture runs before the app's own document listeners (the leave guard, Radix triggers).
    window.addEventListener("pointerdown", hold, true);
    window.addEventListener("mousedown", hold, true);
    window.addEventListener("click", hold, true);
    return () => {
      window.removeEventListener("pointerdown", hold, true);
      window.removeEventListener("mousedown", hold, true);
      window.removeEventListener("click", hold, true);
    };
  }, [viewMode, editDirty]);
  /** Replay the held click once the edits are settled (after the leave guard has seen them go). */
  const goAway = () => {
    const go = awayRef.current;
    awayRef.current = null;
    setAwayOpen(false);
    replayRef.current = go;
  };
  const awaySave = async () => {
    await onEditSave?.();
    onViewModeChange?.("view");
    goAway();
  };
  const awayDiscard = () => {
    onEditDiscard?.();
    onViewModeChange?.("view");
    goAway();
  };

  const handleEditToggle = () => {
    if (viewMode === "edit" && ownMode && !onEditSave && !onEditDiscard) {
      onViewModeChange?.("view"); // nothing to save: bulk changes apply as they're made
    } else if (viewMode === "edit") {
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
  // Export never downloads on its own: hovering or clicking it opens "With filters / Without filters", and only
  // picking one runs the export.
  const [exportOpen, setExportOpen] = useState(false);
  const exportBtnRef = useRef<HTMLButtonElement | null>(null);
  const exportHoverRef = useRef<number | null>(null);
  const holdExportMenu = (open: boolean) => {
    if (exportHoverRef.current) window.clearTimeout(exportHoverRef.current);
    exportHoverRef.current = window.setTimeout(() => setExportOpen(open), open ? 80 : 200);
  };
  useEffect(() => () => { if (exportHoverRef.current) window.clearTimeout(exportHoverRef.current); }, []);
  // The export is the real work: done ✓ only once it has actually run (no fake wait).
  const runExport = async (scope: "filtered" | "all") => {
    if (exportPhase !== "idle") return;
    setExportOpen(false);
    setExportPhase("working");
    // "Without filters": lift the toolbar's filters for the export, then put them back
    const restore = scope === "all" && activeFilters.length > 0 ? activeFilters : null;
    try {
      if (restore) {
        onFiltersChange?.([]);
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      }
      exportBtnRef.current?.focus(); // table exports find their table from the focused export button
      await onDownload?.(scope);
      setExportPhase("done");
      window.setTimeout(() => setExportPhase("idle"), 1400);
    } catch {
      setExportPhase("idle");
    } finally {
      if (restore) onFiltersChange?.(restore);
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
  // A disabled primary says why, visibly, in a small note just after it (§8): the button stays first on the left.
  const primaryWithReason = primaryButton && (
    <span className="inline-flex items-center gap-2">
      {primaryButton}
      {primaryAction?.disabled && primaryAction.hint && <DisabledReason id="tb-primary-why" reason={primaryAction.hint} className="text-2xs [&_svg]:h-3 [&_svg]:w-3" />}
    </span>
  );

  return (
    <BarAppliedSlot.Provider value={pickSlot}>
    <div className={"space-y-1.5"} data-table-toolbar>
      {/* One row with fixed zones (components/bars/README.md):
          [Primary] [view] [search] or [Primary] [n selected · actions]   ·····   ✎ | Δ ⇅ ⏷ ▥ | ⤒ ⤓
          The primary (Create / Add / Save) has exactly one home on every table: the far left, away from the table tools.
          The icon actions keep this order on every table; a table only switches them on or off. */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          {/* Search always sits at the toolbar's far left, before everything else. */}
          {!hideSearch && !(selection && selection.count > 0 && !editing && !selection.actions) && (
            picker ? (
              <MultiSearchPicker
                items={picker.items}
                selected={picker.selected}
                onChange={picker.onChange}
                noun={picker.noun ?? "rows"}
                placeholder={`Search ${picker.noun ?? "rows"}…`}
                className="w-64"
              />
            ) : (
              <ToolbarSearch value={searchValue} onChange={onSearchChange} hint={searchPlaceholder} />
            )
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
                        <RollingNumber value={selection.count} className={cn("font-medium", selection.count > 0 ? "text-primary-text" : "text-foreground")} />
                        {" "}of {selection.total} selected
                      </span>
                    </label>
                  ) : (
                    <span>
                      <RollingNumber value={selection.count} className={cn("font-medium", selection.count > 0 ? "text-primary-text" : "text-foreground")} />
                      {selection.total !== undefined && <> of {selection.total}</>} selected
                    </span>
                  )}
                  {selection.count > 0 && (
                    <Button variant="ghost" size="xs" className="h-6 px-1.5 text-muted-foreground" onClick={selection.onClear}>Clear</Button>
                  )}
                </div>
              )}
            </>
          ) : selection && selection.count > 0 && !selection.actions ? (
            <div className="flex h-8 items-center gap-1 rounded-md bg-primary/[0.08] pl-2.5 pr-1 text-xs">
              <span className="font-medium text-primary-text"><RollingNumber value={selection.count} /> selected</span>
              <Button variant="ghost" size="xs" className="h-6 px-2 text-muted-foreground" onClick={selection.onClear}>Clear</Button>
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
            {bulkStrip && (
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
                  <div title={bulkIdle ? "Tick rows first" : undefined} aria-disabled={bulkIdle || undefined}>
                    <GlideTooltipGroup className={cn("flex items-center gap-0.5", bulkIdle && "pointer-events-none opacity-45")} side="top">
                      {bulkStrip}
                    </GlideTooltipGroup>
                  </div>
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
                (showViewToggle || ownMode) && onViewModeChange && (
                  <BarIconButton
                    key="edit"
                    data-write-action
                    icon={Pencil}
                    label={viewMode === "edit" ? (ownMode && !onEditSave ? "Exit edit mode" : "Save & exit edit mode") : "Edit table"}
                    name={viewMode === "edit" ? (ownMode && !onEditSave ? "Done" : "Save") : "Edit"}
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
                    name="Deltas"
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
                        value={sortField ? sortableFields.find((s) => s.id === sortField)?.label ?? sortField : undefined}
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
                        isActive ? "bg-primary/10 text-primary-text" : "text-foreground hover:bg-hover"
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
                        icon={Funnel}
                        label="Filter"
                        value={activeFilters.length > 0 ? String(activeFilters.length) : undefined}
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
                        <button onClick={addFilterRule} className="flex h-6 items-center gap-1 rounded px-1.5 text-2xs font-medium text-primary-text hover:bg-hover">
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
                <div className="flex items-center justify-between px-3 py-1 border-b border-border">
                  <button onClick={onSelectAllColumns} className="text-xs text-primary-text hover:underline cursor-pointer">Select All</button>
                  <button onClick={onClearAllColumns} className="text-xs text-muted-foreground hover:text-foreground cursor-pointer">Clear All</button>
                </div>
                <div className="max-h-[240px] overflow-auto p-1">
                  {pinnedColumns.length > 0 && onPinColumn && (
                    <>
                      <div className="px-2 py-1 text-2xs font-semibold uppercase tracking-wider text-muted-foreground">Pinned</div>
                      {filteredColumns.filter(c => pinnedColumns.includes(c.id)).map((column) => (
                        <div key={`pinned-${column.id}`} {...dragRow(column.id)} className={cn("flex w-full items-center gap-2 rounded-sm px-2 py-1 text-xs hover:bg-hover transition-colors", dragId === column.id && "bg-primary/[0.08] opacity-70")}>
                          <button onClick={() => onColumnToggle(column.id)} className="flex items-center gap-2 flex-1 cursor-pointer">
                            <Checkbox checked={column.visible} className="pointer-events-none h-3.5 w-3.5" />
                            <span className="text-foreground">{column.label}</span>
                          </button>
                          <button onClick={() => onPinColumn(column.id)} className="p-0.5 rounded hover:bg-primary/10 cursor-pointer" title="Unpin column">
                            <PinOff className="h-3 w-3 text-primary-text" />
                          </button>
                          {dragHandle(column.id, column.label)}
                        </div>
                      ))}
                      <div className="h-px bg-border mx-1 my-1" />
                      <div className="px-2 py-1 text-2xs font-semibold uppercase tracking-wider text-muted-foreground">All Columns</div>
                    </>
                  )}
                  {filteredColumns.filter(c => !pinnedColumns.includes(c.id)).map((column) => (
                    <div key={column.id} {...dragRow(column.id)} className={cn("flex w-full items-center gap-2 rounded-sm px-2 py-1 text-xs hover:bg-hover transition-colors group", dragId === column.id && "bg-primary/[0.08] opacity-70")}>
                      <button onClick={() => onColumnToggle(column.id)} className="flex items-center gap-2 flex-1 cursor-pointer">
                        <Checkbox checked={column.visible} className="pointer-events-none h-3.5 w-3.5" />
                        <span className="text-foreground">{column.label}</span>
                      </button>
                      {onPinColumn && (
                        <button onClick={() => onPinColumn(column.id)} className="p-0.5 rounded opacity-0 group-hover:opacity-100 hover:bg-primary/10 cursor-pointer transition-opacity" title="Pin column">
                          <Pin className="h-3 w-3 text-muted-foreground" />
                        </button>
                      )}
                      {dragHandle(column.id, column.label)}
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
                  <DropdownMenu key="export" open={exportOpen} onOpenChange={setExportOpen} modal={false}>
                    <DropdownMenuTrigger asChild>
                      <BarIconButton
                        ref={exportBtnRef}
                        data-write-action
                        icon={exportPhase === "working" ? Loader2 : exportPhase === "done" ? CheckIcon : Download}
                        label="Export CSV"
                        name="Export"
                        className={cn(exportPhase === "working" && "[&_svg]:animate-spin", exportPhase === "done" && "text-success hover:text-success")}
                        disabled={exportPhase !== "idle"}
                        onMouseEnter={() => holdExportMenu(true)}
                        onMouseLeave={() => holdExportMenu(false)}
                        // a click only opens the menu (never toggles it shut under a hovering pointer, never downloads)
                        onPointerDown={(e) => { e.preventDefault(); setExportOpen(true); }}
                      />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="end"
                      className="w-56 p-1"
                      onMouseEnter={() => holdExportMenu(true)}
                      onMouseLeave={() => holdExportMenu(false)}
                      onCloseAutoFocus={(e) => e.preventDefault()}
                    >
                      <DropdownMenuItem className="flex-col items-start gap-0 py-1.5" onSelect={() => void runExport("filtered")}>
                        <span className="text-sm text-foreground">With filters</span>
                        <span className="text-2xs text-muted-foreground">
                          {activeFilters.length > 0 ? `What the table shows · ${activeFilters.length} ${activeFilters.length === 1 ? "filter" : "filters"}` : "What the table shows now"}
                        </span>
                      </DropdownMenuItem>
                      <DropdownMenuItem className="flex-col items-start gap-0 py-1.5" onSelect={() => void runExport("all")}>
                        <span className="text-sm text-foreground">Without filters</span>
                        <span className="text-2xs text-muted-foreground">Every row, filters ignored</span>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                ),
              ],
            ].map((g) => g.filter(Boolean)).filter((g) => g.length > 0);
            // One grouped strip: related actions read as a set, divided by hairlines between groups.
            return groups.length > 0 ? (
              <GlideTooltipGroup className="k-group" side="top">
                {/* each tool spelled out (and what's chosen while on); the icon under the pointer swells like a dock */}
                <BarNamesContext.Provider value>
                <MagnifyDock className="gap-0.5">
                  {groups.map((g, i) => (
                    <div key={i} className="flex items-center gap-0.5">
                      {i > 0 && <BarDivider className="mx-0.5" />}
                      {g}
                    </div>
                  ))}
                </MagnifyDock>
                </BarNamesContext.Provider>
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
            <AppliedRow
              className="border-t border-border/70"
              onAdd={filterFields.length > 0 ? handleOpenFilter : undefined}
              onClearAll={() => {
                if (activeFilters.length > 0) clearAllFilters();
                if (searchValue && !hideSearch) onSearchChange("");
              }}
            >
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
            </AppliedRow>
          </motion.div>
        )}
      </AnimatePresence>

      {/* The multi-select search's picks, as the same applied row (empty = hidden). */}
      <div ref={setPickSlot} data-tb-picks className="border-t border-border/70 empty:hidden" />

      {/* Upload Dialog */}
      <UploadDialog
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUpload={onUpload}
        accept={uploadAccept}
        title={uploadTitle}
      />

      {/* Clicked outside the table with unsaved edits */}
      <AlertDialog open={awayOpen} onOpenChange={(o) => { if (!o) { awayRef.current = null; setAwayOpen(false); } }}>
        <AlertDialogContent className="max-w-sm" onCloseAutoFocus={(e) => { const go = replayRef.current; replayRef.current = null; if (go) { e.preventDefault(); setTimeout(go, 0); } }}>
          <AlertDialogHeader>
            <AlertDialogTitle>Save your changes?</AlertDialogTitle>
            <AlertDialogDescription>
              You have unsaved edits in this table. Save them before you move on, or discard them.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="sm:justify-between">
            <AlertDialogCancel autoFocus className="border-0 shadow-none">Keep editing</AlertDialogCancel>
            <div className="flex gap-2">
              <AlertDialogCancel onClick={awayDiscard}>Discard</AlertDialogCancel>
              <HoldButton tone="primary" size="default" onConfirm={awaySave}>Save</HoldButton>
            </div>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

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
    </BarAppliedSlot.Provider>
  );
}


/**
 * Search, collapsed: a small "Search" pill until you need it. Click it and the same box widens smoothly into the full
 * field ("Search by Item ID / Product name / SKU") with focus. Esc or leaving it empty folds it back; with a query it
 * stays open so the filter stays visible.
 */
function ToolbarSearch({ value, onChange, hint }: { value: string; onChange: (v: string) => void; hint?: string }) {
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const expanded = focused || !!value;
  const label = hint && hint !== "Search..." ? hint.replace(/(...|…)$/, "") : "Search";
  return (
    <div
      className={cn(
        "relative flex h-[var(--k-control-h)] shrink-0 items-center overflow-hidden rounded-md border-2 border-primary/40 bg-field",
        "transition-[width,background-color,border-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] focus-within:border-primary/50 motion-reduce:transition-none",
        expanded ? "w-72" : "w-[104px] cursor-pointer hover:bg-hover",
      )}
      onClick={() => inputRef.current?.focus()}
      data-toolbar-search
    >
      <Search aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
      <input
        ref={inputRef}
        type="search"
        value={value}
        aria-label={label}
        title={label}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            onChange("");
            (e.target as HTMLInputElement).blur();
          }
        }}
        placeholder={expanded ? label : "Search"}
        className={cn(
          "h-full w-full min-w-0 bg-transparent pl-8 text-xs text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden",
          // collapsed: no room kept for the clear button, so the word "Search" always shows in full
          expanded ? "pr-7" : "cursor-pointer pr-2",
        )}
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => { e.stopPropagation(); onChange(""); inputRef.current?.focus(); }}
          className="absolute right-1.5 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:bg-hover hover:text-foreground"
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}

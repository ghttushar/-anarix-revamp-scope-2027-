// @ts-nocheck -- ported verbatim from the source repo, which uses looser TS settings
import { removeWithUndo } from '@/lib/undo';
import { Fragment, memo, useCallback, useMemo, useRef, useState } from 'react';
import { GroupCell, GroupHint } from './step-product-groups';
import GroupLayer, { type GroupLayerHandle } from './group-layer';
import { createGroup, groupIndex, groupNameIdeas, moveProducts, suggestGroupName } from '../product-groups';
import { type CcDraft, type CcProduct, type ProductGroup } from '../campaign-creator.types';
import {
  BAD, BORDER, ChevronRightIcon, FONT, GOOD,
  StepHeading, TEXT_MUTED, TEXT_PRIMARY,
} from '../campaign-creator-ui';
import { DataTableToolbar } from '@/components/advertising/DataTableToolbar';
import { BarIconButton } from '@/components/bars/BarIconButton';
import { HoldButton } from '@/components/motion/HoldButton';
import { Layers, Trash2, type LucideIcon } from 'lucide-react';
import { AanOutlineIcon } from '@/components/aan/AanOutlineIcon';
import { matchesFilters as passesRules, type FilterGetters, type FilterRule } from '@/lib/tableFilters';
import { Checkbox } from '@/components/ui/checkbox';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { TableEmpty } from '@/components/kit/EmptyState';
import DateRangeSelect, { DEFAULT_RANGE, daysIn, type DateRange } from './date-range';

const LOW_STOCK_BELOW = 200;

// ── Filters: the table toolbar's Filter editor (field · operator · value), one set per table ──────────────

const stockOf = (inventory: number) => (inventory === 0 ? 'Out of stock' : inventory < LOW_STOCK_BELOW ? 'Low stock' : 'In stock');
const PRODUCT_FILTERS: FilterGetters<CcProduct> = {
  Status: (p) => (p.eligible ? 'Eligible' : 'Ineligible'),
  Stock: (p) => stockOf(p.inventory),
  Inventory: (p) => p.inventory,
  'Existing campaign': (p) => (p.hasExistingCampaign ? 'Yes' : 'No'),
  Sales: (p) => p.sales,
  'Ad spend': (p) => p.adSpend,
  'Ad sales': (p) => p.adSales,
  ACOS: (p) => p.acos,
};
const FILTER_FIELDS = Object.keys(PRODUCT_FILTERS);
const SEARCH_HINT = 'Search by title, ASIN or SKU';

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const BoxIcon = () => <svg width={20} height={20} viewBox="0 0 16 16" aria-hidden {...stroke}><path d="M8 1.6l5.6 2.8v6.2L8 13.4 2.4 10.6V4.4zM2.6 4.5L8 7.3l5.4-2.8M8 7.3v6" /></svg>;

/** A table's title over its card: "All Products 16". */
function TableTitle({ title, count }: { title: string; count: number }) {
  return (
    <h2 className="mb-2 flex items-baseline gap-1.5 text-sm font-semibold text-foreground">
      {title} <span className="text-xs font-medium tabular-nums text-muted-foreground">{count.toLocaleString()}</span>
    </h2>
  );
}

// ── Grouping recommendations ──────────────────────────────────────────────────────────────────
// A placeholder for the recommendation engine: suggested groups, each named, with the products that belong in it.
// Taking one adds every one of its products to Added Products and groups them under that name.

const RECOMMENDED_GROUPS: { name: string; match: RegExp }[] = [
  { name: 'Protein powders', match: /protein/i },
  { name: 'Pre & intra workout', match: /bcaa|pre-workout|creatine|electrolyte/i },
  { name: 'Home gym', match: /resistance|dumbbell|yoga|foam roller|kettlebell/i },
  { name: 'Daily wellness', match: /multivitamin|omega|melatonin|collagen|fish oil/i },
];

// ── Table pieces ──────────────────────────────────────────────────────────────────────────────

/** A row's tick: the shared checkbox. Its click stays its own, so it doesn't also fire the row's click. */
function SelectCheck({ checked, disabled, label, onToggle }: { checked: boolean; disabled?: boolean; label: string; onToggle: () => void }) {
  return <Checkbox checked={checked} disabled={disabled} aria-label={label} onClick={(e) => e.stopPropagation()} onCheckedChange={() => onToggle()} />;
}

/** The two columns that stay in view while the rest scroll sideways (`sticky`: the shared table stacks their left offsets). */
const STICKY_CELL = 'sticky z-10 bg-card group-hover:bg-hover';
/** A variation row's sticky cells: opaque, with the row's muted wash layered over the card fill. */
const CHILD_STICKY_CELL = 'sticky z-10 bg-card bg-[linear-gradient(hsl(var(--muted)/0.5),hsl(var(--muted)/0.5))] group-hover:bg-hover group-hover:bg-none';
const NUM_CELL = 'ccd-num text-right text-muted-foreground';

/** Name on the first line; "SKU | ASIN | status" beneath it. Ineligible products say why. */
function ProductCell({ title, color, sku, asin, reason, eligible = true, indent, hideStatus }: {
  title: string; color: string; sku: string; asin: string; eligible?: boolean; reason?: string; indent?: boolean; hideStatus?: boolean;
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, overflow: 'hidden' }}>
      <span style={{ width: indent ? 30 : 36, height: indent ? 30 : 36, borderRadius: 6, background: color, flex: 'none', opacity: indent ? 0.75 : 1 }} />
      <div style={{ minWidth: 0, flex: 1 }}>
        <div title={title} style={{ font: `500 calc(13px + var(--table-bump, 0px))/1.3 ${FONT}`, color: TEXT_PRIMARY, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</div>
        <div className="ccd-num" style={{ font: `400 calc(12px + var(--table-bump, 0px))/1.35 ${FONT}`, color: TEXT_MUTED, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          SKU - {sku} <span style={{ color: 'hsl(var(--input))' }}>|</span> ASIN - {asin} {!(hideStatus && eligible) && <><span style={{ color: 'hsl(var(--input))' }}>|</span>{' '}</>}
          {hideStatus && eligible ? null : eligible ? <span style={{ color: GOOD }}>Eligible</span> : <span style={{ color: BAD }}>{reason ?? 'Ineligible'}</span>}
        </div>
      </div>
    </div>
  );
}

/** Ten columns: the two on the left stay in view while the rest scroll sideways. */
const COLUMNS = [46, 336, 96, 96, 96, 96, 84, 104, 84, 76, 84];
const TABLE_MIN = COLUMNS.reduce((a, b) => a + b, 0);
/** The Added Products table has a Group column after Product. */
const ADDED_COLUMNS = [COLUMNS[0], COLUMNS[1], 190, ...COLUMNS.slice(2)];
const ADDED_MIN = ADDED_COLUMNS.reduce((a, b) => a + b, 0);
/** A column's width, set on its head (the table lays out fixed, so the heads' widths hold). */
const col = (w: number): React.CSSProperties => ({ width: w, minWidth: w });
/**
 * The frame (with the toolbar over it, one card) is a fit frame: the compact table's scroll box runs to the page's line
 * like a primary table and blank rows fill it. No totals, no pagination.
 * `!border-collapse` on the table: Campaign Creator's root CSS separates table borders, which would drop the row lines.
 */
const FRAME = 'overflow-hidden rounded-lg border border-border bg-card [&>[data-table-scroll]]:!max-h-none';
const TABLE_CLASS = '!border-collapse table-fixed';
/** The metric heads, in order, after Product (and Group); widths from COLUMNS. */
const METRIC_HEADS = ['Inventory', 'Sales', 'Ad spend', 'Ad sales', 'ACOS', 'Impressions', 'Clicks', 'CTR', 'Orders'];

function seedOf(text: string): number {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) % 9973;
  return h;
}

/** Impressions, clicks, CTR and orders for a product, from its spend and sales over the chosen range (sample figures, not real data). */
function derive(seed: string, adSpend: number, adSales: number, factor: number) {
  const h = seedOf(seed);
  const cpc = 0.55 + (h % 9) * 0.07;
  const ctr = 0.28 + (h % 11) * 0.045;
  const aov = 26 + (h % 7) * 5;
  const clicks = Math.round((adSpend * factor) / cpc);
  return { clicks, ctr, impressions: Math.round(clicks / (ctr / 100)), orders: Math.round((adSales * factor) / aov) };
}

function compactCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 100_000 ? 0 : 1).replace(/\.0$/, '')}K`;
  return String(n);
}

/** $128.4K style, so five metric columns still leave room for the product name. */
function compactMoney(n: number): string {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(n >= 100_000 ? 0 : 1).replace(/\.0$/, '')}K`;
  return `$${Math.round(n)}`;
}

/** One row of the Added Products table. Memoised, so a change to one row, or to the picker, does not redraw thousands of others. */
const AddedRow = memo(function AddedRow({ product: p, group, checked, factor, onToggle, onOpenGroup, plain }: {
  product: CcProduct; group: ProductGroup | undefined; checked: boolean; factor: number; plain?: boolean;
  onToggle: (id: string) => void; onOpenGroup: (anchor: DOMRect, product: CcProduct) => void;
}) {
  return (
    <TableRow className="group">
      <TableCell className={STICKY_CELL}>
        <SelectCheck checked={checked} label={`Select ${p.title}`} onToggle={() => onToggle(p.id)} />
      </TableCell>
      <TableCell className={`${STICKY_CELL} overflow-hidden`}>
        <ProductCell title={p.title} color={p.thumbnailColor} sku={p.sku} asin={p.asin} eligible={p.eligible} reason={p.ineligibleReason} indent={Boolean(p.parentTitle)} />
      </TableCell>
      {!plain && <TableCell><GroupCell product={p} group={group} onOpen={onOpenGroup} /></TableCell>}
      <Metrics inventory={p.inventory} sales={p.sales} adSpend={p.adSpend} adSales={p.adSales} acos={p.acos} seed={p.asin} factor={factor} />
    </TableRow>
  );
});

function Metrics({ inventory, sales, adSpend, adSales, acos, seed, all = true, factor = 1 }: { inventory: number; sales: number; adSpend: number; adSales: number; acos: number; seed: string; all?: boolean; factor?: number }) {
  const acosColor = acos > 28 ? 'hsl(var(--warning))' : TEXT_MUTED;
  const d = derive(seed, adSpend, adSales, factor);
  return (
    <>
      <TableCell className={NUM_CELL} style={{ color: inventory === 0 ? BAD : inventory < LOW_STOCK_BELOW ? 'hsl(var(--warning))' : TEXT_MUTED }}>{inventory.toLocaleString()}</TableCell>
      {all && <TableCell className={NUM_CELL}>{compactMoney(sales * factor)}</TableCell>}
      {all && <TableCell className={NUM_CELL}>{compactMoney(adSpend * factor)}</TableCell>}
      {all && <TableCell className={NUM_CELL}>{compactMoney(adSales * factor)}</TableCell>}
      <TableCell className={NUM_CELL} style={{ color: acosColor }}>{acos > 0 ? `${acos.toFixed(1)}%` : '—'}</TableCell>
      <TableCell className={NUM_CELL}>{compactCount(d.impressions)}</TableCell>
      <TableCell className={NUM_CELL}>{compactCount(d.clicks)}</TableCell>
      <TableCell className={NUM_CELL}>{d.ctr.toFixed(2)}%</TableCell>
      <TableCell className={NUM_CELL}>{compactCount(d.orders)}</TableCell>
    </>
  );
}

// ── Step ──────────────────────────────────────────────────────────────────────────────────────

/**
 * The product picker: All Products on the left, Added Products on the right.
 * `plain` drops everything about groups (for adding product ads to an existing ad group from Campaign Manager):
 * the left action becomes "Add selections" and there is no Group column, Groups menu or recommended groups.
 */
export default function StepProducts({ draft, products, selectedProducts, onChange, plain = false, heading, days }: {
  draft: CcDraft; products: CcProduct[]; selectedProducts: CcProduct[]; onChange: (patch: Partial<CcDraft>) => void;
  plain?: boolean;
  /** Replaces the step heading (the Add products page has its own page heading): gets the date range control to place. */
  heading?: (dateRange: React.ReactNode) => React.ReactNode;
  /** The page's own date range (in days), when it sits in the page bar: then the step draws no date control. */
  days?: number;
}) {
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<FilterRule[]>([]);
  const [addedSearch, setAddedSearch] = useState('');
  const [addedFilters, setAddedFilters] = useState<FilterRule[]>([]);
  // One range for both tables. The sample figures are per 30 days, so other ranges scale from that.
  const [range, setRange] = useState<DateRange>(DEFAULT_RANGE);
  // The picker and the manager live in their own layer, so opening them does not redraw the table.
  const layerRef = useRef<GroupLayerHandle>(null);
  const [groupFilter, setGroupFilter] = useState<string | null>(null);
  const groupByProduct = useMemo(() => groupIndex(draft.productGroups), [draft.productGroups]);
  const groupById = useMemo(() => new Map(draft.productGroups.map((g) => [g.id, g])), [draft.productGroups]);
  const viewingGroup = groupFilter && groupById.has(groupFilter) ? groupById.get(groupFilter) : null;
  const groupByProductRef = useRef(groupByProduct);
  groupByProductRef.current = groupByProduct;
  const toggleStagedRemove = useCallback((id: string) => setStagedRemove((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; }), []);
  // The ticked rows, the products and the groups as the callback below needs them, without it being rebuilt on every render.
  const stagedRef = useRef<Set<string>>(new Set());
  const productsRef = useRef<CcProduct[]>([]);
  const groupsRef = useRef<ProductGroup[]>([]);
  productsRef.current = selectedProducts;
  groupsRef.current = draft.productGroups;
  // Opened from a row: it groups that row, or every ticked row when that row is one of them.
  const openGroupPicker = useCallback((anchor: DOMRect, product: CcProduct) => {
    const staged = stagedRef.current;
    const ids = staged.has(product.id) ? Array.from(staged) : [product.id];
    const wanted = new Set(ids);
    const chosen = productsRef.current.filter((x) => wanted.has(x.id));
    layerRef.current?.openPicker(anchor, {
      label: ids.length > 1 ? ids.length.toLocaleString() + ' selected products' : product.title,
      currentId: ids.length === 1 ? groupByProductRef.current.get(product.id)?.id ?? null : null,
      suggested: suggestGroupName(chosen, groupsRef.current),
      ideas: groupNameIdeas(chosen, groupsRef.current),
      ids,
      after: ids.length > 1 ? () => setStagedRemove(new Set()) : undefined,
    });
  }, []);
  const factor = (days ?? daysIn(range)) / 30;
  // Ticked in the left table, waiting for "Add Selections".
  const [staged, setStaged] = useState<Set<string>>(new Set());
  // Ticked in the right table, waiting for "Clear".
  const [stagedRemove, setStagedRemove] = useState<Set<string>>(new Set());
  stagedRef.current = stagedRemove;
  // Parents with child products start expanded.
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(products.filter((p) => p.children?.length).map((p) => p.id)));

  const noEligibleAtAll = products.every((p) => !p.eligible);
  const added = new Set(draft.productIds);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (!passesRules(p, filters, PRODUCT_FILTERS)) return false;
      if (!q) return true;
      const own = `${p.title} ${p.asin} ${p.sku}`.toLowerCase().includes(q);
      return own || (p.children ?? []).some((k) => `${k.title} ${k.asin} ${k.sku}`.toLowerCase().includes(q));
    });
  }, [products, search, filters]);

  const shownAdded = useMemo(() => {
    const q = addedSearch.trim().toLowerCase();
    return selectedProducts.filter((p) => passesRules(p, addedFilters, PRODUCT_FILTERS) && (!viewingGroup || groupByProduct.get(p.id)?.id === viewingGroup.id) && (!q || `${p.title} ${p.asin} ${p.sku}`.toLowerCase().includes(q)));
  }, [selectedProducts, addedSearch, addedFilters, viewingGroup, groupByProduct]);

  // Everything in the left list a user can still add: eligible rows, plus the variations of expanded parents, not already added.
  const addableIds = useMemo(
    () => filtered.filter((p) => p.eligible).flatMap((p) => [p.id, ...(p.children ?? []).map((k) => k.id)]).filter((id) => !added.has(id)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filtered, expanded, draft.productIds],
  );
  const listedCount = filtered.reduce((n, p) => n + 1 + (p.children?.length ?? 0), 0);
  const allStaged = addableIds.length > 0 && addableIds.every((id) => staged.has(id));

  function toggleSet(setter: React.Dispatch<React.SetStateAction<Set<string>>>, id: string) {
    setter((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  }
  function toggleExpanded(id: string) { toggleSet(setExpanded, id); }
  // Ticking a parent ticks every variation that can still be added; ticking its last variation ticks the parent too,
  // and unticking any variation unticks the parent.
  function toggleParent(p: CcProduct) {
    const kids = (p.children ?? []).filter((k) => !added.has(k.id)).map((k) => k.id);
    setStaged((prev) => {
      const next = new Set(prev);
      const on = !prev.has(p.id);
      [p.id, ...kids].forEach((id) => (on ? next.add(id) : next.delete(id)));
      return next;
    });
  }
  function toggleChild(p: CcProduct, id: string) {
    const kids = (p.children ?? []).filter((k) => !added.has(k.id)).map((k) => k.id);
    setStaged((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      if (kids.every((k) => next.has(k)) && !added.has(p.id)) next.add(p.id); else next.delete(p.id);
      return next;
    });
  }
  function toggleAdded(id: string) {
    const set = new Set(draft.productIds);
    if (set.has(id)) set.delete(id); else set.add(id);
    onChange({ productIds: Array.from(set) });
    setStaged((prev) => { const n = new Set(prev); n.delete(id); return n; });
  }
  function addStaged() {
    onChange({ productIds: Array.from(new Set([...draft.productIds, ...Array.from(staged)])) });
    setStaged(new Set());
  }
  // Ticked products go straight into a group: pick one or make one, and they are added to the selection with it.
  function addStagedToGroup(anchor: DOMRect) {
    const ids = Array.from(staged);
    if (ids.length === 0) return;
    const wanted = new Set(ids);
    const chosen = products.flatMap((x) => [x, ...(x.children ?? [])]).filter((x) => wanted.has(x.id));
    layerRef.current?.openPicker(anchor, {
      label: ids.length === 1 && chosen[0] ? chosen[0].title : ids.length.toLocaleString() + ' selected products',
      currentId: null,
      suggested: suggestGroupName(chosen, draft.productGroups),
      ideas: groupNameIdeas(chosen, draft.productGroups),
      ids,
      after: addStaged,
    });
  }
  function clearAdded() {
    const drop = stagedRemove.size > 0 ? stagedRemove : new Set(draft.productIds);
    const before = draft.productIds;
    // Reversible, so no confirm — just an Undo that puts every product back where it was (§23).
    removeWithUndo({
      label: `${drop.size.toLocaleString()} product${drop.size === 1 ? '' : 's'} removed from the plan`,
      remove: () => {
        onChange({ productIds: before.filter((id) => !drop.has(id)) });
        setStagedRemove(new Set());
      },
      restore: () => onChange({ productIds: before }),
      restoredLabel: 'Products back in the plan',
    });
  }

  // Each recommended group with the eligible products (and their variations) that fit it; groups with none are left out.
  // Taking one adds them all and puts them in a group of that name; an existing group of that name takes them instead
  // of a second one being made.
  const recommendations = useMemo(() => {
    const all = products.flatMap((p) => [p, ...(p.children ?? []).map((k) => ({ ...p, ...k }))]).filter((p) => p.eligible);
    return RECOMMENDED_GROUPS.map((g) => {
      const fit = all.filter((p) => g.match.test(p.title));
      return { name: g.name, ids: fit.map((p) => p.id), names: fit.map((p) => p.title), colors: Array.from(new Set(fit.map((p) => p.thumbnailColor))) };
    }).filter((g) => g.ids.length > 0);
  }, [products]);
  const groupNamed = (name: string) => draft.productGroups.find((g) => g.name.toLowerCase() === name.toLowerCase());
  const isApplied = (r: { name: string; ids: string[] }) => r.ids.every((id) => added.has(id) && groupNamed(r.name)?.productIds.includes(id));
  const suggestions = recommendations.map((r) => ({ ...r, applied: isApplied(r) }));
  function applyRecommendation(r: { name: string; ids: string[] }) {
    const productIds = Array.from(new Set([...draft.productIds, ...r.ids]));
    const existing = groupNamed(r.name);
    const productGroups = existing
      ? moveProducts(draft.productGroups, r.ids, existing.id)
      : createGroup({ ...draft, productIds }, r.name, r.ids).groups;
    onChange({ productIds, productGroups });
    setStaged((prev) => { const n = new Set(prev); r.ids.forEach((id) => n.delete(id)); return n; });
  }

  const allAddedStaged = shownAdded.length > 0 && shownAdded.every((p) => stagedRemove.has(p.id));

  // The left toolbar's primary button: the group picker opens from it.
  const leftRef = useRef<HTMLDivElement>(null);
  const primaryRect = () => leftRef.current?.querySelector('[data-tb-primary]')?.getBoundingClientRect() ?? new DOMRect(0, 0, 0, 0);
  const leftDirty = search.trim() !== '' || filters.length > 0;

  return (
    <div>
      {heading ? heading(days !== undefined ? null : <DateRangeSelect value={range} onChange={setRange} />) : <StepHeading title="Choose products to promote" aside={<DateRangeSelect value={range} onChange={setRange} />} />}

      <div className="ccd-product-stage">
      <div data-table-align className="ccd-product-grid">
        {/* All products: title, then the shared table toolbar and the compact table as one card. */}
        <div ref={leftRef} className="min-w-0">
          <TableTitle title="All Products" count={listedCount} />
          <DataTableToolbar
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder={SEARCH_HINT}
            filterFields={FILTER_FIELDS}
            activeFilters={filters}
            onFiltersChange={setFilters}
            primaryAction={plain ? {
              label: `Add selections${staged.size > 0 ? ` (${staged.size})` : ''}`,
              onClick: addStaged,
              disabled: staged.size === 0,
              hint: 'Tick products to add them',
              write: true,
              placement: 'end',
            } : {
              label: `Add to a group${staged.size > 0 ? ` (${staged.size})` : ''}`,
              onClick: () => addStagedToGroup(primaryRect()),
              disabled: staged.size === 0,
              hint: 'Tick products to add them',
              write: true,
            }}
            tools={!plain && (
              <BarIconButton
                icon={AanOutlineIcon as unknown as LucideIcon} label="Recommended groups" name="Suggested" badge={suggestions.length || undefined}
                hint="Ready-made groups of your products" disabled={suggestions.length === 0}
                onClick={(e) => layerRef.current?.openRecommendations(e.currentTarget.getBoundingClientRect())}
              />
            )}
          />
          <div data-table-frame data-table-fit className={FRAME}>
            <Table variant="compact" className={TABLE_CLASS} style={{ minWidth: TABLE_MIN }}>
              <TableHeader>
                <TableRow className="bg-card hover:bg-card">
                  <TableHead className="sticky" style={col(COLUMNS[0])}>
                    <SelectCheck
                      checked={allStaged} disabled={addableIds.length === 0} label="Select all products on this list"
                      onToggle={() => setStaged(allStaged ? new Set() : new Set(addableIds))}
                    />
                  </TableHead>
                  <TableHead className="sticky" style={col(COLUMNS[1])}>Product</TableHead>
                  {METRIC_HEADS.map((h, i) => <TableHead key={h} className="text-right" style={col(COLUMNS[i + 2])}>{h}</TableHead>)}
                </TableRow>
              </TableHeader>
              <TableBody
                empty={noEligibleAtAll ? (
                  <TableEmpty colSpan={11} title="No eligible products found" tip="There are currently no products available for Sponsored Products campaign creation." />
                ) : (
                  <TableEmpty
                    colSpan={11} kind={search.trim() ? 'no-results' : 'filtered'}
                    title={search.trim() ? `No products match “${search.trim()}” with these filters.` : 'No products match these filters.'}
                    action={leftDirty ? { label: 'Clear search and filters', onClick: () => { setSearch(''); setFilters([]); } } : undefined}
                  />
                )}
              >
                {!noEligibleAtAll && filtered.map((p) => {
                  const kids = p.children ?? [];
                  const isOpen = kids.length > 0 && expanded.has(p.id);
                  const isAdded = added.has(p.id);
                  const canAdd = p.eligible && !isAdded;
                  return (
                    <Fragment key={p.id}>
                      <TableRow className="group" onClick={() => canAdd && toggleParent(p)} style={{ cursor: canAdd ? 'pointer' : 'default', opacity: p.eligible && !isAdded ? 1 : 0.6 }}>
                        <TableCell className={STICKY_CELL}>
                          <SelectCheck checked={!isAdded && staged.has(p.id)} disabled={!canAdd} label={`Select ${p.title}`} onToggle={() => toggleParent(p)} />
                        </TableCell>
                        <TableCell className={`${STICKY_CELL} overflow-hidden`}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, overflow: 'hidden' }}>
                            {kids.length > 0 ? (
                              <button
                                type="button" aria-expanded={isOpen} aria-label={isOpen ? 'Hide variations' : 'Show variations'}
                                onClick={(e) => { e.stopPropagation(); toggleExpanded(p.id); }}
                                style={{ width: 22, height: 22, padding: 0, border: 'none', background: 'none', borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flex: 'none', transform: isOpen ? 'rotate(90deg)' : 'none', transition: 'transform 140ms ease-out' }}
                              ><ChevronRightIcon size={12} color={TEXT_MUTED} /></button>
                            ) : <span style={{ width: 22, flex: 'none' }} />}
                            <ProductCell title={p.title} color={p.thumbnailColor} sku={p.sku} asin={p.asin} eligible={p.eligible} reason={p.ineligibleReason} />
                          </div>
                        </TableCell>
                        <Metrics inventory={p.inventory} sales={p.sales} adSpend={p.adSpend} adSales={p.adSales} acos={p.acos} seed={p.asin} factor={factor} />
                      </TableRow>
                      {isOpen && kids.map((k) => {
                        const kAdded = added.has(k.id);
                        const kCanAdd = p.eligible && !kAdded;
                        return (
                          <TableRow key={k.id} className="group bg-muted/50" onClick={() => kCanAdd && toggleChild(p, k.id)} style={{ cursor: kCanAdd ? 'pointer' : 'default', opacity: kAdded ? 0.6 : 1 }}>
                            <TableCell className={CHILD_STICKY_CELL}>
                              <SelectCheck checked={!kAdded && staged.has(k.id)} disabled={!kCanAdd} label={`Select ${k.title}`} onToggle={() => toggleChild(p, k.id)} />
                            </TableCell>
                            {/* Indented one step under the parent's picture, with a connector from it. */}
                            <TableCell className={`${CHILD_STICKY_CELL} overflow-hidden`} style={{ paddingLeft: 72 }}>
                              <span aria-hidden style={{ position: 'absolute', left: 57, top: 0, bottom: '50%', width: 11, borderLeft: `1.5px solid ${BORDER}`, borderBottom: `1.5px solid ${BORDER}`, borderBottomLeftRadius: 6 }} />
                              <ProductCell title={k.title} color={p.thumbnailColor} sku={k.sku} asin={k.asin} indent />
                            </TableCell>
                            <Metrics inventory={k.inventory} sales={Math.round(k.adSales * 3.1)} adSpend={k.adSpend} adSales={k.adSales} acos={k.acos} seed={k.asin} factor={factor} />
                          </TableRow>
                        );
                      })}
                    </Fragment>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </div>

        {/* Added products */}
        <div className="min-w-0">
          <TableTitle title="Added Products" count={selectedProducts.length} />
          {viewingGroup && (
            <div className="ccd-gf" role="status">
              Showing the {viewingGroup.productIds.length.toLocaleString()} {viewingGroup.productIds.length === 1 ? 'product' : 'products'} in <strong>{viewingGroup.name}</strong>
              <button type="button" onClick={() => setGroupFilter(null)}>Show all</button>
            </div>
          )}
          {!plain && draft.productGroups.length === 0 && <GroupHint products={selectedProducts.length} />}
          <DataTableToolbar
            searchValue={addedSearch}
            onSearchChange={setAddedSearch}
            searchPlaceholder={SEARCH_HINT}
            filterFields={FILTER_FIELDS}
            activeFilters={addedFilters}
            onFiltersChange={setAddedFilters}
            selection={{
              count: stagedRemove.size,
              onClear: () => setStagedRemove(new Set()),
              actions: (
                <HoldButton onConfirm={clearAdded} aria-label="Hold to remove the ticked products">
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </HoldButton>
              ),
            }}
            tools={(
              <>
                {!plain && (
                  <BarIconButton
                    icon={Layers} label="Groups" name="Groups" badge={draft.productGroups.length || undefined}
                    hint="Rename, merge or remove groups" disabled={draft.productGroups.length === 0}
                    onClick={(e) => layerRef.current?.openManager(e.currentTarget.getBoundingClientRect())}
                  />
                )}
                <BarIconButton
                  icon={Trash2} label="Remove every added product" name="Clear all" tone="danger"
                  disabled={selectedProducts.length === 0} onClick={clearAdded}
                />
              </>
            )}
          />
          <div data-table-frame data-table-fit className={FRAME}>
            <Table variant="compact" className={TABLE_CLASS} style={{ minWidth: plain ? TABLE_MIN : ADDED_MIN }}>
              <TableHeader>
                <TableRow className="bg-card hover:bg-card">
                  <TableHead className="sticky" style={col(COLUMNS[0])}>
                    <SelectCheck
                      checked={allAddedStaged} disabled={shownAdded.length === 0} label="Select all added products"
                      onToggle={() => setStagedRemove(allAddedStaged ? new Set() : new Set(shownAdded.map((p) => p.id)))}
                    />
                  </TableHead>
                  <TableHead className="sticky" style={col(COLUMNS[1])}>Product</TableHead>
                  {!plain && <TableHead style={col(ADDED_COLUMNS[2])}>Group</TableHead>}
                  {METRIC_HEADS.map((h, i) => <TableHead key={h} className="text-right" style={col(COLUMNS[i + 2])}>{h}</TableHead>)}
                </TableRow>
              </TableHeader>
              <TableBody
                empty={selectedProducts.length === 0 ? (
                  <TableEmpty
                    colSpan={plain ? 11 : 12} icon={<BoxIcon />} title="There isn't any product added in the list."
                    tip={plain ? 'Tick products in All Products, then Add selections.' : 'Tick products in All Products, then Add to a group.'}
                  />
                ) : (
                  <TableEmpty colSpan={plain ? 11 : 12} kind="filtered" title="No added products match these filters." />
                )}
              >
                {shownAdded.map((p) => (
                  <AddedRow key={p.id} product={p} group={groupByProduct.get(p.id)} checked={stagedRemove.has(p.id)} factor={factor} onToggle={toggleStagedRemove} onOpenGroup={openGroupPicker} plain={plain} />
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
      </div>

      {!plain && <GroupLayer
        ref={layerRef} draft={draft} onChange={onChange} viewingId={viewingGroup ? viewingGroup.id : null} onView={setGroupFilter}
        recommendations={suggestions} onApplyRecommendation={applyRecommendation}
      />}
    </div>
  );
}

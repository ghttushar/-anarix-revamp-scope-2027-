import { ProductThumb } from "@/components/kit/ProductThumb";
import { AnimatePresence } from "framer-motion";
import { OrderCostRow } from "@/components/cogs/OrderCostRow";
import { ProductDetails } from "./ProductDetails";
import React, { Fragment, useState } from "react";
import { ExternalLink, TrendingUp, ChevronRight } from "lucide-react";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableTotalsRow, TableFooter } from "@/components/ui/table";
import { DeltaBadge } from "@/components/ui/delta-badge";
import { getDelta } from "@/lib/utils/deltaGenerator";
import { ProfitabilityProduct, ProfitabilityOrder } from "@/types/profitability";
import { cn } from "@/lib/utils";
import { useCurrency } from "@/contexts/CurrencyContext";
import { Badge } from "@/components/ui/badge";
import { TablePagination } from "@/components/tables/TablePagination";
import { SortableTableHead, sortData, usePinning } from "@/components/tables/SortableTableHead";

interface ProductsPnLTableProps {
  products: ProfitabilityProduct[];
  orders?: ProfitabilityOrder[];
  mode?: "products" | "orders";
  visibleColumns?: string[];
  showDeltas?: boolean;
  /** Fix the table at this many rows tall (more scroll inside). Default: the page rule (10 beside a chart, else 25). */
  rows?: number;
  /** The page's Compare (Dashboard page bar): when on, every figure shows its change and "vs <compared value>".
   *  Left out (P&L), totals always show their change and rows follow `showDeltas`. */
  compare?: string;
  onCogsClick?: (product: ProfitabilityProduct) => void;
  /** Orders mode: the COGS cell opens where each unit's cost came from. */
  onOrderCogsClick?: (order: ProfitabilityOrder) => void;
  onTrendsClick?: (product: ProfitabilityProduct) => void;
  onMoreClick?: (product: ProfitabilityProduct) => void;
}

const formatNumber = (value: number) => new Intl.NumberFormat("en-US").format(value);

const STATUS_STYLES: Record<string, string> = {
  delivered: "bg-success/10 text-success border-success/30",
  shipped: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
  processing: "bg-warning/10 text-warning border-warning/30",
  cancelled: "bg-destructive/10 text-destructive border-destructive/30",
  returned: "bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20",
};

/** Column groups wear the Profitability moods (profit-kit.css): sales lilac, refunds rose, costs peach, profit mint. */
const COL_TONE: Record<string, string> = {
  units: "pf-tone-lilac", gmv: "pf-tone-lilac", authSales: "pf-tone-lilac",
  refundUnits: "pf-tone-plum", cancelledUnits: "pf-tone-plum", refundSales: "pf-tone-plum", cancelledSales: "pf-tone-plum",
  adSpend: "pf-tone-peach", commissionProduct: "pf-tone-peach", commissionShipping: "pf-tone-peach",
  wfsFulfillmentFee: "pf-tone-peach", shippingFees: "pf-tone-peach", cogs: "pf-tone-peach", additionalFee: "pf-tone-peach",
  netProfit: "pf-tone-teal",
};
const headTone = (id: string) => (COL_TONE[id] ? cn(COL_TONE[id], "pf-head") : undefined);
/** Net profit reads as gain or loss; every other figure stays neutral. */
const figTone = (id: string, v: number) => (id === "netProfit" ? (v < 0 ? "text-destructive font-semibold" : "text-success font-semibold") : "text-foreground");

export function ProductsPnLTable({ products, orders = [], mode = "products", visibleColumns, showDeltas = false, rows, compare, onCogsClick, onOrderCogsClick, onTrendsClick, onMoreClick }: ProductsPnLTableProps) {
  const { formatCurrency } = useCurrency();
  const [expandedOrders, setExpandedOrders] = useState<Set<string>>(new Set());
  // An order's COGS unfolds its cost breakdown under the order (no popup).
  const [costOrders, setCostOrders] = useState<Set<string>>(new Set());
  const toggleCost = (id: string) => setCostOrders((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [sortField, setSortField] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");

  const handleSort = (field: string) => {
    if (sortField === field) {
      if (sortDirection === "desc") { setSortField(null); setSortDirection("asc"); }
      else setSortDirection("desc");
    } else { setSortField(field); setSortDirection("asc"); }
  };

  const ALL_COLUMNS = [
    { id: "units", label: "Units", getValue: (p: ProfitabilityProduct) => formatNumber(p.units), isUnit: true },
    { id: "refundUnits", label: "Refund Units", getValue: (p: ProfitabilityProduct) => formatNumber(p.refundUnits), isUnit: true },
    { id: "cancelledUnits", label: "Cancelled Units", getValue: (p: ProfitabilityProduct) => formatNumber(p.cancelledUnits), isUnit: true },
    { id: "gmv", label: "GMV", getValue: (p: ProfitabilityProduct) => formatCurrency(p.gmv), isUnit: false },
    { id: "authSales", label: "Auth Sales", getValue: (p: ProfitabilityProduct) => formatCurrency(p.authSales), isUnit: false },
    { id: "refundSales", label: "Refund Sales", getValue: (p: ProfitabilityProduct) => formatCurrency(p.refundSales), isUnit: false },
    { id: "cancelledSales", label: "Cancelled Sales", getValue: (p: ProfitabilityProduct) => formatCurrency(p.cancelledSales), isUnit: false },
    { id: "adSpend", label: "Ad Spend", getValue: (p: ProfitabilityProduct) => formatCurrency(p.adSpend), isUnit: false },
    { id: "commissionProduct", label: "Comm. Product", getValue: (p: ProfitabilityProduct) => formatCurrency(p.commissionProduct), isUnit: false },
    { id: "commissionShipping", label: "Comm. Shipping", getValue: (p: ProfitabilityProduct) => formatCurrency(p.commissionShipping), isUnit: false },
    { id: "wfsFulfillmentFee", label: "WFS Fee", getValue: (p: ProfitabilityProduct) => formatCurrency(p.wfsFulfillmentFee), isUnit: false },
    { id: "shippingFees", label: "Shipping Fees", getValue: (p: ProfitabilityProduct) => formatCurrency(p.shippingFees), isUnit: false },
    { id: "cogs", label: "COGS", getValue: (p: ProfitabilityProduct) => formatCurrency(p.cogs), isUnit: false },
    { id: "netProfit", label: "Net Profit", getValue: (p: ProfitabilityProduct) => formatCurrency(p.netProfit), isUnit: false },
    { id: "additionalFee", label: "Additional Fee", getValue: (p: ProfitabilityProduct) => formatCurrency(p.additionalFee), isUnit: false },
  ];

  // in the order the Columns menu set (drag to reorder)
  const cols = visibleColumns ? visibleColumns.map((id) => ALL_COLUMNS.find((c) => c.id === id)).filter((c): c is (typeof ALL_COLUMNS)[number] => !!c) : ALL_COLUMNS;

  const PINNABLE_FIELDS = cols.map(c => c.id);
  const FIXED_OFFSET = 280;
  const { pinnedColumns, handlePinToggle, ps, pc } = usePinning(PINNABLE_FIELDS, FIXED_OFFSET);

  const sp = { sortField, sortDirection, onSort: handleSort, pinnedColumns, onPinToggle: handlePinToggle };

  const toggleOrderExpand = (orderId: string) => {
    setExpandedOrders((prev) => {
      const next = new Set(prev);
      if (next.has(orderId)) next.delete(orderId);
      else next.add(orderId);
      return next;
    });
  };

  const comparing = !!compare && compare !== "off";
  const deltasOn = showDeltas || comparing;
  /** Under a figure: its change, and with Compare on the compared value ("vs $1,204.10"). Mock deltas are seeded by
   *  the compare mode too, so switching the compare changes the numbers. */
  const Cmp = ({ id, metric, value, isUnit, force }: { id: string; metric: string; value: number; isUnit?: boolean; force?: boolean }) => {
    if (!deltasOn && !force) return null;
    const d = getDelta(comparing ? `${compare}:${id}` : id, metric);
    const prev = value / (1 + d / 100);
    return (
      <>
        {comparing && (
          // Same as the KPI cards: a small "vs", the compared value a size up in darker ink.
          <span className="whitespace-nowrap text-xs leading-tight tabular-nums">
            <span className="text-2xs text-muted-foreground">vs </span>
            <span className="font-medium text-foreground/75">{isUnit ? formatNumber(Math.round(prev)) : formatCurrency(prev)}</span>
          </span>
        )}
        <DeltaBadge value={d} />
      </>
    );
  };

  const TotalCell = ({ value, metric, raw, isUnit }: { value: string; metric: string; raw: number; isUnit?: boolean }) => (
    <div className="flex flex-col items-end">
      <span className="text-foreground">{value}</span>
      <Cmp id="total" metric={metric} value={raw} isUnit={isUnit} force={compare === undefined} />
    </div>
  );

  // Parent/Child expand state for category rows
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const toggleCategory = (key: string) => {
    setExpandedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  // Derive a category key + ASIN from the first 3 words of the product name
  const getCategoryKey = (p: ProfitabilityProduct) =>
    p.name.split(" ").slice(0, 3).join(" ");

  // Products mode — grouped parent/child
  if (mode === "products") {
    const sortedProducts = sortData(products, sortField, sortDirection);

    // Parent / child families: a fixed, uneven pattern so some parents have 5 children and some none (a product sold on
    // its own). Families are cut from the unsorted list so they don't reshuffle on sort; sorting orders the children and
    // puts each family where its best-ranked child sits.
    const rank = new Map(sortedProducts.map((p, i) => [p.id, i]));
    const families: { items: ProfitabilityProduct[]; standalone: boolean }[] = [];
    for (let i = 0, f = 0; i < products.length; f++) {
      const kids = CHILD_PATTERN[f % CHILD_PATTERN.length];
      const take = Math.max(kids, 1);
      families.push({ items: products.slice(i, i + take), standalone: kids === 0 });
      i += take;
    }
    families.forEach((fam) => fam.items.sort((a, b) => rank.get(a.id)! - rank.get(b.id)!));
    families.sort((a, b) => rank.get(a.items[0].id)! - rank.get(b.items[0].id)!);
    const grouped = new Map<string, { items: ProfitabilityProduct[]; standalone: boolean }>();
    families.forEach((fam) => {
      let k = fam.standalone ? fam.items[0].name : getCategoryKey(fam.items[0]);
      while (grouped.has(k)) k += " ";
      grouped.set(k, fam);
    });

    // Build a stable list of categories for pagination at the category level
    const categories = Array.from(grouped.entries()).map(([key, { items, standalone }]) => {
      // Aggregate metrics across children for the parent row
      const agg = items.reduce((acc, p) => {
        ALL_COLUMNS.forEach((col) => {
          (acc as any)[col.id] = ((acc as any)[col.id] || 0) + ((p as any)[col.id] || 0);
        });
        return acc;
      }, {} as Record<string, number>);
      // Parent ASIN: prefix from first child's itemId
      const parentAsin = items[0]?.itemId?.replace(/-\d+$/, "") ?? key;
      return { key, parentAsin, items, agg, image: items[0]?.image, standalone };
    });

    const paginatedCategories = categories.slice((currentPage - 1) * pageSize, currentPage * pageSize);

    const totals = products.reduce((acc, p) => {
      ALL_COLUMNS.forEach((col) => {
        const key = col.id as keyof typeof acc;
        acc[key] = (acc[key] || 0) + ((p as any)[col.id] || 0);
      });
      return acc;
    }, {} as Record<string, number>);

    return (
      <div data-table-frame data-table-rows={rows} className="rounded-lg border border-border bg-card">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-card hover:bg-card">
                <SortableTableHead field="name" {...sp} isFixed className="sticky left-0 z-20 bg-card w-[420px] min-w-[420px] max-w-[420px] border-r border-border">Product / Category</SortableTableHead>
                {cols.map((col) => (
                  <SortableTableHead key={col.id} field={col.id} {...sp} className={cn("text-right", pc(col.id, true), headTone(col.id))} style={ps(col.id)} align="right">{col.label}</SortableTableHead>
                ))}
                <TableHead data-info-col className="text-center w-[90px] whitespace-nowrap">More Info</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedCategories.map((cat) => {
                const isExpanded = expandedCategories.has(cat.key);
                const childCount = cat.standalone ? 0 : cat.items.length;
                return (
                  <Fragment key={cat.key}>
                    {/* Parent / category row */}
                    <TableRow
                      key={`cat-${cat.key}`}
                      className={cn("hover:bg-hover group", !cat.standalone && "cursor-pointer")}
                      onClick={(e) => {
                        const isTablet = typeof document !== "undefined" && document.documentElement.getAttribute("data-view") === "tablet";
                        if (cat.standalone) return;
                        if (isTablet && !(e.target as HTMLElement).closest("[data-cat-toggle]")) return;
                        toggleCategory(cat.key);
                      }}
                    >
                      <TableCell className="sticky left-0 z-10 bg-card group-hover:bg-hover transition-colors border-r border-border/20">
                        <div className="flex w-[388px] max-w-full items-center gap-3">
                          {cat.standalone ? <span aria-hidden className="-ml-1 h-6 w-6 flex-shrink-0" /> : <button
                            type="button"
                            data-cat-toggle
                            onClick={(e) => { e.stopPropagation(); toggleCategory(cat.key); }}
                            className="-ml-1 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-hover hover:text-foreground"
                            aria-label={isExpanded ? "Collapse category" : "Expand category"}
                          >
                            <ChevronRight className={cn("h-4 w-4 transition-transform duration-200 ease-out", isExpanded && "rotate-90")} />
                          </button>}
                          {cat.image && (
                            <img src={cat.image} alt={cat.key} className="h-9 w-9 flex-shrink-0 rounded-md object-cover" />
                          )}
                          <div className="flex flex-col min-w-0">
                            <span className="font-medium text-foreground line-clamp-1">{cat.key}</span>
                            <div className="flex items-center gap-1.5 text-2xs text-muted-foreground">
                              <span className="font-medium">{cat.parentAsin}</span>
                              <span>·</span>
                              <span>{cat.standalone ? "No child products" : `${childCount} ${childCount === 1 ? "product" : "products"}`}</span>
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      {cols.map((col) => {
                        const val = (cat.agg as any)[col.id] || 0;
                        return (
                          <TableCell key={col.id} className={cn("text-right", pc(col.id))} style={ps(col.id)}>
                            <div className="flex flex-col items-end">
                              <span className={cn("font-medium", figTone(col.id, val))}>
                                {col.isUnit ? formatNumber(val) : formatCurrency(val)}
                              </span>
                              <Cmp id={`cat-${cat.key}`} metric={col.id} value={val} isUnit={col.isUnit} />
                            </div>
                          </TableCell>
                        );
                      })}
                      <TableCell data-info-col className="text-center">
                        {/* The parent row stands for its product when it has just one: More opens that product's breakdown. */}
                        {onMoreClick && cat.items.length === 1 && (
                          <button onClick={(e) => { e.stopPropagation(); onMoreClick(cat.items[0]); }} className="text-xs text-primary-text hover:underline cursor-pointer">More</button>
                        )}
                      </TableCell>
                    </TableRow>

                    {/* Child rows */}
                    {isExpanded && !cat.standalone && cat.items.map((product, ci) => (
                      <TableRow key={product.id} className="tree-child bg-card hover:bg-hover group" style={{ "--tree-i": ci } as React.CSSProperties}>
                        <TableCell className="sticky left-0 z-10 bg-card group-hover:bg-hover transition-colors border-r border-border/20">
                          {/* Indented to the parent's name, with a tree line down from the centre of the parent's picture. */}
                          <div className="relative flex w-[388px] max-w-full items-center gap-3 pl-20">
                            <TreeLine last={ci === cat.items.length - 1} />
                            <ProductThumb src={product.image} className="h-7 w-7 shrink-0 rounded" info={{ name: product.name, sku: product.sku, itemId: product.itemId, price: product.price }} />
                            <ProductDetails
                              product={product}
                              actions={(onCogsClick || onTrendsClick) && <>
                                {onCogsClick && (
                                  <button onClick={(e) => { e.stopPropagation(); onCogsClick(product); }} className="text-2xs text-primary-text hover:underline flex items-center gap-0.5 cursor-pointer">
                                    <ExternalLink className="h-2.5 w-2.5" />Edit COGS
                                  </button>
                                )}
                                {onTrendsClick && (
                                  <button onClick={(e) => { e.stopPropagation(); onTrendsClick(product); }} className="text-2xs text-primary-text underline decoration-primary/50 underline-offset-2 hover:decoration-primary flex items-center gap-0.5 cursor-pointer">
                                    <TrendingUp className="h-2.5 w-2.5" />Trends
                                  </button>
                                )}
                              </>}
                            />
                          </div>
                        </TableCell>
                        {cols.map((col) => (
                          <TableCell key={col.id} className={cn("text-right", pc(col.id))} style={ps(col.id)}>
                            <div className="flex flex-col items-end">
                              <span className={figTone(col.id, (product as any)[col.id] ?? 0)}>{col.getValue(product)}</span>
                              <Cmp id={product.id} metric={col.id} value={(product as any)[col.id] ?? 0} isUnit={col.isUnit} />
                            </div>
                          </TableCell>
                        ))}
                        <TableCell data-info-col className="text-center">
                          {onMoreClick ? (
                            <button onClick={(e) => { e.stopPropagation(); onMoreClick(product); }} className="text-xs text-primary-text hover:underline cursor-pointer">More</button>
                          ) : (
                            <span className="text-xs text-muted-foreground">-</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </Fragment>
                );
              })}

            </TableBody>
            <TableFooter data-totals-foot>
                <TableTotalsRow>
                  <TableCell className="sticky left-0 z-10 bg-card border-r border-border/20">Total ({products.length} products · {categories.length} categories)</TableCell>
                  {cols.map((col) => {
                    const val = totals[col.id] || 0;
                    return (
                      <TableCell key={col.id} className={cn("text-right", pc(col.id))} style={ps(col.id)}>
                        <TotalCell value={col.isUnit ? formatNumber(val) : formatCurrency(val)} metric={col.id} raw={val} isUnit={col.isUnit} />
                      </TableCell>
                    );
                  })}
                  <TableCell data-info-col />
                </TableTotalsRow>
            </TableFooter>
          </Table>
        </div>
        <TablePagination
          page={currentPage}
          pageSize={pageSize}
          totalItems={categories.length}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
        />
      </div>
    );
  }

  const sortedOrders = sortData(orders, sortField, sortDirection);
  const paginatedOrders = sortedOrders.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const orderTotals = orders.reduce(
    (acc, o) => {
      acc.units += o.units; acc.refundUnits += o.refundUnits; acc.cancelledUnits += o.cancelledUnits;
      acc.gmv += o.gmv; acc.authSales += o.authSales; acc.refundSales += o.refundSales;
      acc.cancelledSales += o.cancelledSales; acc.adSpend += o.adSpend; acc.commissionProduct += o.commissionProduct;
      acc.commissionShipping += o.commissionShipping; acc.wfsFulfillmentFee += o.wfsFulfillmentFee;
      acc.shippingFees += o.shippingFees; acc.cogs += o.cogs; acc.netProfit += o.netProfit; acc.additionalFee += o.additionalFee;
      return acc;
    },
    { units: 0, refundUnits: 0, cancelledUnits: 0, gmv: 0, authSales: 0, refundSales: 0, cancelledSales: 0, adSpend: 0, commissionProduct: 0, commissionShipping: 0, wfsFulfillmentFee: 0, shippingFees: 0, cogs: 0, netProfit: 0, additionalFee: 0 }
  );

  const getOrderColumnValue = (order: ProfitabilityOrder, colId: string) => {
    const val = (order as any)[colId];
    if (val === undefined) return "-";
    const colDef = ALL_COLUMNS.find((c) => c.id === colId);
    if (colDef?.isUnit) return formatNumber(val);
    return formatCurrency(val);
  };

  return (
    <div data-table-frame data-table-rows={rows} className="rounded-lg border border-border bg-card">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-card hover:bg-card">
              <SortableTableHead field="orderId" {...sp} isFixed className="sticky left-0 z-20 bg-card w-[380px] min-w-[380px] max-w-[380px] border-r border-border">Order Details</SortableTableHead>
              {cols.map((col) => (
                <SortableTableHead key={col.id} field={col.id} {...sp} className={cn("text-right", pc(col.id, true), headTone(col.id))} style={ps(col.id)} align="right">{col.label}</SortableTableHead>
              ))}
              <TableHead data-info-col className="text-center w-[90px] whitespace-nowrap">More Info</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedOrders.map((order) => {
              const isExpanded = expandedOrders.has(order.id);
              return (
                <Fragment key={order.id}>
                  <TableRow
                    key={order.id}
                    className="hover:bg-hover group cursor-pointer"
                    onClick={(e) => {
                      // On tablet, require explicit chevron tap so finger
                      // scrolling on the row doesn't toggle expand.
                      const isTablet = typeof document !== "undefined" && document.documentElement.getAttribute("data-view") === "tablet";
                      if (isTablet && !(e.target as HTMLElement).closest("[data-row-toggle]")) return;
                      toggleOrderExpand(order.id);
                    }}
                  >
                    <TableCell className="sticky left-0 z-10 bg-card group-hover:bg-hover transition-colors border-r border-border/20">
                      <div className="flex w-[348px] max-w-full items-center gap-3">
                        <button
                          type="button"
                          data-row-toggle
                          onClick={(e) => { e.stopPropagation(); toggleOrderExpand(order.id); }}
                          className="-ml-1 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-hover hover:text-foreground"
                          aria-label={isExpanded ? "Collapse order" : "Expand order"}
                        >
                          <ChevronRight className={cn("h-4 w-4 transition-transform duration-200 ease-out", isExpanded && "rotate-90")} />
                        </button>
                        <div className="flex flex-col min-w-0">
                          <span className="font-medium text-foreground">{order.orderId}</span>
                          <div className="flex items-center gap-1.5 text-2xs text-muted-foreground">
                            <span>{order.flag} {order.country}</span>
                            <span>·</span>
                            <span>{order.date}</span>
                            <span>·</span>
                            <span>{order.time}</span>
                          </div>
                          <div className="flex items-center gap-2 mt-0.5">
                            <Badge variant="outline" className={cn("text-2xs px-1.5 py-0 h-4 capitalize", STATUS_STYLES[order.status])}>
                              {order.status}
                            </Badge>
                            <span className="text-xs font-medium text-foreground">{formatCurrency(order.price)}</span>
                            <span className="text-2xs text-muted-foreground">{order.products.length} item{order.products.length !== 1 ? "s" : ""}</span>
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    {cols.map((col) => (
                      <TableCell key={col.id} className={cn("text-right", pc(col.id))} style={ps(col.id)}>
                        <div className="flex flex-col items-end">
                          {col.id === "cogs" ? (
                            <button
                              type="button"
                              title="Where this order's cost came from"
                              aria-expanded={costOrders.has(order.id)}
                              onClick={(e) => { e.stopPropagation(); toggleCost(order.id); onOrderCogsClick?.(order); }}
                              className={cn(figTone(col.id, order.cogs ?? 0), "cursor-pointer underline decoration-dotted decoration-muted-foreground/60 underline-offset-2 hover:text-primary-text hover:decoration-primary")}
                            >
                              {getOrderColumnValue(order, col.id)}
                            </button>
                          ) : (
                            <span className={figTone(col.id, (order as any)[col.id] ?? 0)}>{getOrderColumnValue(order, col.id)}</span>
                          )}
                          <Cmp id={order.id} metric={col.id} value={(order as any)[col.id] ?? 0} isUnit={ALL_COLUMNS.find((c) => c.id === col.id)?.isUnit} />
                        </div>
                      </TableCell>
                    ))}
                    <TableCell data-info-col className="text-center">
                      <span className="text-xs text-muted-foreground">-</span>
                    </TableCell>
                  </TableRow>

                  {isExpanded && order.products.map((product, idx) => (
                    <TableRow key={`${order.id}-${product.id}-${idx}`} className="bg-card hover:bg-hover">
                      <TableCell className="sticky left-0 z-10 bg-card border-r border-border/20">
                        <div className="relative flex w-[348px] max-w-full items-center gap-3 pl-12">
                          {/* Orders have no picture: the line drops from the chevron and the items sit past the order id. */}
                          <TreeLine last={idx === order.products.length - 1} order />
                          <ProductThumb src={product.image} className="h-7 w-7 rounded" info={{ name: product.name, sku: product.sku, itemId: product.itemId, price: product.price }} />
                          <ProductDetails product={product} />
                        </div>
                      </TableCell>
                      {cols.map((col) => {
                        const colDef = ALL_COLUMNS.find((c) => c.id === col.id);
                        return (
                          <TableCell key={col.id} className={cn("text-right text-xs", pc(col.id))} style={ps(col.id)}>
                            {colDef ? colDef.getValue(product) : "-"}
                          </TableCell>
                        );
                      })}
                      <TableCell data-info-col />
                    </TableRow>
                  ))}
                  <AnimatePresence initial={false}>
                    {costOrders.has(order.id) && (
                      <OrderCostRow key="cost" orderId={order.orderId} returned={order.status === "returned"} colSpan={cols.length + 2} onClose={() => toggleCost(order.id)} />
                    )}
                  </AnimatePresence>
                </Fragment>
              );
            })}

          </TableBody>
          <TableFooter data-totals-foot>
              <TableTotalsRow>
                <TableCell className="sticky left-0 z-10 bg-card border-r border-border/20">Total ({orders.length} orders)</TableCell>
                {cols.map((col) => {
                  const val = (orderTotals as any)[col.id] || 0;
                  const colDef = ALL_COLUMNS.find((c) => c.id === col.id);
                  return (
                    <TableCell key={col.id} className={cn("text-right", pc(col.id))} style={ps(col.id)}>
                      <TotalCell value={colDef?.isUnit ? formatNumber(val) : formatCurrency(val)} metric={col.id} raw={val} isUnit={colDef?.isUnit} />
                    </TableCell>
                  );
                })}
                <TableCell data-info-col />
              </TableTotalsRow>
          </TableFooter>
        </Table>
      </div>
      <TablePagination
        page={currentPage}
        pageSize={pageSize}
        totalItems={orders.length}
        onPageChange={setCurrentPage}
        onPageSizeChange={setPageSize}
      />
    </div>
  );
}

/** Children per parent, in order (0 = a product with no children). Deliberately uneven. */
const CHILD_PATTERN = [5, 0, 2, 0, 4, 1, 3, 0, 5, 2, 0, 1];

/** The tree guide for a child row: a line down from under the parent's picture with a short elbow into the row. The last
 *  child's line stops at the elbow. Spans the cell's vertical padding so lines join across rows. On expand each segment
 *  grows down in turn (row by row, via --tree-i) and the elbow reaches out to its child. */
function TreeLine({ last, order = false }: { last: boolean; order?: boolean }) {
  return (
    <>
      <span aria-hidden className={cn("tree-stem absolute top-[-10px] w-px bg-border", order ? "left-2" : "left-[3.125rem]", last ? "h-[calc(50%+10px)]" : "bottom-[-10px]")} />
      <span aria-hidden className={cn("tree-elbow absolute top-1/2 h-px bg-border", order ? "left-2 w-8" : "left-[3.125rem] w-[1.5rem]")} />
    </>
  );
}

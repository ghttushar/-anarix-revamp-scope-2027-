import { ProductThumb } from "@/components/kit/ProductThumb";
import { usePreviewPages } from "@/lib/previewPages";
import { Fragment, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useCogs } from "@/components/cogs/CogsStore";
import { SkuCostEditor } from "@/components/cogs/SkuCostEditor";
import { RecalcMark, skuOf, useUnitMoney } from "@/components/cogs/shared";
import { cogsSkuOfProduct } from "@/data/mockCogs";
import { FLAG_LABEL, METHOD_LABEL, flagsOf, settingsOf } from "@/lib/cogs";
import { ui } from "@/lib/motion";
import { Sparkles, Star } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHeader, TableRow, TableTotalsRow, TableFooter } from "@/components/ui/table";
import { CatalogProduct } from "@/types/catalog";
import { cn } from "@/lib/utils";
import { useCurrency } from "@/contexts/CurrencyContext";
import { TablePagination } from "@/components/tables/TablePagination";
import { DeltaBadge } from "@/components/ui/delta-badge";
import { getDelta } from "@/lib/utils/deltaGenerator";
import { SortableTableHead, getSortHandler, usePinning } from "@/components/tables/SortableTableHead";
import { sortRows } from "@/components/tables/sortRows";
import { NameCell } from "@/components/status/StatusBadge";

interface CatalogProductsTableProps {
  products: CatalogProduct[];
  searchQuery?: string;
  showDeltas?: boolean;
  sortField?: string | null;
  sortDirection?: "asc" | "desc";
  /** Edit mode (table toolbar): tick rows for bulk actions; the COGS cell opens the in-row cost editor. */
  editing?: boolean;
  ticked?: Set<string>;
  onTick?: (ids: string[], on: boolean) => void;
}

const formatNumber = (value: number) => new Intl.NumberFormat("en-US").format(value);

const PINNABLE = ["reviews", "inventoryCount", "inventoryValueCogs", "inventoryValueRetail", "price", "cogs", "totalSales", "gmv", "totalUnits", "refundSales", "cancelledSales", "advertised", "adSpend"];
const FIXED_OFFSET = 350;

export function CatalogProductsTable({ products, searchQuery = "", showDeltas = false, sortField: extSortField = null, sortDirection: extSortDir = "asc", editing = false, ticked, onTick }: CatalogProductsTableProps) {
  const cogs = useCogs();
  const unitMoney = useUnitMoney();
  const reduce = useReducedMotion();
  // One cost editor open at a time, unfolding under its row. Opening another while this one has edits asks first.
  const [openId, setOpenId] = useState<string | null>(null);
  const [openDirty, setOpenDirty] = useState(false);
  const [pendingOpen, setPendingOpen] = useState<string | null>(null);
  const requestOpen = (id: string | null) => {
    if (openId && openDirty && id !== openId) { setPendingOpen(id ?? ""); return; }
    setOpenDirty(false);
    setOpenId(id === openId ? null : id);
  };
  useEffect(() => { if (!editing) { setOpenId(null); setOpenDirty(false); } }, [editing]);
  // The editor spans the visible width of the scroller, pinned left, so it never scrolls away sideways.
  const fillRef = useRef<HTMLDivElement>(null);
  const [viewW, setViewW] = useState(0);
  useEffect(() => {
    const el = fillRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setViewW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // The Creative Lab link only while that preview page is on (Preferences › Developer).
  const previewPages = usePreviewPages();
  const { formatCurrency } = useCurrency();
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const { pinnedColumns, handlePinToggle, ps, pc } = usePinning(PINNABLE, FIXED_OFFSET);
  // Header sort wins; the page's sort props are the fallback.
  const [sortField, setSortField] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const handleSort = getSortHandler(sortField, setSortField, sortDirection, setSortDirection);

  const filtered = products.filter((p) =>
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.itemId.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.sku.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const sorted = sortRows(
    filtered,
    sortField ?? extSortField,
    sortField ? sortDirection : extSortDir,
    (p, f) => (f === "reviews" ? p.rating * 1e6 + p.reviewCount : (p as unknown as Record<string, unknown>)[f]),
  );
  const paginated = sorted.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const totals = filtered.reduce(
    (acc, p) => ({
      inventoryCount: acc.inventoryCount + p.inventoryCount,
      inventoryValueCogs: acc.inventoryValueCogs + p.inventoryValueCogs,
      inventoryValueRetail: acc.inventoryValueRetail + p.inventoryValueRetail,
      totalSales: acc.totalSales + p.totalSales,
      gmv: acc.gmv + p.gmv,
      totalUnits: acc.totalUnits + p.totalUnits,
      refundSales: acc.refundSales + p.refundSales,
      cancelledSales: acc.cancelledSales + p.cancelledSales,
      adSpend: acc.adSpend + p.adSpend,
    }),
    { inventoryCount: 0, inventoryValueCogs: 0, inventoryValueRetail: 0, totalSales: 0, gmv: 0, totalUnits: 0, refundSales: 0, cancelledSales: 0, adSpend: 0 }
  );

  const NumCell = ({ formatted, id, metric }: { formatted: string; id: string; metric: string }) => (
    <div className="flex flex-col items-end">
      <span className="text-foreground">{formatted}</span>
      {showDeltas && <DeltaBadge value={getDelta(id, metric)} />}
    </div>
  );

  const sp = { sortField, sortDirection, onSort: handleSort, pinnedColumns, onPinToggle: handlePinToggle };

  // the frame fills the page down to its bottom edge (the line above the profile), like Targeting Actions
  return (
    <div data-table-frame className="flex min-h-[360px] flex-1 flex-col rounded-lg border border-border bg-card">
      <div ref={fillRef} data-table-fill className="flex min-h-0 flex-1 flex-col overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-card hover:bg-card">
              {editing && (
                <th className="sticky left-0 z-20 w-10 bg-card px-3">
                  <Checkbox
                    checked={paginated.length > 0 && paginated.every((p) => ticked?.has(p.id)) ? true : paginated.some((p) => ticked?.has(p.id)) ? "indeterminate" : false}
                    onCheckedChange={(v) => onTick?.(paginated.map((p) => p.id), !!v)}
                    aria-label="Tick every product on this page"
                  />
                </th>
              )}
              <SortableTableHead field="name" {...sp} isFixed className={cn("sticky z-10 bg-card min-w-[350px]", editing ? "left-10" : "left-0")}>Product Details</SortableTableHead>
              <SortableTableHead field="reviews" {...sp} className={cn(pc("reviews", true))} style={ps("reviews")}>Reviews</SortableTableHead>
              <SortableTableHead field="inventoryCount" {...sp} className={cn("text-right", pc("inventoryCount", true))} style={ps("inventoryCount")} align="right">Inventory</SortableTableHead>
              <SortableTableHead field="inventoryValueCogs" {...sp} className={cn("text-right", pc("inventoryValueCogs", true))} style={ps("inventoryValueCogs")} align="right">Value (COGS)</SortableTableHead>
              <SortableTableHead field="inventoryValueRetail" {...sp} className={cn("text-right", pc("inventoryValueRetail", true))} style={ps("inventoryValueRetail")} align="right">Value (Retail)</SortableTableHead>
              <SortableTableHead field="price" {...sp} className={cn("text-right", pc("price", true))} style={ps("price")} align="right">Price</SortableTableHead>
              <SortableTableHead field="cogs" {...sp} className={cn("text-right", pc("cogs", true))} style={ps("cogs")} align="right" >COGS</SortableTableHead>
              <SortableTableHead field="totalSales" {...sp} className={cn("text-right", pc("totalSales", true))} style={ps("totalSales")} align="right">Total Sales</SortableTableHead>
              <SortableTableHead field="gmv" {...sp} className={cn("text-right", pc("gmv", true))} style={ps("gmv")} align="right">GMV</SortableTableHead>
              <SortableTableHead field="totalUnits" {...sp} className={cn("text-right", pc("totalUnits", true))} style={ps("totalUnits")} align="right">Units</SortableTableHead>
              <SortableTableHead field="refundSales" {...sp} className={cn("text-right", pc("refundSales", true))} style={ps("refundSales")} align="right">Refund Sales</SortableTableHead>
              <SortableTableHead field="cancelledSales" {...sp} className={cn("text-right", pc("cancelledSales", true))} style={ps("cancelledSales")} align="right">Cancelled</SortableTableHead>
              <SortableTableHead field="advertised" {...sp} className={cn("text-center", pc("advertised", true))} style={ps("advertised")} align="center">Advertised</SortableTableHead>
              <SortableTableHead field="adSpend" {...sp} className={cn("text-right", pc("adSpend", true))} style={ps("adSpend")} align="right">Ad Spend</SortableTableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginated.map((product) => {
              const skuId = cogsSkuOfProduct(product.id);
              const cs = skuId ? skuOf(skuId) : undefined;
              const pr = skuId ? cogs.pricing[skuId] : undefined;
              const method = skuId ? settingsOf(cogs.data, skuId).method : "PERIOD";
              const flags = pr ? flagsOf(pr) : [];
              const recalc = skuId ? cogs.recalcOf(skuId) : null;
              const unit = pr?.currentCost ?? product.cogs;
              const open = openId === product.id;
              const isTicked = !!ticked?.has(product.id);
              return (
              <Fragment key={product.id}>
              <TableRow data-state={open || isTicked ? "selected" : undefined} className="hover:bg-hover group data-[state=selected]:bg-selected">
                {editing && (
                  <TableCell className="sticky left-0 z-20 w-10 bg-card px-3 group-hover:bg-hover group-data-[state=selected]:bg-selected">
                    <Checkbox checked={isTicked} onCheckedChange={(v) => onTick?.([product.id], !!v)} aria-label={`Tick ${product.name}`} />
                  </TableCell>
                )}
                <TableCell className={cn("sticky z-10 bg-card group-hover:bg-hover group-data-[state=selected]:bg-selected min-w-[350px] transition-colors", editing ? "left-10" : "left-0")}>
                  <div className="flex items-center gap-3">
                    <ProductThumb src={product.image} info={{ name: product.name, sku: product.sku, itemId: product.itemId, price: product.price, inventory: product.inventoryCount, status: product.status, rating: product.rating, reviewCount: product.reviewCount }} />
                    {/* Two lines (name, IDs) with tags to the right, so the row keeps the one 48px row height. */}
                    <div className="flex min-w-0 items-center gap-2">
                      <NameCell
                        status={product.status}
                        tone={product.status === "published" ? "positive" : product.status === "draft" ? "primary" : "faint"}
                        name={<span className="font-medium text-foreground">{product.name}</span>}
                        extra={[product.itemId, product.sku]}
                      />
                      {previewPages && <Link to={`/catalog/creative-lab/${product.id}`} className="inline-flex w-fit shrink-0 items-center gap-1 whitespace-nowrap text-2xs font-medium text-primary-text opacity-0 transition-opacity hover:underline focus-visible:opacity-100 group-hover:opacity-100">
                        <Sparkles className="h-3 w-3" aria-hidden /> Open in Creative Lab
                      </Link>}
                      {product.tags.length > 0 && (
                        <div className="flex shrink-0 items-center gap-1">
                          {product.tags.slice(0, 3).map((tag) => (
                            <Badge key={tag} variant="outline" className="text-2xs px-1.5 py-0">{tag}</Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </TableCell>
                <TableCell style={ps("reviews")} className={cn(pc("reviews"))}>
                  <div className="flex items-center gap-1">
                    <span className="text-sm">{formatNumber(product.reviewCount)}</span>
                    <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                    <span className="text-sm">{product.rating.toFixed(1)}</span>
                  </div>
                </TableCell>
                <TableCell style={ps("inventoryCount")} className={cn("text-right", pc("inventoryCount"))}><NumCell formatted={formatNumber(product.inventoryCount)} id={product.id} metric="inventoryCount" /></TableCell>
                <TableCell style={ps("inventoryValueCogs")} className={cn("text-right", pc("inventoryValueCogs"))}><NumCell formatted={formatCurrency(product.inventoryValueCogs)} id={product.id} metric="inventoryValueCogs" /></TableCell>
                <TableCell style={ps("inventoryValueRetail")} className={cn("text-right", pc("inventoryValueRetail"))}><NumCell formatted={formatCurrency(product.inventoryValueRetail)} id={product.id} metric="inventoryValueRetail" /></TableCell>
                <TableCell style={ps("price")} className={cn("text-right", pc("price"))}><NumCell formatted={formatCurrency(product.price)} id={product.id} metric="price" /></TableCell>
                <TableCell style={ps("cogs")} className={cn("text-right", pc("cogs"))}>
                  {editing && cs ? (
                    <button
                      type="button"
                      onClick={() => requestOpen(product.id)}
                      aria-expanded={open}
                      aria-label={`${open ? "Close" : "Edit"} costs for ${product.name}`}
                      className={cn("ml-auto inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs tabular-nums transition-colors", open ? "border-primary/40 bg-primary/[0.06] text-primary-text" : "border-border text-foreground hover:border-primary/30 hover:bg-hover")}
                    >
                      {unitMoney(unit)}
                      <ChevronDown className={cn("h-3.5 w-3.5 text-muted-foreground transition-transform duration-200", open && "rotate-180")} aria-hidden />
                    </button>
                  ) : (
                    <span className="text-foreground tabular-nums">{unitMoney(unit)}</span>
                  )}
                  <div className="mt-0.5 flex items-center justify-end gap-1.5 text-2xs text-muted-foreground">
                    {recalc ? <RecalcMark state={recalc} /> : <span>{METHOD_LABEL[method]}</span>}
                    {flags.length > 0 && !recalc && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span tabIndex={0} className="inline-block h-1.5 w-1.5 cursor-help rounded-full bg-destructive outline-none" aria-label={`Needs attention: ${flags.map((x) => FLAG_LABEL[x]).join(", ")}`} />
                        </TooltipTrigger>
                        <TooltipContent className="text-xs">Needs attention: {flags.map((x) => FLAG_LABEL[x]).join(", ")}</TooltipContent>
                      </Tooltip>
                    )}
                  </div>
                  {showDeltas && <div className="flex justify-end"><DeltaBadge value={getDelta(product.id, "cogs")} /></div>}
                </TableCell>
                <TableCell style={ps("totalSales")} className={cn("text-right", pc("totalSales"))}><NumCell formatted={formatCurrency(product.totalSales)} id={product.id} metric="totalSales" /></TableCell>
                <TableCell style={ps("gmv")} className={cn("text-right", pc("gmv"))}><NumCell formatted={formatCurrency(product.gmv)} id={product.id} metric="gmv" /></TableCell>
                <TableCell style={ps("totalUnits")} className={cn("text-right", pc("totalUnits"))}><NumCell formatted={formatNumber(product.totalUnits)} id={product.id} metric="totalUnits" /></TableCell>
                <TableCell style={ps("refundSales")} className={cn("text-right", pc("refundSales"))}><NumCell formatted={formatCurrency(product.refundSales)} id={product.id} metric="refundSales" /></TableCell>
                <TableCell style={ps("cancelledSales")} className={cn("text-right", pc("cancelledSales"))}><NumCell formatted={formatCurrency(product.cancelledSales)} id={product.id} metric="cancelledSales" /></TableCell>
                <TableCell style={ps("advertised")} className={cn("text-center", pc("advertised"))}>
                  <Badge variant={product.advertised ? "default" : "secondary"} className="text-xs">
                    {product.advertised ? "Yes" : "No"}
                  </Badge>
                </TableCell>
                <TableCell style={ps("adSpend")} className={cn("text-right", pc("adSpend"))}><NumCell formatted={formatCurrency(product.adSpend)} id={product.id} metric="adSpend" /></TableCell>
              </TableRow>
              <AnimatePresence initial={false}>
                {open && cs && (
                  <tr key="cost-editor" className="hover:bg-transparent">
                    <td colSpan={editing ? 15 : 14} className="border-b border-border p-0">
                      <motion.div
                        className="sticky left-0 overflow-hidden"
                        style={{ width: viewW || undefined }}
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={reduce ? { duration: 0 } : { height: ui(0.32), opacity: ui(0.24, 0.06) }}
                      >
                        <div className="bg-muted/40 px-3 py-3">
                          <SkuCostEditor sku={cs} onClose={() => { setOpenDirty(false); setOpenId(null); }} onDirtyChange={setOpenDirty} />
                        </div>
                      </motion.div>
                    </td>
                  </tr>
                )}
              </AnimatePresence>
              </Fragment>
              );
            })}
          </TableBody>
          <TableFooter data-totals-foot>
              <TableTotalsRow>
                {editing && <TableCell className="sticky left-0 z-20 w-10 bg-card" />}
                <TableCell className={cn("sticky z-10 bg-card", editing ? "left-10" : "left-0")}>Total ({filtered.length} products)</TableCell>
                <TableCell>-</TableCell>
                <TableCell className="text-right text-foreground">{formatNumber(totals.inventoryCount)}</TableCell>
                <TableCell className="text-right text-foreground">{formatCurrency(totals.inventoryValueCogs)}</TableCell>
                <TableCell className="text-right text-foreground">{formatCurrency(totals.inventoryValueRetail)}</TableCell>
                <TableCell className="text-right">-</TableCell>
                <TableCell className="text-right">-</TableCell>
                <TableCell className="text-right text-foreground">{formatCurrency(totals.totalSales)}</TableCell>
                <TableCell className="text-right text-foreground">{formatCurrency(totals.gmv)}</TableCell>
                <TableCell className="text-right text-foreground">{formatNumber(totals.totalUnits)}</TableCell>
                <TableCell className="text-right text-foreground">{formatCurrency(totals.refundSales)}</TableCell>
                <TableCell className="text-right text-foreground">{formatCurrency(totals.cancelledSales)}</TableCell>
                <TableCell className="text-center">-</TableCell>
                <TableCell className="text-right text-foreground">{formatCurrency(totals.adSpend)}</TableCell>
              </TableTotalsRow>
          </TableFooter>
        </Table>
      </div>
      <AlertDialog open={pendingOpen !== null} onOpenChange={(o) => !o && setPendingOpen(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Discard your cost changes?</AlertDialogTitle>
            <AlertDialogDescription>The open product has unsaved cost changes. They're lost if you move on.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction onClick={() => { const next = pendingOpen || null; setPendingOpen(null); setOpenDirty(false); setOpenId(next); }}>Discard</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <TablePagination page={currentPage} pageSize={pageSize} totalItems={filtered.length} onPageChange={setCurrentPage} onPageSizeChange={setPageSize} />
    </div>
  );
}

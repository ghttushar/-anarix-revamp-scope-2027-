import { ProductThumb } from "@/components/kit/ProductThumb";
import { usePreviewPages } from "@/lib/previewPages";
import { Fragment, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Checkbox } from "@/components/ui/checkbox";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useCogs } from "@/components/cogs/CogsStore";
import { SkuCostEditor } from "@/components/cogs/SkuCostEditor";
import { CostMethodChip, RecalcMark, skuOf, useUnitMoney } from "@/components/cogs/shared";
import { cogsSkuOfProduct } from "@/data/mockCogs";
import { FLAG_LABEL, flagsOf, settingsOf } from "@/lib/cogs";
import { PANEL, ui } from "@/lib/motion";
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
  /** The Columns menu's visible column ids, in order. */
  visibleColumns?: string[];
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

const PINNABLE = ["rating", "reviewCount", "inventoryCount", "inventoryValueCogs", "inventoryValueRetail", "price", "cogs", "totalSales", "gmv", "totalUnits", "refundSales", "cancelledSales", "advertised", "adSpend"];
const FIXED_OFFSET = 350;

export function CatalogProductsTable({ products, visibleColumns, searchQuery = "", showDeltas = false, sortField: extSortField = null, sortDirection: extSortDir = "asc", editing = false, ticked, onTick }: CatalogProductsTableProps) {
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
    (p, f) => (p as unknown as Record<string, unknown>)[f],
  );
  const paginated = sorted.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const totals = filtered.reduce(
    (acc, p) => ({
      reviewCount: acc.reviewCount + p.reviewCount,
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
    { reviewCount: 0, inventoryCount: 0, inventoryValueCogs: 0, inventoryValueRetail: 0, totalSales: 0, gmv: 0, totalUnits: 0, refundSales: 0, cancelledSales: 0, adSpend: 0 }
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
            <TableRow columns={visibleColumns} className="bg-card hover:bg-card">
              {editing && (
                <th className="sticky left-0 z-20 w-10 bg-card px-3">
                  <Checkbox
                    checked={paginated.length > 0 && paginated.every((p) => ticked?.has(p.id)) ? true : paginated.some((p) => ticked?.has(p.id)) ? "indeterminate" : false}
                    onCheckedChange={(v) => onTick?.(paginated.map((p) => p.id), !!v)}
                    aria-label="Tick every product on this page"
                  />
                </th>
              )}
              <SortableTableHead field="name" {...sp} isFixed className={cn("sticky z-10 bg-card min-w-[352px]", editing ? "left-10" : "left-0")}>Product Details</SortableTableHead>
              <SortableTableHead field="rating" {...sp} className={cn("text-right", pc("rating", true))} style={ps("rating")} align="right">Rating</SortableTableHead>
              <SortableTableHead field="reviewCount" {...sp} className={cn("text-right", pc("reviewCount", true))} style={ps("reviewCount")} align="right">Reviews</SortableTableHead>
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
              <TableRow columns={visibleColumns} data-state={open || isTicked ? "selected" : undefined} className="hover:bg-hover group data-[state=selected]:bg-selected">
                {editing && (
                  <TableCell className="sticky left-0 z-20 w-10 bg-card px-3 group-hover:bg-hover group-data-[state=selected]:bg-selected">
                    <Checkbox checked={isTicked} onCheckedChange={(v) => onTick?.([product.id], !!v)} aria-label={`Tick ${product.name}`} />
                  </TableCell>
                )}
                <TableCell className={cn("sticky z-10 bg-card group-hover:bg-hover group-data-[state=selected]:bg-selected transition-colors", editing ? "left-10" : "left-0")}>
                  <div className="flex w-[352px] min-w-full items-center gap-3">
                    <ProductThumb src={product.image} info={{ name: product.name, sku: product.sku, itemId: product.itemId, price: product.price, inventory: product.inventoryCount, status: product.status, rating: product.rating, reviewCount: product.reviewCount }} />
                    {/* Three lines, so the column stays narrow: the name, its status and IDs, then the tags. */}
                    <NameCell
                      status={product.status}
                      tone={product.status === "published" ? "positive" : product.status === "draft" ? "primary" : "faint"}
                      name={<span className="font-medium text-foreground" title={product.name}>{product.name}</span>}
                      extra={[product.itemId, product.sku]}
                      className="flex-1"
                      below={
                        <div data-clip-fade className="flex h-[18px] min-w-0 items-center gap-1">
                          {product.tags.slice(0, 3).map((tag) => (
                            <span key={tag} className="shrink-0 whitespace-nowrap rounded border border-border bg-muted px-1.5 text-2xs leading-4 text-muted-foreground">{tag}</span>
                          ))}
                          {previewPages && <Link to={`/catalog/creative-lab/${product.id}`} className="inline-flex w-fit shrink-0 items-center gap-1 whitespace-nowrap text-2xs font-medium text-primary-text opacity-0 transition-opacity hover:underline focus-visible:opacity-100 group-hover:opacity-100">
                            <Sparkles className="h-3 w-3" aria-hidden /> Open in Creative Lab
                          </Link>}
                        </div>
                      }
                    />
                  </div>
                </TableCell>
                <TableCell data-col="rating" style={ps("rating")} className={cn("text-right", pc("rating"))}>
                  <span className="inline-flex items-center gap-1"><Star aria-hidden className="h-3 w-3 fill-yellow-400 text-yellow-400" />{product.rating.toFixed(1)}</span>
                </TableCell>
                <TableCell data-col="reviewCount" style={ps("reviewCount")} className={cn("text-right", pc("reviewCount"))}>{formatNumber(product.reviewCount)}</TableCell>
                <TableCell data-col="inventoryCount" style={ps("inventoryCount")} className={cn("text-right", pc("inventoryCount"))}><NumCell formatted={formatNumber(product.inventoryCount)} id={product.id} metric="inventoryCount" /></TableCell>
                <TableCell data-col="inventoryValueCogs" style={ps("inventoryValueCogs")} className={cn("text-right", pc("inventoryValueCogs"))}><NumCell formatted={formatCurrency(product.inventoryValueCogs)} id={product.id} metric="inventoryValueCogs" /></TableCell>
                <TableCell data-col="inventoryValueRetail" style={ps("inventoryValueRetail")} className={cn("text-right", pc("inventoryValueRetail"))}><NumCell formatted={formatCurrency(product.inventoryValueRetail)} id={product.id} metric="inventoryValueRetail" /></TableCell>
                <TableCell data-col="price" style={ps("price")} className={cn("text-right", pc("price"))}><NumCell formatted={formatCurrency(product.price)} id={product.id} metric="price" /></TableCell>
                <TableCell data-col="cogs" style={ps("cogs")} className={cn("text-right", pc("cogs"))}>
                  {/* Method | cost, like a match type and its bid. The method only reads here (it's changed in the editor); in
                      edit mode the chip opens the cost editor under the row. */}
                  <div className="flex justify-end">
                    <CostMethodChip
                      method={method}
                      value={unitMoney(unit)}
                      open={open}
                      onClick={editing && cs ? () => requestOpen(product.id) : undefined}
                      label={`${open ? "Close" : "Edit"} costs for ${product.name}`}
                      alert={flags.length > 0 && !recalc ? flags.map((x) => FLAG_LABEL[x]).join(", ") : undefined}
                    />
                  </div>
                  {recalc && <div className="mt-0.5 flex items-center justify-end gap-1.5 text-2xs text-muted-foreground"><RecalcMark state={recalc} /></div>}
                  {showDeltas && <div className="flex justify-end"><DeltaBadge value={getDelta(product.id, "cogs")} /></div>}
                </TableCell>
                <TableCell data-col="totalSales" style={ps("totalSales")} className={cn("text-right", pc("totalSales"))}><NumCell formatted={formatCurrency(product.totalSales)} id={product.id} metric="totalSales" /></TableCell>
                <TableCell data-col="gmv" style={ps("gmv")} className={cn("text-right", pc("gmv"))}><NumCell formatted={formatCurrency(product.gmv)} id={product.id} metric="gmv" /></TableCell>
                <TableCell data-col="totalUnits" style={ps("totalUnits")} className={cn("text-right", pc("totalUnits"))}><NumCell formatted={formatNumber(product.totalUnits)} id={product.id} metric="totalUnits" /></TableCell>
                <TableCell data-col="refundSales" style={ps("refundSales")} className={cn("text-right", pc("refundSales"))}><NumCell formatted={formatCurrency(product.refundSales)} id={product.id} metric="refundSales" /></TableCell>
                <TableCell data-col="cancelledSales" style={ps("cancelledSales")} className={cn("text-right", pc("cancelledSales"))}><NumCell formatted={formatCurrency(product.cancelledSales)} id={product.id} metric="cancelledSales" /></TableCell>
                <TableCell data-col="advertised" style={ps("advertised")} className={cn("text-center", pc("advertised"))}>
                  <Badge variant={product.advertised ? "default" : "secondary"} className="text-xs">
                    {product.advertised ? "Yes" : "No"}
                  </Badge>
                </TableCell>
                <TableCell data-col="adSpend" style={ps("adSpend")} className={cn("text-right", pc("adSpend"))}><NumCell formatted={formatCurrency(product.adSpend)} id={product.id} metric="adSpend" /></TableCell>
              </TableRow>
              <AnimatePresence initial={false}>
                {open && cs && (
                  <tr key="cost-editor" className="hover:bg-transparent">
                    <td colSpan={editing ? 16 : 15} className="border-b border-border p-0">
                      <motion.div
                        className="sticky left-0 overflow-hidden"
                        style={{ width: viewW || undefined }}
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={reduce ? { duration: 0 } : { height: ui(PANEL), opacity: ui(0.24, 0.06) }}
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
              <TableTotalsRow columns={visibleColumns}>
                {editing && <TableCell className="sticky left-0 z-20 w-10 bg-card" />}
                <TableCell className={cn("sticky z-10 bg-card", editing ? "left-10" : "left-0")}>Total ({filtered.length} products)</TableCell>
                <TableCell data-col="rating" className="text-right">-</TableCell>
                <TableCell data-col="reviewCount" className="text-right text-foreground">{formatNumber(totals.reviewCount)}</TableCell>
                <TableCell data-col="inventoryCount" className="text-right text-foreground">{formatNumber(totals.inventoryCount)}</TableCell>
                <TableCell data-col="inventoryValueCogs" className="text-right text-foreground">{formatCurrency(totals.inventoryValueCogs)}</TableCell>
                <TableCell data-col="inventoryValueRetail" className="text-right text-foreground">{formatCurrency(totals.inventoryValueRetail)}</TableCell>
                <TableCell data-col="price" className="text-right">-</TableCell>
                <TableCell data-col="cogs" className="text-right">-</TableCell>
                <TableCell data-col="totalSales" className="text-right text-foreground">{formatCurrency(totals.totalSales)}</TableCell>
                <TableCell data-col="gmv" className="text-right text-foreground">{formatCurrency(totals.gmv)}</TableCell>
                <TableCell data-col="totalUnits" className="text-right text-foreground">{formatNumber(totals.totalUnits)}</TableCell>
                <TableCell data-col="refundSales" className="text-right text-foreground">{formatCurrency(totals.refundSales)}</TableCell>
                <TableCell data-col="cancelledSales" className="text-right text-foreground">{formatCurrency(totals.cancelledSales)}</TableCell>
                <TableCell data-col="advertised" className="text-center">-</TableCell>
                <TableCell data-col="adSpend" className="text-right text-foreground">{formatCurrency(totals.adSpend)}</TableCell>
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

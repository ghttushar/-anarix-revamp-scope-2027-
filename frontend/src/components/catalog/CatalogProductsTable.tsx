import { ProductThumb } from "@/components/kit/ProductThumb";
import { usePreviewPages } from "@/lib/previewPages";
import { useState } from "react";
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
import { cogsSkuOfProduct } from "@/data/mockCogs";

interface CatalogProductsTableProps {
  products: CatalogProduct[];
  searchQuery?: string;
  showDeltas?: boolean;
  sortField?: string | null;
  sortDirection?: "asc" | "desc";
}

const formatNumber = (value: number) => new Intl.NumberFormat("en-US").format(value);

const PINNABLE = ["reviews", "inventoryCount", "inventoryValueCogs", "inventoryValueRetail", "price", "cogs", "totalSales", "gmv", "totalUnits", "refundSales", "cancelledSales", "advertised", "adSpend"];
const FIXED_OFFSET = 350;

export function CatalogProductsTable({ products, searchQuery = "", showDeltas = false, sortField: extSortField = null, sortDirection: extSortDir = "asc" }: CatalogProductsTableProps) {
  // Links into COGS and Creative Lab only while those preview pages are on (Preferences › Developer).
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
      <div data-table-fill className="flex min-h-0 flex-1 flex-col overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-card hover:bg-card">
              <SortableTableHead field="name" {...sp} isFixed className="sticky left-0 z-10 bg-card min-w-[350px]">Product Details</SortableTableHead>
              <SortableTableHead field="reviews" {...sp} className={cn(pc("reviews", true))} style={ps("reviews")}>Reviews</SortableTableHead>
              <SortableTableHead field="inventoryCount" {...sp} className={cn("text-right", pc("inventoryCount", true))} style={ps("inventoryCount")} align="right">Inventory</SortableTableHead>
              <SortableTableHead field="inventoryValueCogs" {...sp} className={cn("text-right", pc("inventoryValueCogs", true))} style={ps("inventoryValueCogs")} align="right">Value (COGS)</SortableTableHead>
              <SortableTableHead field="inventoryValueRetail" {...sp} className={cn("text-right", pc("inventoryValueRetail", true))} style={ps("inventoryValueRetail")} align="right">Value (Retail)</SortableTableHead>
              <SortableTableHead field="price" {...sp} className={cn("text-right", pc("price", true))} style={ps("price")} align="right">Price</SortableTableHead>
              <SortableTableHead field="cogs" {...sp} className={cn("text-right", pc("cogs", true))} style={ps("cogs")} align="right" ><span title="Your base cost. Dated cost periods on the COGS page take over from their start date.">COGS</span></SortableTableHead>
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
            {paginated.map((product) => (
              <TableRow key={product.id} className="hover:bg-hover group">
                <TableCell className="sticky left-0 z-10 bg-card group-hover:bg-hover min-w-[350px] transition-colors">
                  <div className="flex items-center gap-3">
                    <ProductThumb src={product.image} info={{ name: product.name, sku: product.sku, itemId: product.itemId, price: product.price, inventory: product.inventoryCount, status: product.status, rating: product.rating, reviewCount: product.reviewCount }} />
                    <div className="flex min-w-0 flex-col">
                      <NameCell
                        status={product.status}
                        tone={product.status === "published" ? "positive" : product.status === "draft" ? "primary" : "faint"}
                        name={<span className="font-medium text-foreground">{product.name}</span>}
                        extra={[product.itemId, product.sku]}
                      />
                      {previewPages && <Link to={`/catalog/creative-lab/${product.id}`} className="mt-0.5 inline-flex w-fit items-center gap-1 text-2xs font-medium text-primary-text opacity-0 transition-opacity hover:underline focus-visible:opacity-100 group-hover:opacity-100">
                        <Sparkles className="h-3 w-3" aria-hidden /> Open in Creative Lab
                      </Link>}
                      {product.tags.length > 0 && (
                        <div className="flex items-center gap-1 mt-0.5 flex-wrap">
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
                <TableCell style={ps("cogs")} className={cn("text-right", pc("cogs"))}>{previewPages ? <Link to={`/catalog/cogs?sku=${encodeURIComponent(cogsSkuOfProduct(product.id) ?? product.sku)}`} title="Cost periods and batches for this SKU" className="block rounded hover:bg-hover hover:text-primary-text"><NumCell formatted={formatCurrency(product.cogs)} id={product.id} metric="cogs" /></Link> : <NumCell formatted={formatCurrency(product.cogs)} id={product.id} metric="cogs" />}</TableCell>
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
            ))}
          </TableBody>
          <TableFooter data-totals-foot>
              <TableTotalsRow>
                <TableCell className="sticky left-0 z-10 bg-card">Total ({filtered.length} products)</TableCell>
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
      <TablePagination page={currentPage} pageSize={pageSize} totalItems={filtered.length} onPageChange={setCurrentPage} onPageSizeChange={setPageSize} />
    </div>
  );
}

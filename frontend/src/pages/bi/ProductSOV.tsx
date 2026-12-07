import { ProductThumb } from "@/components/kit/ProductThumb";
import { useState } from "react";
import { TableEmpty } from "@/components/kit/EmptyState";
import { exportVisibleTable } from "@/lib/exportCsv";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { SOVChart } from "@/components/bi/SOVChart";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { productSOVData, sovTrendData } from "@/data/mockBrandSOV";
import { toast } from "@/lib/toast";
import { TablePagination } from "@/components/tables/TablePagination";
import { SortableTableHead } from "@/components/tables/SortableTableHead";
import { useTableSortPin } from "@/components/tables/sortRows";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { DeltaBadge } from "@/components/ui/delta-badge";
import { getDelta } from "@/lib/utils/deltaGenerator";

const NumCell = ({ formatted, id, metric, show }: { formatted: string; id: string; metric: string; show: boolean }) => (
  <div className="flex flex-col items-end">
    <span>{formatted}</span>
    {show && <DeltaBadge value={getDelta(id, metric)} />}
  </div>
);

const breadcrumbItems = [
  { label: "Business Intelligence", href: "/bi/product-sov" },
  { label: "Product SOV" },
];
export default function ProductSOV() {
  const [searchQuery, setSearchQuery] = useState("");
  const [showDeltas, setShowDeltas] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const filteredProducts = productSOVData.filter((p) =>
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.sku.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const t = useTableSortPin(["name", "position", "impressions", "organicSOV", "sponsoredSOV", "totalSOV"]);
  const paginatedProducts = t.sort(filteredProducts).slice((page - 1) * pageSize, page * pageSize);

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Product Share of Voice"
          subtitle="How visible each product is on the shelf"
        />
        <AppTaskbar />

        <SOVChart data={sovTrendData} title="Product SOV Trend" subtitle="Hourly breakdown" />

        <div className="space-y-2">
          <DataTableToolbar
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search by product name or SKU..."
            onDownload={() => exportVisibleTable(null, "product-sov.csv", "rows")}
            showDeltas={showDeltas}
            onShowDeltasChange={setShowDeltas}
          />
          <div data-table-frame className="rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="bg-card hover:bg-card">
                <SortableTableHead field="name" {...t.sp} {...t.pin("name", "min-w-[300px]", true)}>Product</SortableTableHead>
                <SortableTableHead field="position" {...t.sp} align="right" {...t.pin("position", "text-right", true)}>Avg Position</SortableTableHead>
                <SortableTableHead field="impressions" {...t.sp} align="right" {...t.pin("impressions", "text-right", true)}>Impressions</SortableTableHead>
                <SortableTableHead field="organicSOV" {...t.sp} align="right" {...t.pin("organicSOV", "text-right", true)}>Organic SOV</SortableTableHead>
                <SortableTableHead field="sponsoredSOV" {...t.sp} align="right" {...t.pin("sponsoredSOV", "text-right", true)}>Sponsored SOV</SortableTableHead>
                <SortableTableHead field="totalSOV" {...t.sp} align="right" {...t.pin("totalSOV", "text-right", true)}>Total SOV</SortableTableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedProducts.map((product) => (
                <TableRow key={product.id} className="group">
                  <TableCell {...t.pin("name")}>
                    <div className="flex items-center gap-3">
                      <ProductThumb src={product.image} info={{ name: product.name, sku: product.sku }} />
                      <div className="flex flex-col">
                        <span className="font-medium text-foreground line-clamp-1">{product.name}</span>
                        <span className="text-xs text-muted-foreground">{product.sku}</span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell {...t.pin("position", "text-right")}><NumCell formatted={`#${product.position}`} id={product.id} metric="position" show={showDeltas} /></TableCell>
                  <TableCell {...t.pin("impressions", "text-right")}><NumCell formatted={product.impressions.toLocaleString()} id={product.id} metric="impressions" show={showDeltas} /></TableCell>
                  <TableCell {...t.pin("organicSOV", "text-right")}><NumCell formatted={`${product.organicSOV.toFixed(1)}%`} id={product.id} metric="organicSOV" show={showDeltas} /></TableCell>
                  <TableCell {...t.pin("sponsoredSOV", "text-right")}><NumCell formatted={`${product.sponsoredSOV.toFixed(1)}%`} id={product.id} metric="sponsoredSOV" show={showDeltas} /></TableCell>
                  <TableCell {...t.pin("totalSOV", "text-right font-medium")}><NumCell formatted={`${product.totalSOV.toFixed(1)}%`} id={product.id} metric="totalSOV" show={showDeltas} /></TableCell>
                </TableRow>
              ))}
              {filteredProducts.length === 0 && (
                (searchQuery ? (
                  <TableEmpty colSpan={6} kind="no-results" query={searchQuery} action={{ label: "Clear search", onClick: () => setSearchQuery("") }} />
                ) : (
                  <TableEmpty colSpan={6} title="No products measured yet" tip="Products appear once their share of voice has been measured." />
                ))
              )}
            </TableBody>
          </Table>
          <TablePagination page={page} pageSize={pageSize} totalItems={filteredProducts.length} onPageChange={setPage} onPageSizeChange={setPageSize} />
        </div>
        </div>
      </div>
</AppLayout>
  );
}

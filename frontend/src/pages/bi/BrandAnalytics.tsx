import { useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { Star } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { MultiSearchPicker } from "@/components/bars/MultiSearchPicker";
import { ChartCard } from "@/components/charts/ChartCard";
import { BarChip } from "@/components/bars";
import { ProductThumb } from "@/components/kit/ProductThumb";
import { EmptyState, TableEmpty } from "@/components/kit/EmptyState";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { TablePagination } from "@/components/tables/TablePagination";
import { SortableTableHead } from "@/components/tables/SortableTableHead";
import { useTableSortPin } from "@/components/tables/sortRows";
import { SovMetricStrip } from "@/components/bi/SovMetricStrip";
import { SovSeriesChart } from "@/components/bi/SovSeriesChart";
import { frequencyLabel, useSovSettings } from "@/components/bi/useSovSettings";
import { useFilter } from "@/contexts/FilterContext";
import { useCurrency } from "@/contexts/CurrencyContext";
import { MAX_CHART_SERIES, SERIES_COLORS } from "@/lib/constants/metrics";
import { exportCsv } from "@/lib/exportCsv";
import { brandMetrics, brandProducts, brandRankSeries, previousRangeText } from "@/data/mockBI";

const rank = (v: number | null) => (v == null ? "—" : `#${v}`);

/**
 * One brand on the chosen keyword (opened from a brand name on Brand SOV): its SOV figures, how its top products rank
 * over time, and every product of it seen on the search page.
 */
export default function BrandAnalytics() {
  const brand = decodeURIComponent(useParams().brand ?? "");
  const s = useSovSettings();
  const { dateRange } = useFilter();
  const { formatCurrency } = useCurrency();
  const [picked, setPicked] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const t = useTableSortPin(["title"], { field: "avgRank", direction: "asc" });

  const products = useMemo(() => brandProducts(brand, s.keyword), [brand, s.keyword]);
  const metrics = useMemo(() => brandMetrics(brand, s.keyword, s.position), [brand, s.keyword, s.position]);

  // The chart: the best-ranked products, at most four at once.
  const [chartAsins, setChartAsins] = useState<string[] | null>(null);
  const shownAsins = (chartAsins ?? products.slice(0, MAX_CHART_SERIES).map((p) => p.asin)).filter((a) => products.some((p) => p.asin === a));
  const colorOf = (asin: string) => SERIES_COLORS[Math.max(0, products.findIndex((p) => p.asin === asin)) % SERIES_COLORS.length];
  const short = (asin: string) => {
    const p = products.find((x) => x.asin === asin);
    return p ? (p.title.length > 28 ? `${p.title.slice(0, 27)}…` : p.title) : asin;
  };
  const series = shownAsins.map((a) => ({ key: a, label: short(a), color: colorOf(a) }));
  const data = useMemo(() => brandRankSeries(brand, s.keyword, s.frequency, dateRange.to, shownAsins), [brand, s.keyword, s.frequency, dateRange.to, shownAsins.join("|")]);

  const tableRows = picked.length ? products.filter((p) => picked.includes(p.asin)) : products;
  const visible = t.sort(tableRows).slice((page - 1) * pageSize, page * pageSize);

  const download = () =>
    exportCsv(
      `${brand}-sov-data.csv`,
      ["Product", "ASIN", "Appearance (%)", "Sale price", "Stars", "Ratings", "Avg rank", "Avg organic rank", "Avg sponsored rank"],
      tableRows.map((p) => [p.title, p.asin, p.appearance, p.salePrice, p.stars, p.ratingCount, p.avgRank, p.avgOrganicRank ?? "", p.avgSponsoredRank ?? ""]),
      "products",
    );

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader title={brand} subtitle="This brand on the keyword's search page" />
        <AppTaskbar
          breadcrumbs={[{ label: "Brand SOV", href: "/bi/brand-sov" }, { label: brand }]}
          showDateRange
          filters={[s.filters.keyword, s.filters.position, s.filters.frequency]}
          searchSlot={
            <MultiSearchPicker
              items={products.map((p) => ({ id: p.asin, name: p.title, image: p.image, meta: [{ label: "ASIN", value: p.asin }] }))}
              selected={picked}
              onChange={setPicked}
              noun="products"
              placeholder="Search products…"
            />
          }
        />

        {products.length === 0 ? (
          <EmptyState title={`No ${brand} products on this keyword`} tip="Pick another keyword, or a longer date range." />
        ) : (
          <>
            <SovMetricStrip metrics={metrics} vs={previousRangeText(dateRange.from, dateRange.to)} brandCaption="Brand" />

            <ChartCard
              title="Average rank"
              context={`${s.keyword} · ${frequencyLabel(s.frequency)}`}
              info="Where each product sat on the search page over time. 1 is the top."
              controls={
                <BarChip
                  multiple
                  label="Products"
                  value={shownAsins}
                  onChange={setChartAsins}
                  options={products.map((p) => ({ value: p.asin, label: p.title, color: colorOf(p.asin) }))}
                  min={1}
                  max={MAX_CHART_SERIES}
                  align="end"
                  menuWidth={320}
                />
              }
              legend={series.map((x) => ({ key: x.key, label: x.label, color: x.color }))}
            >
              {({ height }) => <SovSeriesChart data={data} series={series} height={height} format={(v) => `#${Math.round(v)}`} reversed />}
            </ChartCard>

            <div>
              <DataTableToolbar
                searchValue=""
                onSearchChange={() => {}}
                hideSearch
                onDownload={download}
              />
              <div data-table-frame className="rounded-lg border border-border bg-card">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-card hover:bg-card">
                      <SortableTableHead field="title" {...t.sp} {...t.pin("title", "min-w-[320px]", true)}>Product</SortableTableHead>
                      <SortableTableHead field="appearance" {...t.sp} align="right" className="text-right">Appearance</SortableTableHead>
                      <SortableTableHead field="salePrice" {...t.sp} align="right" className="text-right">Sale price</SortableTableHead>
                      <SortableTableHead field="stars" {...t.sp} align="right" className="text-right">Rating</SortableTableHead>
                      <SortableTableHead field="avgRank" {...t.sp} align="right" className="text-right">Avg rank</SortableTableHead>
                      <SortableTableHead field="avgOrganicRank" {...t.sp} align="right" className="text-right">Avg organic rank</SortableTableHead>
                      <SortableTableHead field="avgSponsoredRank" {...t.sp} align="right" className="text-right">Avg sponsored rank</SortableTableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visible.map((p) => (
                      <TableRow key={p.asin} className="group">
                        <TableCell {...t.pin("title")}>
                          <div className="flex min-w-0 items-center gap-3">
                            <ProductThumb src={p.image} info={{ name: p.title, itemId: p.asin, price: p.salePrice, rating: p.stars, reviewCount: p.ratingCount }} />
                            <div className="flex min-w-0 flex-col">
                              <span className="line-clamp-1 font-medium text-foreground">{p.title}</span>
                              <span className="text-xs tabular-nums text-muted-foreground">{p.asin}</span>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{p.appearance.toFixed(1)}%</TableCell>
                        <TableCell className="text-right tabular-nums">{formatCurrency(p.salePrice)}</TableCell>
                        <TableCell className="text-right">
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Star className="h-3 w-3 fill-current text-muted-foreground" aria-hidden />
                            {p.stars.toFixed(1)}
                            <span className="text-muted-foreground">({p.ratingCount.toLocaleString()})</span>
                          </span>
                        </TableCell>
                        <TableCell className="text-right font-medium tabular-nums">{rank(p.avgRank)}</TableCell>
                        <TableCell className="text-right tabular-nums">{rank(p.avgOrganicRank)}</TableCell>
                        <TableCell className="text-right tabular-nums">{rank(p.avgSponsoredRank)}</TableCell>
                      </TableRow>
                    ))}
                    {tableRows.length === 0 && <TableEmpty colSpan={7} kind="no-results" action={{ label: "Show all products", onClick: () => setPicked([]) }} />}
                  </TableBody>
                </Table>
                <TablePagination page={page} pageSize={pageSize} totalItems={tableRows.length} onPageChange={setPage} onPageSizeChange={setPageSize} />
              </div>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}

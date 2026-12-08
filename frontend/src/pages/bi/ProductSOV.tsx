import { useMemo, useState } from "react";
import { usePersistentState } from "@/hooks/usePersistentState";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppTaskbar, type BarFilter } from "@/components/layout/AppTaskbar";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { ChartCard } from "@/components/charts/ChartCard";
import { TableEmpty } from "@/components/kit/EmptyState";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { TablePagination } from "@/components/tables/TablePagination";
import { SortableTableHead } from "@/components/tables/SortableTableHead";
import { useTableSortPin } from "@/components/tables/sortRows";
import { SovSeriesChart } from "@/components/bi/SovSeriesChart";
import { frequencyLabel, useSovSettings } from "@/components/bi/useSovSettings";
import { useFilter } from "@/contexts/FilterContext";
import { SERIES_COLORS } from "@/lib/constants/metrics";
import { exportCsv } from "@/lib/exportCsv";
import { SOV_PRODUCTS, periodLabels, productSovRows, productSovSeries } from "@/data/mockBI";

const rank = (v: number | null) => (v == null ? "—" : `#${v}`);
const SERIES = [{ key: "appearance", label: "Appearance", color: SERIES_COLORS[0] }];

export default function ProductSOV() {
  const s = useSovSettings();
  const { dateRange } = useFilter();
  const [asin, setAsin] = usePersistentState<string>("bi:sov:asin", SOV_PRODUCTS[0].asin);
  const [picked, setPicked] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const t = useTableSortPin(["keyword"]);

  const product = SOV_PRODUCTS.find((p) => p.asin === asin) ?? SOV_PRODUCTS[0];
  const labels = useMemo(() => periodLabels(s.miFrequency, dateRange.to), [s.miFrequency, dateRange.to]);
  const rows = useMemo(() => productSovRows(product.asin, s.miFrequency, dateRange.to), [product.asin, s.miFrequency, dateRange.to]);
  const data = useMemo(() => productSovSeries(rows, labels), [rows, labels]);
  const keywords = [...new Set(rows.map((r) => r.keyword))];

  const tableRows = picked.length ? rows.filter((r) => picked.includes(r.keyword)) : rows;
  const ordered = t.sortField ? t.sort(tableRows) : [...tableRows].sort((a, b) => a.keyword.localeCompare(b.keyword) || labels.indexOf(a.label) - labels.indexOf(b.label));
  const visible = ordered.slice((page - 1) * pageSize, page * pageSize);

  const productFilter: BarFilter = {
    key: "product",
    label: "Product",
    value: product.asin,
    onChange: (v) => { setAsin(v); setPicked([]); },
    options: SOV_PRODUCTS.map((p) => ({ value: p.asin, label: p.title, short: p.asin, description: p.asin })),
    heading: "Your products",
    menuWidth: 340,
  };

  const download = () =>
    exportCsv(
      `${product.asin}_product-sov-data.csv`,
      ["ASIN", "Keyword", "Date", "Appearance (%)", "Avg rank", "Avg organic rank", "Avg sponsored rank"],
      ordered.map((r) => [r.asin, r.keyword, r.label, r.appearance, r.avgRank, r.avgOrganicRank ?? "", r.avgSponsoredRank ?? ""]),
      "rows",
    );

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader title="Product Share of Voice" subtitle="How visible each product is on the shelf" />
        <AppTaskbar showDateRange filters={[productFilter, s.filters.miFrequency, s.filters.brand]} />

        <ChartCard
          title="Appearance"
          context={`${product.asin} · ${frequencyLabel(s.miFrequency)}`}
          info="How often the product showed on its keywords' search pages, averaged over those keywords."
          legend={SERIES}
        >
          {({ height }) => <SovSeriesChart data={data} series={SERIES} kind="bar" height={height} format={(v) => `${v.toFixed(1)}%`} />}
        </ChartCard>

        <div>
          <DataTableToolbar
            searchValue=""
            onSearchChange={() => {}}
            picker={{ items: keywords.map((k) => ({ id: k, name: k })), selected: picked, onChange: setPicked, noun: "keywords" }}
            onDownload={download}
          />
          <div data-table-frame className="rounded-lg border border-border bg-card">
            <Table>
              <TableHeader>
                <TableRow className="bg-card hover:bg-card">
                  <SortableTableHead field="asin" {...t.sp} className="w-[140px]">ASIN</SortableTableHead>
                  <SortableTableHead field="keyword" {...t.sp} {...t.pin("keyword", "min-w-[200px]", true)}>Keyword</SortableTableHead>
                  <SortableTableHead field="label" {...t.sp}>Date</SortableTableHead>
                  <SortableTableHead field="appearance" {...t.sp} align="right" className="text-right">Appearance</SortableTableHead>
                  <SortableTableHead field="avgRank" {...t.sp} align="right" className="text-right">Avg rank</SortableTableHead>
                  <SortableTableHead field="avgOrganicRank" {...t.sp} align="right" className="text-right">Avg organic rank</SortableTableHead>
                  <SortableTableHead field="avgSponsoredRank" {...t.sp} align="right" className="text-right">Avg sponsored rank</SortableTableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((r) => (
                  <TableRow key={r.id} className="group">
                    <TableCell className="tabular-nums text-muted-foreground" title={product.title}>{r.asin}</TableCell>
                    <TableCell {...t.pin("keyword", "font-medium")}>{r.keyword}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">{r.label}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.appearance.toFixed(1)}%</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">{rank(r.avgRank)}</TableCell>
                    <TableCell className="text-right tabular-nums">{rank(r.avgOrganicRank)}</TableCell>
                    <TableCell className="text-right tabular-nums">{rank(r.avgSponsoredRank)}</TableCell>
                  </TableRow>
                ))}
                {rows.length === 0 && <TableEmpty colSpan={7} title="Not seen on any tracked keyword" tip="This product hasn't shown up on the search pages of your tracked keywords in this range." />}
                {rows.length > 0 && tableRows.length === 0 && <TableEmpty colSpan={7} kind="no-results" action={{ label: "Show all keywords", onClick: () => setPicked([]) }} />}
              </TableBody>
            </Table>
            <TablePagination page={page} pageSize={pageSize} totalItems={tableRows.length} onPageChange={setPage} onPageSizeChange={setPageSize} />
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

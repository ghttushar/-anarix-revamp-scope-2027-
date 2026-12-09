import { useMemo, useState } from "react";
import { usePersistentState } from "@/hooks/usePersistentState";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { MultiSearchPicker } from "@/components/bars/MultiSearchPicker";
import { BarChip } from "@/components/bars";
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
const titleOf = (asin: string) => SOV_PRODUCTS.find((p) => p.asin === asin)?.title ?? asin;

export default function ProductSOV() {
  const s = useSovSettings();
  const { dateRange } = useFilter();
  // The page bar's search: products kept (none = every product). Each one is a bar in the chart and its rows in the table.
  const [asins, setAsins] = usePersistentState<string[]>("bi:sov:asins", [SOV_PRODUCTS[0].asin]);
  const [picked, setPicked] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const t = useTableSortPin(["keyword"]);

  const shown = useMemo(() => {
    const kept = asins.filter((a) => SOV_PRODUCTS.some((p) => p.asin === a));
    return kept.length ? kept : SOV_PRODUCTS.map((p) => p.asin);
  }, [asins]);
  const labels = useMemo(() => periodLabels(s.miFrequency, dateRange.to), [s.miFrequency, dateRange.to]);
  const byProduct = useMemo(() => shown.map((a) => ({ asin: a, rows: productSovRows(a, s.miFrequency, dateRange.to) })), [shown, s.miFrequency, dateRange.to]);
  const rows = useMemo(() => byProduct.flatMap((b) => b.rows), [byProduct]);
  // One series per product: its appearance averaged over its keywords.
  const series = shown.map((a, i) => ({ key: a, label: titleOf(a), color: SERIES_COLORS[i % SERIES_COLORS.length] }));
  const data = useMemo(() => {
    const per = byProduct.map((b) => ({ asin: b.asin, points: productSovSeries(b.rows, labels) }));
    return labels.map((label, i) => Object.fromEntries([["label", label], ...per.map((x) => [x.asin, Number(x.points[i]?.appearance ?? 0)])]) as { label: string } & Record<string, number | string>);
  }, [byProduct, labels]);
  const keywords = [...new Set(rows.map((r) => r.keyword))].sort();

  const tableRows = picked.length ? rows.filter((r) => picked.includes(r.keyword)) : rows;
  const ordered = t.sortField ? t.sort(tableRows) : [...tableRows].sort((a, b) => a.asin.localeCompare(b.asin) || a.keyword.localeCompare(b.keyword) || labels.indexOf(a.label) - labels.indexOf(b.label));
  const visible = ordered.slice((page - 1) * pageSize, page * pageSize);


  const download = () =>
    exportCsv(
      `${shown.length === 1 ? shown[0] : `${shown.length}-products`}_product-sov-data.csv`,
      ["ASIN", "Keyword", "Date", "Appearance (%)", "Avg rank", "Avg organic rank", "Avg sponsored rank"],
      ordered.map((r) => [r.asin, r.keyword, r.label, r.appearance, r.avgRank, r.avgOrganicRank ?? "", r.avgSponsoredRank ?? ""]),
      "rows",
    );

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader title="Product Share of Voice" subtitle="How visible each product is on the shelf" />
        <AppTaskbar
          showDateRange
          filters={[s.filters.miFrequency, s.filters.brand]}
          searchSlot={
            <MultiSearchPicker
              items={SOV_PRODUCTS.map((p) => ({ id: p.asin, name: p.title, image: p.image, meta: [{ label: "ASIN", value: p.asin }] }))}
              selected={asins}
              onChange={(ids) => { setAsins(ids); setPicked([]); setPage(1); }}
              noun="products"
              placeholder="Search products…"
            />
          }
        />

        <ChartCard
          title="Appearance"
          context={`${shown.length === 1 ? shown[0] : `${shown.length} products`} · ${frequencyLabel(s.miFrequency)}`}
          info="How often each product showed on its keywords' search pages, averaged over those keywords."
          legend={series}
        >
          {({ height }) => <SovSeriesChart data={data} series={series} kind="bar" height={height} format={(v) => `${v.toFixed(1)}%`} />}
        </ChartCard>

        <div>
          <DataTableToolbar
            searchValue=""
            onSearchChange={() => {}}
            hideSearch
            tools={
              <BarChip
                multiple
                label="Keywords"
                value={picked.length ? picked : keywords}
                onChange={(v) => { setPicked(v.length === keywords.length ? [] : v); setPage(1); }}
                options={keywords.map((k) => ({ value: k, label: k }))}
                menuWidth={280}
              />
            }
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
                    <TableCell className="tabular-nums text-muted-foreground" title={titleOf(r.asin)}>{r.asin}</TableCell>
                    <TableCell {...t.pin("keyword", "font-medium")}>{r.keyword}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">{r.label}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.appearance.toFixed(1)}%</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">{rank(r.avgRank)}</TableCell>
                    <TableCell className="text-right tabular-nums">{rank(r.avgOrganicRank)}</TableCell>
                    <TableCell className="text-right tabular-nums">{rank(r.avgSponsoredRank)}</TableCell>
                  </TableRow>
                ))}
                {rows.length === 0 && <TableEmpty colSpan={7} title="Not seen on any tracked keyword" tip="These products haven't shown up on the search pages of your tracked keywords in this range." />}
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

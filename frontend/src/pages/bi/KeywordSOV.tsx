import { useMemo, useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { MultiSearchPicker } from "@/components/bars/MultiSearchPicker";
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
import { keywordSovRows, keywordSovSeries, periodLabels } from "@/data/mockBI";

const pct = (v: number) => `${v.toFixed(1)}%`;
const SERIES = [
  { key: "organic", label: "Organic SOV", color: SERIES_COLORS[1] },
  { key: "sponsored", label: "Sponsored SOV", color: SERIES_COLORS[0] },
];

export default function KeywordSOV() {
  const s = useSovSettings();
  const { dateRange } = useFilter();
  const [picked, setPicked] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const t = useTableSortPin(["keyword"]);

  const labels = useMemo(() => periodLabels(s.miFrequency, dateRange.to), [s.miFrequency, dateRange.to]);
  const rows = useMemo(() => keywordSovRows(s.brand, s.keywords, s.miFrequency, dateRange.to), [s.brand, s.keywords, s.miFrequency, dateRange.to]);
  const data = useMemo(() => keywordSovSeries(rows, labels), [rows, labels]);

  const tableRows = picked.length ? rows.filter((r) => picked.includes(r.keyword)) : rows;
  // Default order: by keyword, then oldest period first (as the old table read).
  const ordered = t.sortField ? t.sort(tableRows) : [...tableRows].sort((a, b) => a.keyword.localeCompare(b.keyword) || labels.indexOf(a.label) - labels.indexOf(b.label));
  const visible = ordered.slice((page - 1) * pageSize, page * pageSize);

  const download = () =>
    exportCsv(
      `${s.brand}_keyword-sov-data.csv`,
      ["Keyword", "Date", "Products (unique)", "Appearance (%)", "Organic SOV (%)", "Sponsored SOV (%)", "Total SOV (%)"],
      ordered.map((r) => [r.keyword, r.label, r.productCount, r.appearance, r.organicSov, r.sponsoredSov, r.totalSov]),
      "rows",
    );

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader title="Keyword Share of Voice" subtitle="Where you show up for the searches that matter" />
        <AppTaskbar
          showDateRange
          filters={[s.filters.keywords, s.filters.miFrequency, s.filters.brand]}
          searchSlot={<MultiSearchPicker items={s.keywords.map((k) => ({ id: k, name: k }))} selected={picked} onChange={setPicked} noun="keywords" placeholder="Search keywords…" />}
        />

        <ChartCard
          title="Share of voice"
          context={`${s.brand} · ${s.keywords.length === 1 ? s.keywords[0] : `${s.keywords.length} keywords`} · ${frequencyLabel(s.miFrequency)}`}
          info="Your brand's organic and sponsored share of the search page, averaged over the chosen keywords."
          legend={SERIES}
        >
          {({ height }) => <SovSeriesChart data={data} series={SERIES} kind="bar" stacked height={height} format={pct} />}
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
                  <SortableTableHead field="keyword" {...t.sp} {...t.pin("keyword", "min-w-[220px]", true)}>Keyword</SortableTableHead>
                  <SortableTableHead field="label" {...t.sp}>Date</SortableTableHead>
                  <SortableTableHead field="productCount" {...t.sp} align="right" className="text-right">Products</SortableTableHead>
                  <SortableTableHead field="appearance" {...t.sp} align="right" className="text-right">Appearance</SortableTableHead>
                  <SortableTableHead field="organicSov" {...t.sp} align="right" className="text-right">Organic SOV</SortableTableHead>
                  <SortableTableHead field="sponsoredSov" {...t.sp} align="right" className="text-right">Sponsored SOV</SortableTableHead>
                  <SortableTableHead field="totalSov" {...t.sp} align="right" className="text-right">Total SOV</SortableTableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((r) => (
                  <TableRow key={r.id} className="group">
                    <TableCell {...t.pin("keyword", "font-medium")}>{r.keyword}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">{r.label}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.productCount}</TableCell>
                    <TableCell className="text-right tabular-nums">{pct(r.appearance)}</TableCell>
                    <TableCell className="text-right tabular-nums">{pct(r.organicSov)}</TableCell>
                    <TableCell className="text-right tabular-nums">{pct(r.sponsoredSov)}</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">{pct(r.totalSov)}</TableCell>
                  </TableRow>
                ))}
                {tableRows.length === 0 && <TableEmpty colSpan={7} kind="no-results" action={{ label: "Show all keywords", onClick: () => setPicked([]) }} />}
              </TableBody>
            </Table>
            <TablePagination page={page} pageSize={pageSize} totalItems={tableRows.length} onPageChange={setPage} onPageSizeChange={setPageSize} />
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

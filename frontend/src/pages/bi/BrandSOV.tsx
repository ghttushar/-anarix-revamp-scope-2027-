import { useMemo, useRef, useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { MultiSearchPicker } from "@/components/bars/MultiSearchPicker";
import { ChartCard } from "@/components/charts/ChartCard";
import { BarChip } from "@/components/bars";
import { SovMetricStrip } from "@/components/bi/SovMetricStrip";
import { SovSeriesChart, type SovSeries } from "@/components/bi/SovSeriesChart";
import { BrandCoverageTable } from "@/components/bi/BrandCoverageTable";
import { frequencyLabel, useSovSettings } from "@/components/bi/useSovSettings";
import { useFilter } from "@/contexts/FilterContext";
import { SERIES_COLORS, MAX_CHART_SERIES } from "@/lib/constants/metrics";
import { exportCsv } from "@/lib/exportCsv";
import { brandMetrics, brandSovRows, brandSovSeries, previousRangeText } from "@/data/mockBI";

export const brandPageHref = (brand: string) => `/bi/brand-sov/${encodeURIComponent(brand)}`;

const pct = (v: number) => `${v.toFixed(1)}%`;

export default function BrandSOV() {
  const s = useSovSettings();
  const { dateRange } = useFilter();
  const [picked, setPicked] = useState<string[]>([]);
  const [compared, setCompared] = useState<string | null>(null);
  const chartRef = useRef<HTMLDivElement>(null);

  const rows = useMemo(() => brandSovRows(s.keyword, s.position), [s.keyword, s.position]);
  const metrics = useMemo(() => brandMetrics(s.brand, s.keyword, s.position), [s.brand, s.keyword, s.position]);
  // The chart's brands: yours and the top three by default, at most four (the app's chart limit).
  const defaultBrands = useMemo(() => [s.brand, ...rows.map((r) => r.brand).filter((b) => b !== s.brand)].slice(0, MAX_CHART_SERIES), [rows, s.brand]);
  const [chartBrands, setChartBrands] = useState<string[] | null>(null);
  const shown = (chartBrands ?? defaultBrands).filter((b) => rows.some((r) => r.brand === b) || b === s.brand);
  const colorOf = (b: string) => SERIES_COLORS[Math.max(0, rows.findIndex((r) => r.brand === b)) % SERIES_COLORS.length];

  // Comparing a brand draws its organic, sponsored and total SOV beside your brand's total.
  const series: SovSeries[] = compared
    ? [
        { key: s.brand, label: `${s.brand} · total`, color: SERIES_COLORS[0] },
        { key: `${compared}__organic`, label: `${compared} · organic`, color: SERIES_COLORS[1], dashed: true },
        { key: `${compared}__sponsored`, label: `${compared} · sponsored`, color: SERIES_COLORS[2], dashed: true },
        { key: compared, label: `${compared} · total`, color: SERIES_COLORS[3] },
      ]
    : shown.map((b) => ({ key: b, label: b, color: colorOf(b) }));
  const data = useMemo(
    () => brandSovSeries(s.keyword, s.position, s.frequency, dateRange.to, compared ? [s.brand, compared] : shown),
    [s.keyword, s.position, s.frequency, dateRange.to, compared, s.brand, shown.join("|")],
  );

  const tableRows = picked.length ? rows.filter((r) => picked.includes(r.brand) || r.brand === s.brand) : rows;

  const compare = (brand: string) => {
    setCompared((c) => (c === brand ? null : brand));
    chartRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const download = () =>
    exportCsv(
      `brand-sov_${s.keyword.replace(/\s+/g, "-")}.csv`,
      ["Rank", "Brand", "Products", "Appearance (%)", "Organic SOV (%)", "Sponsored SOV (%)", "Total SOV (%)"],
      tableRows.map((r) => [r.rank, r.brand, r.productCount, r.appearance, r.organicSov, r.sponsoredSov, r.totalSov]),
      "brands",
    );

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader title="Brand Share of Voice" subtitle="How often shoppers see your brand, and who's beside you" />
        <AppTaskbar
          showDateRange
          filters={[s.filters.keyword, s.filters.position, s.filters.frequency, s.filters.brand]}
          searchSlot={
            <MultiSearchPicker
              items={rows.map((r) => ({ id: r.brand, name: r.brand, meta: [{ label: "Total SOV", value: pct(r.totalSov) }] }))}
              selected={picked}
              onChange={setPicked}
              noun="brands"
              placeholder="Search brands…"
            />
          }
        />

        <SovMetricStrip metrics={metrics} vs={previousRangeText(dateRange.from, dateRange.to)} />

        <div ref={chartRef} className="scroll-mt-20">
          <ChartCard
            title="Share of voice"
            context={`${s.keyword} · ${frequencyLabel(s.frequency)}`}
            info="Total SOV per brand on this keyword's search page over time."
            controls={
              <>
                {!compared && (
                  <BarChip
                    multiple
                    label="Brands"
                    value={shown}
                    onChange={(v) => setChartBrands(v)}
                    options={rows.map((r) => ({ value: r.brand, label: r.brand, color: colorOf(r.brand) }))}
                    min={1}
                    max={MAX_CHART_SERIES}
                    align="end"
                  />
                )}
                <BarChip
                  label="Compare"
                  value={compared ?? "none"}
                  onChange={(v) => setCompared(v === "none" ? null : v)}
                  options={[{ value: "none", label: "No comparison" }, ...rows.filter((r) => r.brand !== s.brand).map((r) => ({ value: r.brand, label: r.brand }))]}
                  align="end"
                />
              </>
            }
            legend={series.map((x) => ({ key: x.key, label: x.label, color: x.color }))}
          >
            {({ height }) => <SovSeriesChart data={data} series={series} height={height} format={pct} />}
          </ChartCard>
        </div>

        <div>
          <DataTableToolbar
            searchValue=""
            onSearchChange={() => {}}
            hideSearch
            onDownload={download}
          />
          <BrandCoverageTable
            rows={tableRows}
            yourBrand={s.brand}
            compared={compared}
            onCompare={compare}
            brandHref={brandPageHref}
            onClearFilter={() => setPicked([])}
          />
        </div>
      </div>
    </AppLayout>
  );
}

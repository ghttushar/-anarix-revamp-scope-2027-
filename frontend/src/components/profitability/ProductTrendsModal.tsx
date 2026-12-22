import { useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  LineChart, Line, BarChart, Bar, AreaChart, Area,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { ProfitabilityProduct } from "@/types/profitability";
import { useSeriesCues } from "@/components/charts/cues";
import { CardSeriesContext } from "@/components/charts/seriesContext";
import { SERIES_COLORS } from "@/lib/constants/metrics";
import { BarChip } from "@/components/bars";
import { CHART_POPUP_CLASS, ChartBar, ChartLegend, type ChartKind } from "@/components/charts/ChartCard";
import { AXIS, CURSOR_BAND, CURSOR_LINE, ChartTooltip, GRID, seriesGradients, VALUE_AXIS, areaSeries, barSeries, compactCurrency, gradientId, lineSeries } from "@/components/charts/theme";
import { ChartType } from "@/components/charts/ChartContainer";
import { useCurrency } from "@/contexts/CurrencyContext";
import { Check, ChevronsUpDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { ProductThumb } from "@/components/kit/ProductThumb";
import { profitabilityProducts } from "@/data/mockProfitability";
import { cn } from "@/lib/utils";

interface ProductTrendsModalProps {
  product: ProfitabilityProduct | null;
  isOpen: boolean;
  onClose: () => void;
}

const METRICS_OPTIONS = [
  { key: "orderSales", label: "Order Sales", color: SERIES_COLORS[0] },
  { key: "totalSales", label: "Total Sales", color: SERIES_COLORS[1] },
  { key: "commission", label: "Commission on Product", color: SERIES_COLORS[2] },
];

export function ProductTrendsModal({ product: openedWith, isOpen, onClose }: ProductTrendsModalProps) {
  const { formatCurrency } = useCurrency();
  const [frequency, setFrequency] = useState("weekly");
  const cueAt = useSeriesCues();
  const [selectedMetrics, setSelectedMetrics] = useState<string[]>(["orderSales", "totalSales"]);
  const [chartType, setChartType] = useState<ChartType>("line");
  const plotRef = useRef<HTMLDivElement>(null);
  // Series switched off in the legend stay listed but leave the plot (a hook, so above the early return).
  const [hiddenSeries, setHiddenSeries] = useState<string[]>([]);

  // The product can be switched inside the popup; opening it for another row starts from that row again.
  const [picked, setPicked] = useState<ProfitabilityProduct | null>(null);
  const [openedFor, setOpenedFor] = useState(openedWith);
  if (openedWith !== openedFor) {
    setOpenedFor(openedWith);
    setPicked(null);
  }
  const [pickerOpen, setPickerOpen] = useState(false);
  const product = picked ?? openedWith;

  if (!product) return null;

  const weeklyData = product.weeklyData || {};
  const chartData = Object.entries(weeklyData).map(([week, value]) => ({
    week,
    orderSales: value,
    totalSales: value * 1.08,
    commission: value * 0.15,
  }));

  const toggleMetric = (key: string) => {
    setSelectedMetrics((prev) =>
      prev.includes(key) ? prev.filter((m) => m !== key) : [...prev, key]
    );
  };

  const activeOptions = METRICS_OPTIONS.filter((m) => selectedMetrics.includes(m.key));
  const drawnOptions = activeOptions.filter((m) => !hiddenSeries.includes(m.key));

  const tooltipStyle = {
    backgroundColor: "hsl(var(--card))",
    border: "1px solid hsl(var(--border))",
    borderRadius: "8px",
    fontSize: "12px",
  };

  const cueOf = (key: string) => cueAt(activeOptions.findIndex((m) => m.key === key));

  const axes = (
    <>
      <CartesianGrid {...GRID} />
      <XAxis {...AXIS} dataKey="week" minTickGap={16} />
      <YAxis {...VALUE_AXIS} tickFormatter={compactCurrency} />
    </>
  );
  const tip = (bar?: boolean) => (
    <Tooltip cursor={bar ? CURSOR_BAND : CURSOR_LINE} content={<ChartTooltip valueOf={(_, v) => formatCurrency(v)} />} />
  );
  const margin = { top: 8, right: 4, left: 0, bottom: 0 };
  const renderChart = () => (
    <ResponsiveContainer width="100%" height="100%">
      {chartType === "bar" ? (
        <BarChart data={chartData} margin={margin} barGap={2}>
          {axes}
          {tip(true)}
          {drawnOptions.map((m) => <Bar key={m.key} dataKey={m.key} name={m.label} {...barSeries(m.color, cueOf(m.key))} />)}
        </BarChart>
      ) : chartType === "area" ? (
        <AreaChart data={chartData} margin={margin}>
          {seriesGradients(drawnOptions.map((m) => ({ id: gradientId("ptm", m.key), color: m.color, cue: cueOf(m.key) })))}
          {axes}
          {tip()}
          {drawnOptions.map((m) => <Area key={m.key} dataKey={m.key} name={m.label} {...areaSeries(m.color, gradientId("ptm", m.key), cueOf(m.key))} />)}
        </AreaChart>
      ) : (
        <LineChart data={chartData} margin={margin}>
          {axes}
          {tip()}
          {drawnOptions.map((m) => <Line key={m.key} dataKey={m.key} name={m.label} {...lineSeries(m.color, cueOf(m.key))} />)}
        </LineChart>
      )}
    </ResponsiveContainer>
  );

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={CHART_POPUP_CLASS}>
        <CardSeriesContext.Provider value={{ keys: activeOptions.map((m) => m.key), bar: chartType === "bar" }}>
        <DialogHeader>
          <DialogTitle className="text-base">Product Trends</DialogTitle>
          <DialogDescription className="sr-only">View product trends over time</DialogDescription>
        </DialogHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-4">
          {/* Product: the name is a searchable picker, so trends for another product are one pick away. */}
          <div className="flex items-center gap-3">
            <ProductThumb src={product.image} info={{ name: product.name, sku: product.sku, itemId: product.itemId, price: product.price }} />
            <div className="min-w-0">
              <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    aria-label={`Product: ${product.name}. Change product`}
                    className="-mx-1.5 flex max-w-[560px] items-center gap-1.5 rounded-md px-1.5 py-0.5 text-left text-sm font-medium text-foreground transition-colors bg-primary/10 hover:bg-primary/15 data-[state=open]:bg-primary/15"
                  >
                    <span className="line-clamp-1">{product.name}</span>
                    <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-primary-text" />
                  </button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-[420px] p-0">
                  <Command>
                    <CommandInput placeholder="Search by name, item ID or SKU" className="h-9 text-xs" />
                    <CommandList className="max-h-72">
                      <CommandEmpty className="py-6 text-center text-xs text-muted-foreground">No products match.</CommandEmpty>
                      {profitabilityProducts.map((p) => (
                        <CommandItem
                          key={p.id}
                          value={`${p.name} ${p.itemId} ${p.sku}`}
                          onSelect={() => {
                            setPicked(p);
                            setPickerOpen(false);
                          }}
                          className="gap-2.5 py-1.5"
                        >
                          <img src={p.image} alt="" className="h-7 w-7 shrink-0 rounded border border-border object-cover" />
                          <span className="flex min-w-0 flex-1 flex-col">
                            <span className={cn("truncate text-xs", p.id === product.id ? "font-medium text-primary-text" : "text-foreground")}>{p.name}</span>
                            <span className="truncate text-2xs text-muted-foreground">{p.itemId} · {p.sku}</span>
                          </span>
                          {p.id === product.id && <Check className="h-3.5 w-3.5 shrink-0 text-primary-text" />}
                        </CommandItem>
                      ))}
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span>{product.itemId}</span><span>•</span><span>{product.sku}</span><span>•</span><span>{formatCurrency(product.price)}</span>
              </div>
            </div>
          </div>

          {/* The shared chart bar: settings as chips, then the type switch and the ⋯ menu. */}
          <ChartBar
            title="Trend"
            controls={
              <>
                <BarChip
                  multiple
                  label="Metrics"
                  value={selectedMetrics}
                  onChange={setSelectedMetrics}
                  options={METRICS_OPTIONS.map((m) => ({ value: m.key, label: m.label, color: m.color }))}
                  align="end"
                />
                <BarChip
                  value={frequency}
                  onChange={setFrequency}
                  options={["Daily", "Weekly", "Monthly", "Quarterly", "Yearly"].map((f) => ({ value: f.toLowerCase(), label: f }))}
                  align="end"
                />
              </>
            }
            chartType={chartType as ChartKind}
            onChartTypeChange={(k) => setChartType(k as ChartType)}
            chartTypes={["line", "bar", "area"]}
          />

          <div className="flex min-h-0 flex-1 flex-col">
            <div ref={plotRef} className="min-h-0 flex-1">
              {renderChart()}
            </div>
            <ChartLegend
              items={activeOptions.map((m) => ({ key: m.key, label: m.label, color: m.color, active: !hiddenSeries.includes(m.key) }))}
              onToggle={(k) => setHiddenSeries((h) => (h.includes(k) ? h.filter((x) => x !== k) : [...h, k]))}
            />
          </div>
        </div>
        </CardSeriesContext.Provider>
      </DialogContent>
    </Dialog>
  );
}

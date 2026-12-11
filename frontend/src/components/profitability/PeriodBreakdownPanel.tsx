import { ProfitabilitySummary } from "@/types/profitability";
import { BreakdownPanel, BreakdownShare as Share, type BreakdownGroup, type BreakdownLine } from "@/components/kit/BreakdownPanel";
import { useCurrency } from "@/contexts/CurrencyContext";

interface PeriodBreakdownPanelProps {
  summary: ProfitabilitySummary;
  isOpen: boolean;
  onClose: () => void;
}

const pct = (value: number) => `${value.toFixed(1)}%`;

/** A period's View More as an in-screen popup: the same breakdown as the dashboard. */
export function PeriodBreakdownPanel({ summary, isOpen, onClose }: PeriodBreakdownPanelProps) {
  const { formatCurrency: fmt } = useCurrency();

  if (!isOpen) return null;

  const b = summary.breakdown;
  const base = summary.gmv || 1;
  const units = Math.max(summary.units, 1);
  const share = (v: number) => <Share value={(v / base) * 100} />;
  const n = (v: number) => v.toLocaleString();
  const fees = Math.max(0, b.totalExpenses - summary.adCost - b.cogs);

  const groups: BreakdownGroup[] = [
    {
      key: "sales", label: "Sales", value: fmt(summary.gmv),
      children: [
        { key: "organic", label: "Organic", value: fmt(b.organic), extra: share(b.organic) },
        { key: "sp", label: "Sponsored Products", value: fmt(b.sponsoredProducts), extra: share(b.sponsoredProducts) },
        { key: "sb", label: "Sponsored Brands", value: fmt(b.sponsoredBrands), extra: share(b.sponsoredBrands) },
        { key: "sv", label: "Sponsored Video", value: fmt(b.sponsoredVideo), extra: share(b.sponsoredVideo) },
      ],
    },
    {
      key: "orders", label: "Orders", value: n(summary.orders),
      children: [
        { key: "auth", label: "Auth Sales", value: fmt(summary.authSales), extra: share(summary.authSales) },
        { key: "returns", label: "Returns", value: n(summary.returns) },
        { key: "cancelled", label: "Cancelled", value: n(summary.cancelled) },
      ],
    },
    { key: "units", label: "Total Units", value: n(summary.units) },
    { key: "cogs", label: "COGS", value: fmt(b.cogs), extra: share(b.cogs) },
    {
      key: "expenses", label: "Total Expenses", value: fmt(b.totalExpenses), extra: share(b.totalExpenses),
      children: [
        { key: "ad", label: "Ad Cost", value: fmt(summary.adCost), extra: share(summary.adCost) },
        { key: "cogs2", label: "COGS", value: fmt(b.cogs), extra: share(b.cogs) },
        { key: "fees", label: "Fees & other", value: fmt(fees), extra: share(fees) },
      ],
    },
    {
      key: "perUnit", label: "Per unit", value: fmt(summary.netProfit / units),
      children: [
        { key: "gmvU", label: "GMV / unit", value: fmt(summary.gmv / units) },
        { key: "authU", label: "Auth Sales / unit", value: fmt(summary.authSales / units) },
        { key: "adU", label: "Ad Cost / unit", value: fmt(summary.adCost / units) },
        { key: "cogsU", label: "COGS / unit", value: fmt(b.cogs / units) },
        { key: "expU", label: "Expenses / unit", value: fmt(b.totalExpenses / units) },
      ],
    },
  ];

  const footer: BreakdownLine[] = [
    { key: "net", label: "Net Profit", value: fmt(summary.netProfit), tone: summary.netProfit < 0 ? "negative" : "positive" },
    { key: "payout", label: "Estimated Payout", value: fmt(summary.estPayout) },
    { key: "margin", label: "Profit Margin", value: pct((summary.netProfit / base) * 100) },
    { key: "tacos", label: "TACOS", value: pct(b.tacos) },
    { key: "roas", label: "ROAS", value: `${b.roas.toFixed(2)}x` },
    { key: "refund", label: "Refund Rate", value: pct((summary.returns / units) * 100) },
    { key: "cancel", label: "Cancel Rate", value: pct((summary.cancelled / units) * 100) },
  ];

  return (
    <BreakdownPanel
      name="periodBreakdown"
      label={`${summary.dateLabel} breakdown`}
      anchorKey={summary.dateLabel}
      onClose={onClose}
      title={<span title={`${summary.dateLabel} · ${summary.dateRange}`}>{summary.dateLabel}<span className="font-medium"> · {summary.dateRange}</span></span>}
      defaultOpen={["sales"]}
      groups={groups}
      footer={footer}
    />
  );
}

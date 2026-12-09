import { ProfitabilityProduct } from "@/types/profitability";
import { BreakdownPanel, BreakdownShare as Share, type BreakdownGroup, type BreakdownLine } from "@/components/kit/BreakdownPanel";
import { useCurrency } from "@/contexts/CurrencyContext";

interface ProductDetailPanelProps {
  product: ProfitabilityProduct | null;
  isOpen: boolean;
  onClose: () => void;
}

/** A product's More: the dashboard's "Where every dollar went" breakdown, for one product, beside the click. */
export function ProductDetailPanel({ product, isOpen, onClose }: ProductDetailPanelProps) {
  const { formatCurrency: fmt } = useCurrency();

  if (!product || !isOpen) return null;

  const base = product.authSales || 1; // share base: order sales
  const share = (v: number) => <Share value={(Math.abs(v) / base) * 100} />;
  const revenue = product.authSales - product.refundSales - product.cancelledSales;
  const cogsTotal = product.cogs * product.units;
  const expenseRows = [
    { key: "ad", label: "Advertising Cost", value: product.adSpend },
    { key: "commP", label: "Commission on Product", value: product.commissionProduct },
    { key: "commS", label: "Commission on Shipping", value: product.commissionShipping },
    { key: "wfs", label: "WFS Fulfillment Fee", value: product.wfsFulfillmentFee },
    { key: "ship", label: "Shipping Fees", value: product.shippingFees },
    { key: "add", label: "Additional Fee", value: product.additionalFee },
  ];
  const expenses = expenseRows.reduce((a, r) => a + r.value, 0);

  const groups: BreakdownGroup[] = [
    {
      key: "revenue", label: "Revenue", value: fmt(revenue), extra: share(revenue),
      children: [
        { key: "order", label: "Order Sales", value: fmt(product.authSales) },
        { key: "refund", label: "Refund Sales", value: fmt(-product.refundSales), extra: share(product.refundSales), tone: product.refundSales ? "negative" : undefined },
        { key: "cancel", label: "Cancelled Sales", value: fmt(-product.cancelledSales), extra: share(product.cancelledSales), tone: product.cancelledSales ? "negative" : undefined },
      ],
    },
    { key: "gmv", label: "GMV", value: fmt(product.gmv) },
    {
      key: "units", label: "Units", value: product.units.toLocaleString(),
      children: [
        { key: "refundU", label: "Refund Units", value: product.refundUnits.toLocaleString() },
        { key: "cancelU", label: "Cancelled Units", value: product.cancelledUnits.toLocaleString() },
      ],
    },
    {
      key: "cogs", label: "COGS", value: fmt(-cogsTotal), extra: share(cogsTotal),
      children: [
        { key: "perUnit", label: "COGS / unit", value: fmt(product.cogs) },
        { key: "times", label: "Units sold", value: product.units.toLocaleString() },
      ],
    },
    {
      key: "expenses", label: "Total Expenses", value: fmt(-expenses), extra: share(expenses),
      children: expenseRows.map((r) => ({ key: r.key, label: r.label, value: fmt(-r.value), extra: share(r.value) })),
    },
  ];

  const footer: BreakdownLine[] = [
    { key: "net", label: "Net Profit", value: fmt(product.netProfit), tone: product.netProfit < 0 ? "negative" : "positive" },
    { key: "payout", label: "Est. Payout", value: fmt(product.authSales - product.commissionProduct - product.commissionShipping) },
    { key: "margin", label: "Profit Margin", value: product.profitMargin != null ? `${product.profitMargin.toFixed(1)}%` : "–" },
    { key: "price", label: "Price", value: fmt(product.price) },
  ];

  return (
    <BreakdownPanel
      name="productDetail"
      label="Product details"
      anchorKey={product.id}
      onClose={onClose}
      width={420}
      leading={<img src={product.image} alt="" className="h-9 w-9 shrink-0 rounded-md border border-border object-cover" />}
      title={<span title={product.name}>{product.name}</span>}
      subtitle={`${product.itemId} · ${product.sku}`}
      defaultOpen={["revenue"]}
      groups={groups}
      footer={footer}
    />
  );
}

export function splitScroll(_panelOpen: boolean) {
  // Details now open as an in-screen popup (kit/FloatingPanel), so the page keeps its full width.
  return { row: "flex flex-1 min-h-full min-w-0", page: "flex-1 min-w-0 space-y-6" };
}

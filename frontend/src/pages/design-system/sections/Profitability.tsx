import type { ComponentProps, ReactNode } from "react";
import { Pencil, TrendingUp } from "lucide-react";
import { Group, Live, Specimen } from "@/components/design-system/Specimen";
import { noop } from "@/components/design-system/samples";
import { GeographyMap } from "@/components/profitability/GeographyMap";
import { PnLParameterTable } from "@/components/profitability/PnLParameterTable";
import { ProductDetailPanel } from "@/components/profitability/ProductDetailPanel";
import { ProductTrendsModal } from "@/components/profitability/ProductTrendsModal";
import { ProductAction, ProductDetails } from "@/components/profitability/ProductDetails";
import { ProductsPnLTable } from "@/components/profitability/ProductsPnLTable";
import { ProfitabilityPeriodBoard } from "@/components/profitability/ProfitabilityPeriodBoard";
import { COGSEditModal } from "@/components/profitability/COGSEditModal";
import { RegionStatsPanel } from "@/components/profitability/RegionStatsPanel";
import { ScatterPlotChart } from "@/components/profitability/ScatterPlotChart";
import { ScatterTooltipCard } from "@/components/profitability/ScatterTooltipCard";
import { tierOf } from "@/components/profitability/scatterCluster";
import { ProductThumb } from "@/components/kit/ProductThumb";
import { RegionalProductTable } from "@/components/tables/RegionalProductTable";
import { RegionalTable } from "@/components/tables/RegionalTable";
import { geographicalData, pnlData, profitabilityOrders, profitabilityProducts, scatterData } from "@/data/mockProfitability";
import type { CompareMode } from "@/lib/profitability/periods";

const PRODUCT = profitabilityProducts[0];
const FAMILY = profitabilityProducts.slice(0, 7);
const WEEKS = ["Week-05", "Week-04", "Week-02", "Week-01"];

function Board({ compare = "off", half }: { compare?: CompareMode; half?: "first" | "second" }) {
  return (
    <div className={half && (half === "first" ? "ds-only-first" : "ds-only-second")}>
      <ProfitabilityPeriodBoard periodSet="standard" compare={compare} />
    </div>
  );
}

function Periods() {
  return (
    <Group title="Period cards" note="Dashboard. One card is open at a time and its chart sits beside it. The forecast is dashed.">
      <Specimen wide name="First card expanded, with its chart"><Board /></Specimen>
      <Specimen name="Second card expanded" className="w-[728px]" open='[data-period]:nth-of-type(2)'><Board half="first" /></Specimen>
      <Specimen name="All collapsed" className="w-[728px]" open='[data-open="true"]'><Board half="first" /></Specimen>
      <Specimen name="Compare on · Expanded" className="w-[728px]"><Board compare="previous" half="first" /></Specimen>
      <Specimen name="Compare on · Collapsed" className="w-[728px]" open='[data-open="true"]'><Board compare="previous" half="first" /></Specimen>
      <Specimen name="Forecast expanded" className="w-[728px]" open='[data-period="forecast"]'><Board half="first" /></Specimen>
      <Specimen name="Collapsed card under the pointer" className="w-[728px]" open={{ hover: '[data-open="false"]' }}><Board half="first" /></Specimen>
    </Group>
  );
}

function Breakdowns() {
  return (
    <Group title="Breakdown" note="What View More and More open: what it comes to first, then every line.">
      <Specimen name="Period · View More" className="w-[728px]" open='[aria-label^="View more"]'><Board half="second" /></Specimen>
      <Specimen name="Period · Compare on" className="w-[728px]" open='[aria-label^="View more"]'><Board compare="previous" half="second" /></Specimen>
      <Specimen name="Period · Expand all" note="Every line open; the button becomes Collapse all" className="ds-tall w-[728px]" open={['[aria-label^="View more"]', "text=Expand all"]}><Board half="second" /></Specimen>
      <Specimen name="Product · More" note="Opens beside the row that was clicked, and can be dragged" className="w-[420px]"><ProductDetailPanel product={PRODUCT} isOpen onClose={noop} /></Specimen>
      <Specimen name="Product · Expand all" className="w-[420px]" open="text=Expand all"><ProductDetailPanel product={PRODUCT} isOpen onClose={noop} /></Specimen>
    </Group>
  );
}

function Products(props: Partial<ComponentProps<typeof ProductsPnLTable>>) {
  return <div data-table-natural><ProductsPnLTable products={FAMILY} orders={profitabilityOrders.slice(0, 4)} onCogsClick={noop} onTrendsClick={noop} onMoreClick={noop} {...props} /></div>;
}

function ProductTables() {
  return (
    <Group title="Products and orders table">
      <Specimen wide name="Products · Collapsed"><Products /></Specimen>
      <Specimen wide name="Products · Parent expanded" note="Each product has Edit COGS and Trends beside its name" open="tbody tr:first-child button"><Products /></Specimen>
      <Specimen wide name="Products · Compare on" open="tbody tr:first-child button"><Products compare="previous" products={FAMILY.slice(0, 5)} /></Specimen>
      <Specimen wide name="Orders · Collapsed"><Products mode="orders" /></Specimen>
      <Specimen wide name="Orders · Order expanded" open="tbody tr:first-child button"><Products mode="orders" /></Specimen>
      <Specimen wide name="Orders · Cost breakdown expanded" note="Opens from the order's COGS" open='[title^="Where this order"]'><Products mode="orders" /></Specimen>
    </Group>
  );
}

const thumb = <ProductThumb src={PRODUCT.image} info={{ name: PRODUCT.name, sku: PRODUCT.sku, itemId: PRODUCT.itemId, price: PRODUCT.price }} />;

function ProductPopups() {
  return (
    <Group title="Product popups">
      <Specimen name="Product cell and its stock" note="Pointer on the WFS count (FBA on Amazon)" tips className="w-[440px]">
        <ProductDetails product={PRODUCT} actions={<><ProductAction icon={Pencil} label="Edit COGS" onClick={noop} /><ProductAction icon={TrendingUp} label="Trends" onClick={noop} /></>} />
      </Specimen>
      <Specimen name="Product picture" open="button" className="min-w-[300px]">{thumb}</Specimen>
      <Specimen name="Edit COGS" className="w-[400px]"><COGSEditModal product={PRODUCT} isOpen onClose={noop} onSave={noop} /></Specimen>
      <Specimen name="Edit COGS · New value typed" className="w-[400px]" open={{ type: "#cogs-new", value: "4.20" }}><COGSEditModal product={PRODUCT} isOpen onClose={noop} onSave={noop} /></Specimen>
      <Specimen wide name="Trends" className="max-w-[1152px]"><ProductTrendsModal product={PRODUCT} isOpen onClose={noop} /></Specimen>
      <Specimen name="Trends · Changing the product" className="ds-popover-only w-[420px]" open='[aria-label^="Product:"]'><ProductTrendsModal product={PRODUCT} isOpen onClose={noop} /></Specimen>
    </Group>
  );
}

function ProfitAndLoss() {
  return (
    <Group title="Profit & Loss table">
      <Specimen wide name="Collapsed"><PnLParameterTable data={pnlData} weeks={WEEKS} /></Specimen>
      <Specimen wide name="Expanded" open='[aria-label="Expand all"]'><PnLParameterTable data={pnlData} weeks={WEEKS} /></Specimen>
      <Specimen wide name="Compare on"><PnLParameterTable data={pnlData.slice(0, 5)} weeks={WEEKS} compare="previous" /></Specimen>
    </Group>
  );
}

const byTier = (t: "loss" | "mid" | "winner") => scatterData.filter((p) => tierOf(p.profitMargin) === t);
function Card({ tier, count = 1 }: { tier: "loss" | "mid" | "winner"; count?: number }): ReactNode {
  return (
    <div className="relative" style={{ width: 300, height: count > 1 ? 40 + Math.min(count, 7) * 22 + 60 : 156 }}>
      <ScatterTooltipCard points={byTier(tier).slice(0, count)} tier={tier} x={-14} y={8} onAskAan={noop} onViewDetails={noop} />
    </div>
  );
}
const GROUP = "[data-bubble]:has(text)";
const ALONE = "[data-bubble]:not(:has(text))";

function Scatter() {
  return (
    <Group title="Scatter chart" note="Trends. Products close together share one bubble with their count; click it to zoom in until each product has its own dot.">
      <Specimen wide name="Grouped"><ScatterPlotChart data={scatterData} onPointDetail={noop} /></Specimen>
      <Specimen wide name="Grouped · Pointer on a group" open={[{ wait: 1600 }, { hover: GROUP }]}><ScatterPlotChart data={scatterData} onPointDetail={noop} /></Specimen>
      <Specimen wide name="Individual · After clicking a group" open={[{ wait: 1600 }, GROUP]}><ScatterPlotChart data={scatterData} onPointDetail={noop} /></Specimen>
      <Specimen wide name="Individual · Pointer on a product" open={[{ wait: 1600 }, GROUP, { wait: 200 }, { hover: ALONE }]}><ScatterPlotChart data={scatterData} onPointDetail={noop} /></Specimen>
      <Specimen name="Group card · Loss" note="Pointer on a bubble with several products"><Card tier="loss" count={3} /></Specimen>
      <Specimen name="Group card · Mid"><Card tier="mid" count={5} /></Specimen>
      <Specimen name="Group card · Winner"><Card tier="winner" count={8} /></Specimen>
      <Specimen name="Product card · Loss" note="Pointer on one product: its details, or Ask Ann about it"><Card tier="loss" /></Specimen>
      <Specimen name="Product card · Mid"><Card tier="mid" /></Specimen>
      <Specimen name="Product card · Winner"><Card tier="winner" /></Specimen>
    </Group>
  );
}

function Regions() {
  return (
    <Group title="Geographical">
      <Specimen preview wide name="Map and region details">
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2"><Live value="USA">{(v, set) => <GeographyMap selectedRegion={v} onRegionSelect={set} />}</Live></div>
          <RegionStatsPanel region={geographicalData[0]} dateRange="Dec 1 - Dec 14, 2026" />
        </div>
      </Specimen>
      <Specimen preview wide name="Regions · Expanded" open="tbody tr:first-child button"><div data-table-natural><RegionalTable data={geographicalData} /></div></Specimen>
      <Specimen preview wide name="Products by region"><div data-table-natural><RegionalProductTable /></div></Specimen>
    </Group>
  );
}

export default function Profitability() {
  return (
    <>
      <Periods />
      <Breakdowns />
      <ProductTables />
      <ProductPopups />
      <ProfitAndLoss />
      <Scatter />
      <Regions />
    </>
  );
}

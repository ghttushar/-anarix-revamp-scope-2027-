import { useState } from "react";
import { AdBulkActions } from "@/components/advertising/AdBulkActions";
import { AddKeywordTargetModal } from "@/components/advertising/AddKeywordTargetModal";
import { AdGroupInfoCard } from "@/components/advertising/AdGroupInfoCard";
import { CampaignInfoCard } from "@/components/advertising/CampaignInfoCard";
import { CampaignTypeMark } from "@/components/advertising/CampaignTypeMark";
import { DEFAULT_IMPACT_METRICS, ImpactMetricMultiSelect } from "@/components/advertising/ImpactMetricMultiSelect";
import { InlineKPIStrip } from "@/components/advertising/InlineKPIStrip";
import { MatchTypePicker, type MatchTypesValue } from "@/components/advertising/MatchTypePicker";
import { TargetingArchiveTable, TargetingHistoryTable } from "@/components/advertising/TargetingActionsLog";
import { TargetingBulkActions } from "@/components/advertising/TargetingBulkActions";
import { ChartCard } from "@/components/charts/ChartCard";
import { ImpactLegend, ImpactLineChart } from "@/components/charts/ImpactLineChart";
import { PerformanceChart } from "@/components/charts/PerformanceChart";
import { Group, Live, Specimen } from "@/components/design-system/Specimen";
import { noop, PREVIOUS, RANGE } from "@/components/design-system/samples";
import { EditNumber } from "@/components/tables/AdEntityTable";
import { BudgetInput } from "@/components/tables/BudgetInput";
import { ImpactTable } from "@/components/tables/ImpactTable";
import { TagsProvider } from "@/contexts/TagsContext";
import { mockAdGroups } from "@/data/mockAdGroups";
import { mockCampaigns, mockChartData } from "@/data/mockCampaigns";
import { mockImpactCampaigns } from "@/data/mockImpactData";
import { mockKeywords } from "@/data/mockKeywords";
import { mockSearchTerms } from "@/data/mockSearchTerms";
import { mockTargetAdGroups, mockTargetCampaigns, mockTargetingArchive, mockTargetingHistory } from "@/data/mockTargetingActions";
import type { AdTab } from "@/lib/adTableConfig";
import type { ImpactMetricKey } from "@/lib/utils/impactSeries";
import CreationActivity, { ActivityButton } from "@legacy/app/components/pages/advertising-page/campaign-creator/steps/creation-activity";
import { SEED_RUNS } from "@legacy/app/components/pages/advertising-page/campaign-creator/steps/creation-runs.mock";
import RetryDialog from "@legacy/app/components/pages/advertising-page/campaign-creator/steps/retry-dialog";
import { LegacyPage } from "@legacy/shell/legacy-page";
import "@legacy/app/components/pages/advertising-page/campaign-creator/campaign-creator.css";
import { KPIS, METRICS } from "../kpiSamples";

const CAMPAIGN = mockCampaigns[0];
const AD_GROUP = mockAdGroups[0];

function Kpis() {
  return <InlineKPIStrip items={KPIS} availableMetrics={METRICS} onMetricChange={noop} />;
}

function Overview() {
  return (
    <Group title="KPI strip and chart" note="Campaign Manager. Each metric's short colored line is its line in the chart.">
      <Specimen wide name="One card">
        <div data-kpi-chart className="overflow-hidden rounded-lg border border-border bg-card">
          <Kpis />
          <PerformanceChart data={mockChartData} selectedMetrics={["adSpend", "adSales", "roas", "impressions"]} className="rounded-none border-0 border-t" />
        </div>
      </Specimen>
      <Specimen wide name="Changing a metric" note="Same width as its card" open="[data-kpi-card] button"><div className="overflow-hidden rounded-lg border border-border"><Kpis /></div></Specimen>
    </Group>
  );
}

function Settings() {
  return (
    <Group title="Campaign and ad group settings" note="The summary bar unfolds into the form in place; Save or Cancel folds it back.">
      <Specimen wide name="Campaign · Collapsed"><CampaignInfoCard campaign={CAMPAIGN} /></Specimen>
      <Specimen wide name="Campaign · Expanded" open="text=Edit"><CampaignInfoCard campaign={CAMPAIGN} /></Specimen>
      <Specimen wide name="Campaign · Unsaved changes" open={["text=Edit", { type: "#cs-budget", value: "275" }]}><CampaignInfoCard campaign={CAMPAIGN} /></Specimen>
      <Specimen wide name="Campaign · With errors" open={["text=Edit", { type: "#cs-name", value: "" }, { type: "#cs-budget", value: "" }, "text=Save"]}><CampaignInfoCard campaign={CAMPAIGN} /></Specimen>
      <Specimen wide name="Ad group · Collapsed"><AdGroupInfoCard adGroup={AD_GROUP} /></Specimen>
      <Specimen wide name="Ad group · Expanded" open="text=Edit"><AdGroupInfoCard adGroup={AD_GROUP} /></Specimen>
    </Group>
  );
}

function bulk(tab: AdTab, rows: { id: string }[]) {
  return <AdBulkActions tab={tab} rows={rows} selectedIds={rows.slice(0, 2).map((r) => r.id)} onBulkUpdate={noop} />;
}

function Small() {
  return (
    <Group title="Small parts">
      <Specimen name="Targeting type"><div className="flex items-center gap-3"><CampaignTypeMark type="auto" /><CampaignTypeMark type="manual" /><CampaignTypeMark type="auto" variant="text" /><CampaignTypeMark type="manual" variant="text" /></div></Specimen>
      <Specimen name="Bid cell, in edit mode" className="w-[120px]"><EditNumber value={1.25} label="Bid" onCommit={noop} /></Specimen>
      <Specimen name="Budget cell" className="w-[120px]"><BudgetInput value={150} onCommit={noop} /></Specimen>
      <Specimen name="Budget cell · Over the limit" className="w-[120px]" open={{ type: "input", value: "900" }}><BudgetInput value={150} onCommit={noop} /></Specimen>
      <Specimen name="Bulk edit · Ad groups"><div className="flex items-center gap-1">{bulk("ad-groups", mockAdGroups)}</div></Specimen>
      <Specimen name="Bulk edit · Search terms"><div className="flex items-center gap-1">{bulk("search-terms", mockSearchTerms)}</div></Specimen>
      <Specimen name="Adjust bid" note="Keywords, product targets and ad groups" surfaceOnly className="w-[300px]" open='[aria-label="Adjust bid"]'>{bulk("keywords", mockKeywords)}</Specimen>
      <Specimen name="Add as keyword" note="Search terms" surfaceOnly className="w-[300px]" open='[aria-label="Add as keyword"]'>{bulk("search-terms", mockSearchTerms)}</Specimen>
    </Group>
  );
}

const MATCHES: MatchTypesValue = { broad: { selected: true, bid: 0.85 }, exact: { selected: true, bid: 1.2 }, phrase: { selected: false, bid: 0.95 } };
const bulkTargets = (
  <div className="flex items-center gap-1">
    <TargetingBulkActions count={3} showMatchTypes showBids canArchive campaigns={mockTargetCampaigns} adGroups={mockTargetAdGroups} onMatchTypes={noop} onBids={noop} onTermType={noop} onTarget={noop} onArchive={noop} />
  </div>
);

function Targeting() {
  return (
    <Group title="Targeting Actions">
      <Specimen name="Match types with bids"><Live value={MATCHES}>{(v, set) => <MatchTypePicker value={v} onChange={set} />}</Live></Specimen>
      <Specimen name="Match types only"><Live value={MATCHES}>{(v, set) => <MatchTypePicker value={v} onChange={set} part="types" />}</Live></Specimen>
      <Specimen name="Bids only"><Live value={MATCHES}>{(v, set) => <MatchTypePicker value={v} onChange={set} part="bids" />}</Live></Specimen>
      <Specimen name="Product targets"><Live value={MATCHES}>{(v, set) => <MatchTypePicker value={v} onChange={set} kind="product" />}</Live></Specimen>
      <Specimen name="Read only"><MatchTypePicker value={MATCHES} readOnly /></Specimen>
      <Specimen name="Bulk edit">{bulkTargets}</Specimen>
      <Specimen name="Term type" surfaceOnly className="w-[300px]" open='[aria-label="Term type"]'>{bulkTargets}</Specimen>
      <Specimen name="Target" surfaceOnly className="w-[300px]" open='[aria-label="Target"]'>{bulkTargets}</Specimen>
      <Specimen name="Match types" surfaceOnly className="w-[300px]" open='[aria-label="Match types"]'>{bulkTargets}</Specimen>
      <Specimen name="Bids" surfaceOnly className="w-[300px]" open='[aria-label="Bids"]'>{bulkTargets}</Specimen>
      <Specimen name="Add keywords" className="w-[600px]"><AddKeywordTargetModal isOpen onClose={noop} onAdd={noop} /></Specimen>
      <Specimen wide name="History"><div data-table-natural><TargetingHistoryTable rows={mockTargetingHistory.slice(0, 5)} searching={false} onClearSearch={noop} /></div></Specimen>
      <Specimen wide name="Archive"><div data-table-natural><TargetingArchiveTable rows={mockTargetingArchive.slice(0, 4)} searching={false} onClearSearch={noop} onBack={noop} /></div></Specimen>
    </Group>
  );
}

function ImpactChart() {
  const [metrics, setMetrics] = useState<ImpactMetricKey[]>(DEFAULT_IMPACT_METRICS);
  return (
    <ChartCard title="Performance Comparison" context="Showing all 5 items" height={280} controls={<ImpactMetricMultiSelect selected={metrics} onChange={setMetrics} />} footer={<ImpactLegend metrics={metrics} />}>
      {({ height }) => <ImpactLineChart items={mockImpactCampaigns} previous={PREVIOUS} impact={RANGE} metrics={metrics} height={height} />}
    </ChartCard>
  );
}

function Impact() {
  return (
    <Group title="Impact Analysis" note="Before is the dashed line, after is the solid one. Its date picker is under Date pickers.">
      <Specimen wide name="Comparison chart"><ImpactChart /></Specimen>
      <Specimen wide name="Comparison chart · Pointer on a day" open={[{ wait: 900 }, { over: ".recharts-wrapper", x: 0.6, y: 0.4 }]}><ImpactChart /></Specimen>
      <Specimen name="Metrics" note="Up to four. The ones without data yet say so." surfaceOnly open="text=Metrics"><ImpactChart /></Specimen>
      <Specimen wide name="Comparison table"><div data-table-natural><ImpactTable data={mockImpactCampaigns} level="campaigns" previous={PREVIOUS} impact={RANGE} hideSelection showDeltas /></div></Specimen>
    </Group>
  );
}

const access = SEED_RUNS.find((r) => r.category === "access");

function Activity() {
  return (
    <Group title="Creation activity" note="Campaign Creator. Jobs still running, or that didn't finish.">
      <Specimen name="Button"><ActivityButton processing={1} failed={2} onClick={noop} /></Specimen>
      <Specimen wide name="Page"><div data-table-natural><LegacyPage subHeader={false} themed><CreationActivity runs={SEED_RUNS} onRetry={noop} /></LegacyPage></div></Specimen>
      <Specimen wide name="Nothing running"><LegacyPage subHeader={false} themed><CreationActivity runs={[]} onRetry={noop} /></LegacyPage></Specimen>
      {access && <Specimen name="Reconnect account" className="w-[520px]"><RetryDialog run={access} onClose={noop} onReconnect={noop} /></Specimen>}
    </Group>
  );
}

export default function Advertising() {
  return (
    <TagsProvider>
      <Overview />
      <Settings />
      <Small />
      <Targeting />
      <Impact />
      <Activity />
    </TagsProvider>
  );
}

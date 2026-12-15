import { ChartBarHorizontalIcon, HourglassMediumIcon, StackSimpleIcon } from '@phosphor-icons/react';
import { useNavigate } from 'react-router-dom';
import { useCogs } from '@/components/cogs/CogsStore';
import { useValuation } from '@/components/cogs/CogsReports';
import { CogsByProduct, CostMix, InventoryAge, type CogsRank } from '@/components/cogs/CogsViews';
import { TODAY, addDays } from '@/lib/cogs';
import { MiniSelect } from '../../controls';
import type { Option, WidgetBodyProps, WidgetConfig, WidgetDefinition } from '../../dashboard.types';

// COGS nuggets, from the same costs as Profitability › COGS: which products the cost comes from, what a unit's cost is
// made of, and how old the FIFO stock is. The range sits in the nugget's header; other settings inside the nugget.

const CTA = { label: 'Open COGS', to: '/profitability/cogs' };
const RANGES: Option[] = [
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
];
const RANKS: Option<CogsRank>[] = [
  { value: 'net', label: 'Net COGS' },
  { value: 'units', label: 'Units sold' },
  { value: 'unit', label: 'Avg unit cost' },
];
const TOPS: Option[] = [{ value: '5', label: 'Top 5' }, { value: '8', label: 'Top 8' }];

const rangeOf = (c: WidgetConfig) => (RANGES.some((r) => r.value === c.range) ? String(c.range) : '30');
const rangeLabel = (c: WidgetConfig) => RANGES.find((r) => r.value === rangeOf(c))!.label;
const span = (c: WidgetConfig) => ({ from: addDays(TODAY, -(Number(rangeOf(c)) - 1)), to: TODAY });
const RANGE_HEADER = { key: 'range', label: 'Range', options: RANGES };

function ByProductBody({ config, onConfig, preview }: WidgetBodyProps) {
  const { pricing, data } = useCogs();
  const navigate = useNavigate();
  const rank = (RANKS.find((r) => r.value === config.rank)?.value ?? 'net') as CogsRank;
  const top = config.top === '8' ? 8 : 5;
  const { from, to } = span(config);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex items-center gap-1.5">
        <MiniSelect variant="chip" label="Rank by" value={rank} options={RANKS} onChange={(v) => onConfig({ rank: v })} disabled={preview} />
        <MiniSelect variant="chip" label="Show" value={String(top)} options={TOPS} onChange={(v) => onConfig({ top: v })} disabled={preview} />
      </div>
      <CogsByProduct pricing={pricing} data={data} from={from} to={to} rank={rank} top={top} onPick={preview ? undefined : (sku) => navigate(`/profitability/cogs?sku=${encodeURIComponent(sku)}`)} />
    </div>
  );
}

function CostMixBody({ config }: WidgetBodyProps) {
  const { pricing, data } = useCogs();
  const { from, to } = span(config);
  return <CostMix pricing={pricing} data={data} from={from} to={to} />;
}

function InventoryAgeBody() {
  const valuation = useValuation('');
  return <InventoryAge batches={valuation.flatMap((v) => v.batches)} />;
}

export const COGS_WIDGETS: WidgetDefinition[] = [
  {
    kind: 'cogs-by-product',
    title: 'COGS by product',
    category: 'COGS',
    summary: 'Products ranked by what they cost you, coloured by cost method.',
    description: 'Which products your cost of goods comes from. Click one to open its costs.',
    logic: 'Net COGS = cost of units sold − returns credited + shrinkage, per product, over the range. Avg unit cost = COGS ÷ units sold.',
    dataPoints: ['Net COGS', 'Units sold', 'Avg unit cost', 'Cost method'],
    size: { w: 4, h: 9, minW: 3, minH: 7 },
    defaults: { range: '30', rank: 'net', top: '5' },
    header: RANGE_HEADER,
    fields: [],
    describe: (c) => `${RANKS.find((r) => r.value === c.rank)?.label ?? 'Net COGS'} · ${rangeLabel(c)}`,
    link: CTA,
    icon: ChartBarHorizontalIcon,
    Body: ByProductBody,
    isNew: true,
    availability: 'Amazon and Walmart',
    art: 'list',
  },
  {
    kind: 'cogs-cost-mix',
    title: 'Cost mix',
    category: 'COGS',
    summary: 'What a unit’s cost is made of: product, freight, duties, prep and other.',
    description: 'Your cost of goods split into the cost parts you entered, so you can see what drives it.',
    logic: 'Each unit sold is priced from its period or FIFO batch; its parts are added up over the range. Catalog costs have no parts; oversold units use the oversold policy.',
    dataPoints: ['Product cost', 'Freight', 'Duties and tariffs', 'Prep and packaging', 'Other'],
    size: { w: 4, h: 9, minW: 3, minH: 7 },
    defaults: { range: '30' },
    header: RANGE_HEADER,
    fields: [],
    describe: (c) => rangeLabel(c),
    link: CTA,
    icon: StackSimpleIcon,
    Body: CostMixBody,
    isNew: true,
    availability: 'Amazon and Walmart',
    art: 'split',
  },
  {
    kind: 'cogs-inventory-age',
    title: 'Inventory age',
    category: 'COGS',
    summary: 'Value of FIFO stock on hand, by how long ago each batch arrived.',
    description: 'Older stock ties up cash. See how much of your FIFO stock has been sitting a while.',
    logic: 'Units left in each FIFO batch × that batch’s unit cost, grouped by days since the batch was received.',
    dataPoints: ['FIFO batches', 'Units left', 'Unit cost', 'Received date'],
    size: { w: 4, h: 9, minW: 3, minH: 7 },
    defaults: {},
    fields: [],
    describe: () => 'FIFO stock on hand today',
    link: CTA,
    icon: HourglassMediumIcon,
    Body: InventoryAgeBody,
    isNew: true,
    availability: 'Amazon and Walmart',
    art: 'stats',
  },
];

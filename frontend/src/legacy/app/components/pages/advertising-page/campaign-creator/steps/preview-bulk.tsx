import { useState, type ReactNode } from 'react';
import { Gavel, LayoutPanelTop, TextCursorInput, Trash2, Wallet } from 'lucide-react';
import { BarIconButton } from '@/components/bars';
import { HoldButton } from '@/components/motion/HoldButton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { BIDDING_STRATEGIES, formatCurrency, type BiddingStrategy, type CcCampaign, type Marketplace, type PlacementAdjust } from '../campaign-creator.types';
import { round2 } from './budget-math';

/** What a bulk action does to each ticked campaign (or, for remove, null to drop it). */
export type BulkEdit = (c: CcCampaign, ticked: CcCampaign[]) => CcCampaign | null;

type Panel = 'budget' | 'bidding' | 'placement' | 'name';
const PLACEMENTS: { key: keyof PlacementAdjust; label: string }[] = [
  { key: 'top', label: 'Top of search' },
  { key: 'product', label: 'Product pages' },
  { key: 'rest', label: 'Rest of search' },
];

/**
 * Bulk actions for the Preview step's campaigns, one per editable column (budget, bidding strategy, placement,
 * name) plus remove. Same look as Campaign Manager's bulk actions: icon + name buttons in the toolbar's Bulk actions
 * strip, each opening a small panel that applies to the ticked campaigns.
 */
export function PreviewBulkActions({ ticked, total, marketplace, onApply }: {
  ticked: CcCampaign[];
  total: number;
  marketplace: Marketplace | null;
  onApply: (edit: BulkEdit, message: string) => void;
}) {
  const [open, setOpen] = useState<Panel | null>(null);
  const [budgetMode, setBudgetMode] = useState<'set' | 'split'>('set');
  const [amount, setAmount] = useState('');
  const [bidding, setBidding] = useState<BiddingStrategy | null>(null);
  const [placement, setPlacement] = useState<Record<keyof PlacementAdjust, string>>({ top: '', product: '', rest: '' });
  const [nameMode, setNameMode] = useState<'prefix' | 'suffix'>('prefix');
  const [nameText, setNameText] = useState('');

  const count = ticked.length;
  const none = count === 0;
  const nouns = `${count} campaign${count === 1 ? '' : 's'}`;
  const hint = none ? 'Tick campaigns first' : `Applies to ${nouns}`;
  const dim = none ? 'opacity-45 hover:bg-transparent hover:text-muted-foreground cursor-not-allowed' : undefined;
  const amazon = marketplace !== 'walmart';

  const popover = (key: Panel) => ({
    open: open === key,
    onOpenChange: (o: boolean) => {
      if (o && none) return;
      setOpen(o ? key : null);
    },
  });

  const panel = (title: string, body: ReactNode, apply: () => void, disabled = false) => (
    <PopoverContent className="w-64 space-y-3 p-3" align="end">
      <div>
        <p className="text-xs font-medium text-foreground">{title}</p>
        <p className="text-2xs text-muted-foreground">Applies to {nouns}</p>
      </div>
      {body}
      <div className="flex justify-end gap-1">
        <Button variant="text" size="xs" onClick={() => setOpen(null)}>Cancel</Button>
        <Button size="xs" onClick={apply} disabled={disabled}>Apply</Button>
      </div>
    </PopoverContent>
  );

  /** Two-way switch inside a panel. */
  const segmented = <T extends string>(value: T, set: (v: T) => void, items: [T, string][]) => (
    <div className="grid grid-cols-2 gap-1 rounded-md bg-track p-0.5">
      {items.map(([v, label]) => (
        <button
          key={v} type="button" onClick={() => set(v)}
          className={cn('h-7 rounded-[5px] text-xs font-medium transition-colors', value === v ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}
        >
          {label}
        </button>
      ))}
    </div>
  );

  const run = (edit: BulkEdit, message: string) => {
    onApply(edit, message);
    setOpen(null);
  };

  const amountNum = Number(amount);
  const amountOk = amount.trim() !== '' && Number.isFinite(amountNum) && amountNum >= 1;
  const tickedTotal = round2(ticked.reduce((s, c) => s + c.dailyBudget, 0));
  const placementVals = PLACEMENTS.map((p) => placement[p.key].trim());
  const placementOk = placementVals.some(Boolean) && placementVals.every((v) => v === '' || (Number(v) >= 0 && Number(v) <= 900));
  const strategies = BIDDING_STRATEGIES[marketplace ?? 'amazon'];
  const removeAll = count > 0 && count === total;

  return (
    <>
      <Popover {...popover('budget')}>
        <PopoverTrigger asChild>
          <BarIconButton data-write-action icon={Wallet} name="Budget" label="Daily budget" hint={hint} aria-disabled={none} className={dim} />
        </PopoverTrigger>
        {panel(
          'Daily budget',
          <div className="space-y-2">
            {segmented<'set' | 'split'>(budgetMode, setBudgetMode, [['set', 'Same for each'], ['split', 'Split evenly']])}
            {budgetMode === 'set' ? (
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="w-16 shrink-0">Each gets</span>
                <span className="relative flex-1">
                  <span className="pointer-events-none absolute left-2.5 top-1/2 z-10 -translate-y-1/2 text-xs text-muted-foreground">$</span>
                  <Input type="number" min={1} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className="h-8 pl-5 text-xs" aria-label="Daily budget per campaign" autoFocus />
                </span>
              </label>
            ) : (
              <p className="m-0 text-2xs text-muted-foreground">
                Shares their {formatCurrency(tickedTotal)} equally: {formatCurrency(count ? round2(tickedTotal / count) : 0)} each. The plan total stays the same.
              </p>
            )}
          </div>,
          () => budgetMode === 'set'
            ? run((c) => ({ ...c, dailyBudget: round2(amountNum) }), `Budget set to ${formatCurrency(amountNum)}`)
            : run((c) => ({ ...c, dailyBudget: round2(tickedTotal / count) }), 'Budget split evenly'),
          budgetMode === 'set' && !amountOk,
        )}
      </Popover>

      <Popover {...popover('bidding')}>
        <PopoverTrigger asChild>
          <BarIconButton data-write-action icon={Gavel} name="Bidding" label="Bidding strategy" hint={hint} aria-disabled={none} className={dim} />
        </PopoverTrigger>
        {panel(
          'Bidding strategy',
          <div className="space-y-0.5" role="radiogroup" aria-label="Bidding strategy">
            {strategies.map((b) => (
              <button
                key={b} type="button" role="radio" aria-checked={bidding === b} onClick={() => setBidding(b)}
                className={cn('flex w-full items-center gap-2 rounded px-1.5 py-1.5 text-left text-xs hover:bg-hover', bidding === b ? 'text-foreground' : 'text-muted-foreground')}
              >
                <span className={cn('grid size-3.5 shrink-0 place-items-center rounded-full border', bidding === b ? 'border-primary' : 'border-border')}>
                  {bidding === b && <span className="size-1.5 rounded-full bg-primary" />}
                </span>
                {b}
              </button>
            ))}
          </div>,
          () => bidding && run((c) => ({ ...c, biddingStrategy: bidding }), `Bidding set to ${bidding}`),
          !bidding,
        )}
      </Popover>

      {amazon && (
        <Popover {...popover('placement')}>
          <PopoverTrigger asChild>
            <BarIconButton data-write-action icon={LayoutPanelTop} name="Placement" label="Adjust bids by placement" hint={hint} aria-disabled={none} className={dim} />
          </PopoverTrigger>
          {panel(
            'Adjust bids by placement',
            <div className="space-y-1.5">
              {PLACEMENTS.map((p) => (
                <label key={p.key} className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="flex-1">{p.label}</span>
                  <span className="relative w-24">
                    <Input
                      type="number" min={0} max={900} placeholder="No change" value={placement[p.key]}
                      onChange={(e) => setPlacement((v) => ({ ...v, [p.key]: e.target.value }))}
                      className="h-8 pr-6 text-xs" aria-label={`${p.label} adjustment`}
                    />
                    <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">%</span>
                  </span>
                </label>
              ))}
              <p className="m-0 text-2xs text-muted-foreground">0 to 900%. Leave a field empty to keep each campaign's own value.</p>
            </div>,
            () => run((c) => {
              const base = c.placement ?? { top: null, product: null, rest: null };
              const next = { ...base };
              PLACEMENTS.forEach((p) => { if (placement[p.key].trim() !== '') next[p.key] = Number(placement[p.key]); });
              return { ...c, placement: next };
            }, 'Placement adjustments set'),
            !placementOk,
          )}
        </Popover>
      )}

      <Popover {...popover('name')}>
        <PopoverTrigger asChild>
          <BarIconButton data-write-action icon={TextCursorInput} name="Name" label="Add to campaign names" hint={hint} aria-disabled={none} className={dim} />
        </PopoverTrigger>
        {panel(
          'Add to campaign names',
          <div className="space-y-2">
            {segmented<'prefix' | 'suffix'>(nameMode, setNameMode, [['prefix', 'At the start'], ['suffix', 'At the end']])}
            <Input value={nameText} onChange={(e) => setNameText(e.target.value)} placeholder={nameMode === 'prefix' ? 'e.g. Q1_' : 'e.g. _Launch'} className="h-8 text-xs" aria-label="Text to add" autoFocus />
            {ticked[0] && nameText && (
              <p className="m-0 truncate text-2xs text-muted-foreground" title="Preview of the first ticked campaign">
                {nameMode === 'prefix' ? nameText + ticked[0].name : ticked[0].name + nameText}
              </p>
            )}
          </div>,
          () => run((c) => ({ ...c, name: (nameMode === 'prefix' ? nameText + c.name : c.name + nameText).slice(0, 255) }), 'Names updated'),
          !nameText.trim(),
        )}
      </Popover>

      <HoldButton
        aria-label={removeAll ? 'Keep at least one campaign' : 'Hold to remove the ticked campaigns from the plan'}
        disabled={none || removeAll}
        onConfirm={() => run(() => null, `${nouns} removed from the plan`)}
      >
        <Trash2 className="h-3.5 w-3.5" /> Remove
      </HoldButton>
    </>
  );
}

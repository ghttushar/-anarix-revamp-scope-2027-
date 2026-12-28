import { GearSixIcon } from '@phosphor-icons/react';
import { useState, type ReactNode } from 'react';
import type { Scope } from '../product-groups';
import { BIDDING_STRATEGIES, DEFAULT_BIDDING, formatCurrency, type BiddingStrategy, type CcCampaign, type CcDraft, type CcProduct, type NamingSettings, type PlacementAdjust } from '../campaign-creator.types';
import { DEFAULT_NAMING } from '../campaign-creator.types';
import { Panel } from '../ccd-design';
import { TextButton } from '../campaign-creator-ui';
import { Checkbox } from '@/components/ui/checkbox';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow, TableTotalsRow } from '@/components/ui/table';
import { TableEmpty } from '@/components/kit/EmptyState';
import { CounterInput, MATCH_LABEL, NumField, PlacementCell, campaignLabel, typesOf } from './preview-cells';
import { rulesForCampaign } from './preview-rules';
import { TargetingPopup } from './preview-targets';
import NamingPopup from './preview-naming';
import { applyNaming } from './naming';
import { allocateByWeights, allocationGap, allocationMatches, round2, withShares } from './budget-math';
import { DataTableToolbar } from '@/components/advertising/DataTableToolbar';
import { toast } from '@/lib/toast';
import { PreviewBulkActions, type BulkEdit } from './preview-bulk';

/** Editing a failed job: why the marketplace rejected a campaign, shown under its name, and a one-click fix if there is one. */
export interface RowIssue { message: string; fix?: { label: string; onClick: () => void } }

// Sections 8.3 to 8.6 as one flat table: a row per campaign with its budget, bidding and targeting.
// The pencil on Targeting type opens the keyword popup. Section 8.7.7: a campaign's Rules sit under its name.

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const sum = (list: number[]) => list.reduce((s, n) => s + n, 0);
const PencilIcon = () => <svg width={14} height={14} viewBox="0 0 16 16" fill="none" aria-hidden><path d="M2.5 13.5l.7-3 7.6-7.6a1.4 1.4 0 0 1 2 0l.3.3a1.4 1.4 0 0 1 0 2l-7.6 7.6z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const SettingsIcon = () => <GearSixIcon size={16} aria-hidden />;
const NO_PLACEMENT: PlacementAdjust = { top: null, product: null, rest: null };

export default function CampaignsTable({ draft, campaigns, selectedProducts, shownScope, onCommit, onApplyNaming, selection: pickSelection, action, issueRows, bulkEdit = false }: {
  /** The group whose campaigns the table shows (picked at the top of the page); left out when there are no groups. */
  draft: CcDraft; campaigns: CcCampaign[]; selectedProducts: CcProduct[]; shownScope?: Scope; onCommit: (next: CcCampaign[]) => void;
  onApplyNaming: (naming: NamingSettings, next: CcCampaign[]) => void;
  /** Keywords: a checkbox per campaign, picking the campaigns targets are added to. */
  selection?: { ids: Set<string>; onChange: (update: (ids: Set<string>) => Set<string>) => void };
  /** Keywords: shown in place of the Naming settings gear. */
  action?: ReactNode;
  /** Editing a failed job: the rejected campaigns, by id, with what to fix (the row is marked red). */
  issueRows?: Record<string, RowIssue>;
  /** Preview: a tick column and a Bulk actions toolbar, always shown. */
  bulkEdit?: boolean;
}) {
  const overall = draft.dailyBudget;
  // Bid adjustments by placement are an Amazon setting; Walmart sets bid multipliers on Objectives instead.
  const amazon = draft.marketplace !== 'walmart';
  const [editingId, setEditingId] = useState<string | null>(null);
  const [namingOpen, setNamingOpen] = useState(false);
  const visible = shownScope ? campaigns.filter((c) => c.groupName === shownScope.name) : campaigns;

  // Preview bulk actions: always on here (no Edit table toggle): a tick column, and the actions apply to the ticked campaigns.
  const [bulkIds, setBulkIds] = useState<Set<string>>(new Set());
  const selection = pickSelection ?? (bulkEdit ? { ids: bulkIds, onChange: (update: (ids: Set<string>) => Set<string>) => setBulkIds(update) } : undefined);
  const bulkTicked = campaigns.filter((c) => bulkIds.has(c.id));
  function applyBulk(edit: BulkEdit, message: string) {
    const before = campaigns;
    const ticked = bulkTicked;
    const ids = new Set(ticked.map((c) => c.id));
    const next = campaigns.flatMap((c) => {
      if (!ids.has(c.id)) return [c];
      const out = edit(c, ticked);
      return out ? [out] : [];
    });
    const removed = next.length < campaigns.length;
    onCommit(removed ? next : withShares(next, overall));
    if (removed) setBulkIds(new Set());
    toast.success(message, { action: { label: 'Undo', onClick: () => onCommit(before) } });
  }

  const patchCampaign = (id: string, patch: Partial<CcCampaign>) => onCommit(campaigns.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  const renameAdGroup = (id: string, name: string) => onCommit(campaigns.map((c) => (c.id === id ? { ...c, adGroups: c.adGroups.map((ag, i) => (i === 0 ? { ...ag, name } : ag)) } : c)));

  // Budget (8.4)
  const allocated = round2(sum(campaigns.map((c) => c.dailyBudget)));
  const gap = allocationGap(campaigns, overall);
  const ok = allocationMatches(campaigns, overall);

  function setBudget(id: string, value: number) {
    onCommit(withShares(campaigns.map((c) => (c.id === id ? { ...c, dailyBudget: round2(value) } : c)), overall));
  }
  function rebalance() {
    onCommit(allocateByWeights(campaigns, campaigns.map((c) => c.dailyBudget || 1), overall));
  }

  const editing = campaigns.find((c) => c.id === editingId);
  const adGroupTotal = sum(visible.map((c) => c.adGroups.length));
  const shownAllocated = round2(sum(visible.map((c) => c.dailyBudget)));

  // Keywords: select-all ticks the campaigns shown (the group picked at the top), leaving other groups' picks alone.
  const allPicked = Boolean(selection) && visible.length > 0 && visible.every((c) => selection!.ids.has(c.id));
  const toggleAll = () => {
    if (!selection) return;
    selection.onChange((ids) => {
      const next = new Set(ids);
      visible.forEach((c) => (allPicked ? next.delete(c.id) : next.add(c.id)));
      return next;
    });
  };
  const togglePick = (id: string) => {
    if (!selection) return;
    selection.onChange((ids) => {
      const next = new Set(ids);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  return (
    <Panel
      title="Campaigns" pad="4px 20px 18px"
      aside={
        <span className="ccd-ctab-tools">
          {action ?? <button type="button" className="ccd-ctab-gear" aria-label="Naming settings" aria-haspopup="dialog" onClick={() => setNamingOpen(true)}><SettingsIcon /></button>}
        </span>
      }
    >
      <div className={`ccd-pb-status ${ok ? 'is-ok' : 'is-off'}`} role="status">
        {ok ? (
          <>
            <svg width={14} height={14} viewBox="0 0 16 16" fill="none" aria-hidden><path d="M3 8.4l3.2 3.2L13 4.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <span>The campaigns add up to your {formatCurrency(overall)} daily budget.</span>
          </>
        ) : (
          <>
            <span>{gap > 0 ? `${formatCurrency(gap)} over` : `${formatCurrency(-gap)} under`} your {formatCurrency(overall)} daily budget. The campaigns can't be created until the total matches.</span>
            <TextButton onClick={rebalance}>Rebalance to {formatCurrency(overall)}</TextButton>
          </>
        )}
      </div>

      {bulkEdit && (
        <DataTableToolbar
          searchValue="" onSearchChange={() => {}} hideSearch
          // Held in edit mode with no toggle shown, so the Bulk actions strip is always there.
          viewMode="edit" onViewModeChange={() => {}}
          selection={{
            count: bulkIds.size,
            total: campaigns.length,
            onClear: () => setBulkIds(new Set()),
            onSelectAll: () => setBulkIds(new Set(campaigns.map((c) => c.id))),
            actions: <PreviewBulkActions ticked={bulkTicked} total={campaigns.length} marketplace={draft.marketplace} onApply={applyBulk} />,
          }}
        />
      )}
      <div data-table-frame>
        <Table variant="compact" className="table-fixed" style={{ minWidth: 1610 }}>
          <colgroup>
            {selection && <col style={{ width: 48 }} />}<col style={{ width: 290 }} /><col style={{ width: 94 }} /><col style={{ width: 166 }} /><col style={{ width: 262 }} />{amazon && <col style={{ width: 238 }} />}<col style={{ width: 322 }} /><col style={{ width: 238 }} />
          </colgroup>
          <TableHeader>
            <TableRow className="bg-card hover:bg-card">
              {selection && (
                <TableHead>
                  <Checkbox checked={allPicked} aria-label={allPicked ? 'Untick all campaigns' : 'Tick all campaigns'} onCheckedChange={toggleAll} />
                </TableHead>
              )}
              <TableHead>Campaign</TableHead>
              <TableHead>Ad type</TableHead>
              <TableHead>Budget</TableHead>
              <TableHead>Bidding strategy</TableHead>
              {amazon && <TableHead>Adjust bids by placement</TableHead>}
              <TableHead>Ad group name</TableHead>
              <TableHead>Targeting type</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody empty={<TableEmpty colSpan={(selection ? 1 : 0) + (amazon ? 7 : 6)} title="No campaigns to show" />}>
            {visible.map((c) => {
              const rules = rulesForCampaign(draft, c.id);
              const targets = sum(c.adGroups.map((a) => a.targets.length));
              const negatives = sum(c.adGroups.map((a) => a.negatives.length));
              const share = overall > 0 ? Math.round((c.dailyBudget / overall) * 1000) / 10 : 0;
              const targetType = c.kind === 'auto' ? 'Automatic' : typesOf(c).map((t) => MATCH_LABEL[t]).join(', ') || 'None yet';
              const picked = selection?.ids.has(c.id) ?? false;
              return (
                <TableRow key={c.id} data-state={picked ? 'selected' : undefined} className={issueRows?.[c.id] ? 'bg-destructive-tint/60 hover:bg-destructive-tint' : undefined}>
                  {selection && (
                    <TableCell>
                      <Checkbox checked={picked} aria-label={`Tick ${campaignLabel(c)}`} onCheckedChange={() => togglePick(c.id)} />
                    </TableCell>
                  )}
                  <TableCell className="whitespace-normal">
                    <span className="ccd-ctab-two">
                      <CounterInput value={c.name} max={255} label="Campaign name" onChange={(v) => patchCampaign(c.id, { name: v })} />
                      {rules.length > 0 && <span className="ccd-ctab-ruleline">{plural(rules.length, 'automation')}: {rules.join(', ')}</span>}
                      {issueRows?.[c.id] && (
                        <span role="alert" className="text-caption text-destructive-text">
                          {issueRows[c.id].message}
                          {issueRows[c.id].fix && (
                            <button type="button" className="ccd-link ml-1.5 font-semibold text-primary hover:underline" onClick={issueRows[c.id].fix!.onClick}>
                              {issueRows[c.id].fix!.label}
                            </button>
                          )}
                        </span>
                      )}
                    </span>
                  </TableCell>
                  <TableCell><span className="ccd-ctab-type">{c.kind === 'auto' ? 'Auto' : 'Manual'}</span></TableCell>
                  <TableCell>
                    <span className="ccd-ctab-budget">
                      <NumField value={c.dailyBudget} prefix="$" width={56} label={`Daily budget for ${campaignLabel(c)}`} onCommit={(v) => setBudget(c.id, v)} />
                      <span className="ccd-num ccd-ctab-pct">{share}%</span>
                    </span>
                  </TableCell>
                  <TableCell>
                    <select
                      className="ccd-input ccd-ctab-select" value={c.biddingStrategy ?? DEFAULT_BIDDING[draft.marketplace ?? 'amazon']} aria-label={`Bidding strategy for ${campaignLabel(c)}`}
                      onChange={(e) => patchCampaign(c.id, { biddingStrategy: e.target.value as BiddingStrategy })}
                    >
                      {BIDDING_STRATEGIES[draft.marketplace ?? 'amazon'].map((b) => <option key={b} value={b}>{b}</option>)}
                    </select>
                  </TableCell>
                  {amazon && <TableCell><PlacementCell value={c.placement ?? NO_PLACEMENT} campaignName={campaignLabel(c)} onChange={(v) => patchCampaign(c.id, { placement: v })} /></TableCell>}
                  <TableCell><CounterInput value={c.adGroups[0]?.name ?? ''} max={235} label={`Ad group name for ${campaignLabel(c)}`} onChange={(v) => renameAdGroup(c.id, v)} /></TableCell>
                  <TableCell className="whitespace-normal">
                    <span className="ccd-ctab-targets">
                      <span className="ccd-ctab-count">
                        <span className="ccd-ctab-type">{targetType}</span>
                        <small>{c.kind === 'auto' ? 'Matched by the marketplace' : plural(targets, 'target')}{negatives > 0 ? ` · ${plural(negatives, 'negative')}` : ''}</small>
                      </span>
                      <button type="button" className="ccd-ctab-edit" aria-label={`Edit targeting for ${campaignLabel(c)}`} onClick={() => setEditingId(c.id)}><PencilIcon /></button>
                    </span>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
          <TableFooter data-totals-foot>
            <TableTotalsRow>
              {selection && <TableCell />}
              <TableCell colSpan={2}>Total <span className="ccd-ctab-sub ccd-ctab-sub--inline">{plural(visible.length, 'campaign')} · {plural(adGroupTotal, 'ad group')}</span></TableCell>
              <TableCell className={ok ? undefined : 'text-warning'}>{formatCurrency(shownAllocated)}</TableCell>
              <TableCell colSpan={amazon ? 4 : 3} />
            </TableTotalsRow>
          </TableFooter>
        </Table>
      </div>

      {namingOpen && (
        <NamingPopup
          settings={draft.naming ?? DEFAULT_NAMING} campaigns={campaigns} products={selectedProducts} onClose={() => setNamingOpen(false)}
          onApply={(next) => { onApplyNaming(next, applyNaming(campaigns, selectedProducts, next)); setNamingOpen(false); }}
        />
      )}

      {editing && (
        <TargetingPopup
          campaign={editing} onClose={() => setEditingId(null)}
          onSave={(next) => { onCommit(campaigns.map((x) => (x.id === next.id ? next : x))); setEditingId(null); }}
        />
      )}
    </Panel>
  );
}

// @ts-nocheck -- ported verbatim from the source repo, which uses looser TS settings
import { useMemo, useState } from 'react';
import { MOCK_RULES, formatCurrency, type CcCampaign, type CcDraft, type CcProduct } from '../campaign-creator.types';
import { BAD, CheckIcon, FONT, GOOD, TextButton, TEXT_FAINT, TEXT_MUTED, TEXT_PRIMARY, WARN, WarningIcon } from '../campaign-creator-ui';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

type Outcome = 'success' | 'partial' | 'failed';

interface FailedEntity {
  id: string;
  entity: string;
  error: string;
  reason: string;
  action: string;
  retryable: boolean;
}

const OUTCOMES: { id: Outcome; label: string }[] = [
  { id: 'success', label: 'Success' },
  { id: 'partial', label: 'Partial' },
  { id: 'failed', label: 'Failed' },
];


function adGroupCount(c: CcCampaign) { return c.adGroups.length; }
function targetCount(c: CcCampaign) { return c.adGroups.reduce((n, ag) => n + ag.targets.length, 0); }

function Line({ ok, children, sub }: { ok: boolean; children: React.ReactNode; sub?: string }) {
  return (
    <li style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '9px 0' }}>
      <span style={{ marginTop: 2, flex: 'none', display: 'flex' }}>{ok ? <CheckIcon size={13} color={GOOD} /> : <WarningIcon size={13} color={WARN} />}</span>
      <span>
        <span style={{ font: `500 calc(14px + var(--table-bump, 0px))/1.4 ${FONT}`, color: TEXT_PRIMARY }}>{children}</span>
        {sub && <span style={{ display: 'block', marginTop: 2, font: `400 calc(12.5px + var(--table-bump, 0px))/1.5 ${FONT}`, color: ok ? TEXT_FAINT : WARN }}>{sub}</span>}
      </span>
    </li>
  );
}

export default function StepResult({ draft, selectedProducts }: { draft: CcDraft; selectedProducts: CcProduct[] }) {
  const campaigns = draft.generatedCampaigns ?? [];
  const [outcome, setOutcome] = useState<Outcome>('success');
  const [retried, setRetried] = useState<Set<string>>(new Set());
  const [ruleRetried, setRuleRetried] = useState(false);

  const rules = MOCK_RULES.filter((r) => (draft.ruleAssignments[r.id]?.length ?? 0) > 0);
  const last = campaigns[campaigns.length - 1];

  const failures = useMemo<FailedEntity[]>(() => {
    if (!last) return [];
    if (outcome === 'failed') {
      return [{ id: 'all', entity: 'All campaigns', error: 'Marketplace unavailable', reason: 'The advertising API did not respond, so nothing was created.', action: 'Retry now. Your configuration is saved.', retryable: true }];
    }
    if (outcome === 'partial') {
      const firstTarget = last.adGroups.flatMap((ag) => ag.targets)[0];
      return [
        { id: 'campaign', entity: `Campaign — ${last.name}`, error: 'Budget rejected', reason: `The marketplace rejected a daily budget of ${formatCurrency(last.dailyBudget)} for this campaign.`, action: 'Raise the budget, then retry.', retryable: true },
        ...(firstTarget ? [{ id: 'target', entity: `Target — ${firstTarget.label}`, error: 'Duplicate target', reason: 'This keyword already exists in the ad group, so it was skipped.', action: 'No action needed.', retryable: false }] : []),
      ];
    }
    return [];
  }, [outcome, last]);

  const open = failures.filter((f) => !retried.has(f.id));
  const campaignFailed = outcome === 'failed' ? !retried.has('all') : outcome === 'partial' ? !retried.has('campaign') : false;
  const createdCampaigns = outcome === 'failed' && campaignFailed ? [] : campaignFailed && last ? campaigns.slice(0, -1) : campaigns;
  const adGroups = createdCampaigns.reduce((n, c) => n + adGroupCount(c), 0);
  const targets = createdCampaigns.reduce((n, c) => n + targetCount(c), 0);
  const plannedTargets = campaigns.reduce((n, c) => n + targetCount(c), 0);
  const plannedAdGroups = campaigns.reduce((n, c) => n + adGroupCount(c), 0);

  const state: Outcome = campaignFailed ? (outcome === 'failed' ? 'failed' : 'partial') : open.some((f) => f.retryable) ? 'partial' : 'success';
  const missing = campaigns.length - createdCampaigns.length;

  const heading = state === 'success'
    ? 'Campaign creation completed'
    : state === 'partial' ? 'Campaign creation partially completed' : 'Campaign creation failed';
  const body = state === 'success'
    ? `${createdCampaigns.length} campaign${createdCampaigns.length === 1 ? '' : 's'} created for ${selectedProducts.length} product${selectedProducts.length === 1 ? '' : 's'}. You'll find them in Campaign Manager.`
    : state === 'partial'
      ? `${createdCampaigns.length} campaign${createdCampaigns.length === 1 ? ' was' : 's were'} created successfully. ${missing} campaign${missing === 1 ? '' : 's'} could not be created.`
      : 'Nothing was created. Your products, goals, targeting and structure are still saved, so you can retry without starting over.';
  const tone = state === 'success' ? { bg: 'hsl(var(--success) / 0.12)', fg: GOOD } : state === 'partial' ? { bg: 'hsl(var(--muted))', fg: WARN } : { bg: 'hsl(var(--destructive) / 0.1)', fg: BAD };

  function retry(id: string) { setRetried((prev) => new Set(prev).add(id)); }

  return (
    <div className={`ccd-result ccd-result--${state}`}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8, marginBottom: 14 }}>
        <span style={{ font: `400 calc(12px + var(--table-bump, 0px))/1 ${FONT}`, color: TEXT_FAINT }}>Prototype outcome</span>
        <div role="radiogroup" aria-label="Simulated outcome" style={{ display: 'inline-flex', padding: 2, borderRadius: 8, background: 'hsl(var(--muted))' }}>
          {OUTCOMES.map((o) => (
            <button
              key={o.id} type="button" role="radio" aria-checked={outcome === o.id} className="ccd-btn"
              onClick={() => { setOutcome(o.id); setRetried(new Set()); setRuleRetried(false); }}
              style={{ padding: '6px 11px', border: 'none', borderRadius: 6, background: outcome === o.id ? 'hsl(var(--card))' : 'transparent', font: `600 calc(12px + var(--table-bump, 0px))/1 ${FONT}`, color: outcome === o.id ? TEXT_PRIMARY : TEXT_MUTED, cursor: 'pointer' }}
            >{o.label}</button>
          ))}
        </div>
      </div>

      <div className="ccd-result-graphic" aria-hidden><span style={{ background: tone.bg }}>
        {state === 'success' ? <CheckIcon size={22} color={tone.fg} /> : <WarningIcon size={20} color={tone.fg} />}
      </span><i /><i /><i /></div>
      <h1 style={{ margin: 0, font: `600 calc(24px + var(--table-bump, 0px))/1.25 ${FONT}`, letterSpacing: '-0.015em', color: TEXT_PRIMARY }}>{heading}</h1>
      <p style={{ margin: '8px 0 0', maxWidth: 560, font: `400 calc(14px + var(--table-bump, 0px))/1.6 ${FONT}`, color: TEXT_MUTED }}>{body}</p>

      <div style={{ display: 'flex', gap: 18, marginTop: 14 }}>
        {state !== 'failed' && <TextButton onClick={() => {}}>View campaigns</TextButton>}
        {state !== 'success' && failures.some((f) => f.retryable && !retried.has(f.id)) && <TextButton onClick={() => failures.filter((f) => f.retryable).forEach((f) => retry(f.id))}>Retry failed items</TextButton>}
      </div>

      <section style={{ marginTop: 30 }}>
        <h2 style={{ margin: '0 0 4px', font: `600 calc(14px + var(--table-bump, 0px))/1.3 ${FONT}`, color: TEXT_PRIMARY }}>What was created</h2>
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          <Line ok={createdCampaigns.length === campaigns.length}>{createdCampaigns.length}/{campaigns.length} campaigns created</Line>
          <Line ok={adGroups === plannedAdGroups}>{adGroups}/{plannedAdGroups} ad groups created</Line>
          <Line ok={adGroups === plannedAdGroups}>{adGroups}/{plannedAdGroups} product ads created</Line>
          <Line ok={targets === plannedTargets}>{targets}/{plannedTargets} targets created</Line>
        </ul>
      </section>

      {rules.length > 0 && (
        <section style={{ marginTop: 24 }}>
          <h2 style={{ margin: '0 0 4px', font: `600 calc(14px + var(--table-bump, 0px))/1.3 ${FONT}`, color: TEXT_PRIMARY }}>Automation assignment</h2>
          <p style={{ margin: '0 0 4px', font: `400 calc(12.5px + var(--table-bump, 0px))/1.5 ${FONT}`, color: TEXT_FAINT }}>Tracked separately from campaign creation.</p>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {rules.map((rule, i) => {
              const attached = draft.ruleAssignments[rule.id] ?? [];
              const target = createdCampaigns.filter((c) => attached.includes(c.id)).length;
              const planned = attached.length;
              const hasGap = target < planned;
              const partialRule = i === 0 && outcome === 'success' && rules.length > 1 && !ruleRetried;
              const done = partialRule ? Math.max(planned - 1, 0) : target;
              const ok = done === planned;
              return (
                <Line
                  key={rule.id} ok={ok}
                  sub={!ok ? (hasGap ? 'The campaigns that were not created could not be assigned.' : '1 campaign could not be assigned. The Automation was busy updating, so it can be retried.') : undefined}
                >
                  {rule.name} — {done}/{planned} campaigns
                  {!ok && !hasGap && <span style={{ marginLeft: 12 }}><TextButton onClick={() => setRuleRetried(true)}>Retry assignment</TextButton></span>}
                </Line>
              );
            })}
          </ul>
        </section>
      )}

      {open.length > 0 && (
        <section style={{ marginTop: 28 }}>
          <h2 style={{ margin: '0 0 10px', font: `600 calc(14px + var(--table-bump, 0px))/1.3 ${FONT}`, color: TEXT_PRIMARY }}>What needs attention</h2>
          <div data-table-frame>
            <Table variant="compact">
              <TableHeader>
                <TableRow className="bg-card hover:bg-card">
                  <TableHead>Entity</TableHead><TableHead>Error</TableHead><TableHead>Reason</TableHead><TableHead>Next step</TableHead><TableHead style={{ width: 70 }} aria-label="Action" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {open.map((f) => (
                  <TableRow key={f.id}>
                    <TableCell className="whitespace-normal align-top font-medium text-foreground">{f.entity}</TableCell>
                    <TableCell className="align-top" style={{ color: BAD }}>{f.error}</TableCell>
                    <TableCell className="whitespace-normal align-top text-muted-foreground">{f.reason}</TableCell>
                    <TableCell className="whitespace-normal align-top text-muted-foreground">{f.action}</TableCell>
                    <TableCell className="text-right align-top">{f.retryable ? <TextButton onClick={() => retry(f.id)}>Retry</TextButton> : <span style={{ color: TEXT_FAINT }}>—</span>}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      )}
    </div>
  );
}

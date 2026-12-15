// @ts-nocheck -- ported verbatim from the source repo, which uses looser TS settings
import { Switch as AppSwitch } from '@/components/ui/switch';
import { useState } from 'react';
import {
  BIDDING_STRATEGIES, MARKETPLACE_CAPABILITY, formatCurrency, todayIso,
  type BidMultipliers, type BiddingStrategy, type BudgetType, type CcDraft, type CcProduct, type PlacementAdjust, type PlacementInclusion,
} from '../campaign-creator.types';
import { BORDER, Checkbox, FONT, InfoIcon, Radio, StepHeading, TEXT_PRIMARY } from '../campaign-creator-ui';
import { Panel } from '../ccd-design';
import { DateField } from '@/components/kit/DatePicker';

/** A "yyyy-MM-dd" string as a local day, for the date fields' min dates. */
const dayOf = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };

const glyph = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const icons: Record<string, React.ReactNode> = {
  acos: <path d="M2.5 13.5h11M4 11V8M8 11V4.5M12 11V6.5" />,
  budget: <><rect x="2" y="4" width="12" height="8.5" rx="1.6" /><path d="M2 7h12M10.5 10h1.5" /></>,
  date: <><rect x="2" y="3" width="12" height="10.5" rx="2" /><path d="M2 6.5h12M5.5 1.8v2.6M10.5 1.8v2.6" /></>,
  bidding: <><path d="M2.5 11.5l3.4-3.8 2.4 2L13.5 4" /><path d="M10 4h3.5v3.5" /></>,
  eye: <><path d="M1.5 8s2.3-4.5 6.5-4.5S14.5 8 14.5 8s-2.3 4.5-6.5 4.5S1.5 8 1.5 8z" /><circle cx="8" cy="8" r="1.9" /></>,
  layout: <><rect x="2" y="2.5" width="12" height="4" rx="1.2" /><rect x="2" y="9" width="5.4" height="4.5" rx="1.2" /><rect x="8.6" y="9" width="5.4" height="4.5" rx="1.2" /></>,
  expand: <><circle cx="8" cy="8" r="2.2" /><path d="M8 1.8v2.4M8 11.8v2.4M1.8 8h2.4M11.8 8h2.4" /></>,
  multiply: <><circle cx="8" cy="8" r="6.2" /><path d="M9.7 6.3c-.35-.55-.95-.85-1.7-.85-.95 0-1.65.5-1.65 1.2 0 1.7 3.4.85 3.4 2.6 0 .75-.75 1.25-1.75 1.25-.8 0-1.45-.3-1.8-.85M8 4.3v1.15M8 10.55v1.15" /></>,
};

/** Every number field on the page is one of two widths: on its own in a card, or in a list of fields. */
const SINGLE_WIDTH = 120;
const LIST_WIDTH = 84;

const BIDDING_HINT: Record<BiddingStrategy, string> = {
  'Dynamic bids - down only': 'Bids are lowered in real time when an ad is less likely to convert.',
  'Dynamic bids - up and down': 'Bids go up when an ad is more likely to convert and down when it is less likely.',
  'Fixed bids': 'Your bid stays as you set it and is never changed for you.',
  Fixed: 'Your bid stays as you set it and is never changed for you.',
  Dynamic: 'Walmart adjusts your bid in real time to the chance of a sale.',
};

/** How each strategy is written on the page, as in the marketplace spec. */
const BIDDING_LABEL: Record<BiddingStrategy, string> = {
  'Dynamic bids - down only': 'Dynamic bids - down only',
  'Dynamic bids - up and down': 'Dynamic bids - up and down',
  'Fixed bids': 'Fixed Bids',
  Fixed: 'FIXED',
  Dynamic: 'DYNAMIC',
};

const PLACEMENT_FIELDS: [keyof PlacementAdjust, string][] = [['top', 'Top of search (first page)'], ['product', 'Product pages'], ['rest', 'Rest of search']];

const BUDGET_TYPES: { id: BudgetType; label: string; hint: string }[] = [
  { id: 'daily', label: 'DAILY', hint: 'The most the new campaigns spend each day.' },
  { id: 'total', label: 'TOTAL', hint: 'The most the new campaigns spend over their whole run.' },
  { id: 'both', label: 'BOTH', hint: 'A daily limit, and a total the campaigns never go past.' },
];

/** Walmart placements. All start on; only plans with Manual campaigns can switch them off. */
const INCLUSIONS: [keyof PlacementInclusion, string, string][] = [
  ['searchInGrid', 'Search In-Grid', 'Ads shown inside the grid of search results.'],
  ['searchCarousel', 'Search Carousel', 'Ads shown in a carousel within search results.'],
  ['itemCarousel', 'Item Carousel', 'Ads shown in a carousel on item pages.'],
  ['buyBox', 'Buy Box', 'Ads shown beside the Buy Box on an item page.'],
];

const MULTIPLIER_GROUPS: { key: keyof BidMultipliers; title: string; fields: [string, string][]; when: 'auto' | 'manual' | 'always' }[] = [
  { key: 'auto', title: 'Placement Bid Multipliers · AUTO', when: 'auto', fields: [['buyBox', 'Buy Box'], ['searchInGrid', 'Search In-Grid'], ['homePage', 'Home Page'], ['stockUp', 'Stock Up']] },
  { key: 'manual', title: 'Placement Bid Multipliers · MANUAL', when: 'manual', fields: [['buyBox', 'Buy Box'], ['searchInGrid', 'Search In-Grid']] },
  { key: 'platform', title: 'Platform Bid Multipliers', when: 'always', fields: [['desktop', 'Desktop'], ['app', 'App'], ['mobile', 'Mobile']] },
];

type Patch = (patch: Partial<CcDraft>) => void;
/** A setting the marketplace rejected on an earlier run: its field stays red with this message until it is changed. */
type Issue = { field: 'dailyBudget' | 'startDate' | 'biddingStrategy'; min?: number; rejected?: string; message: string } | null | undefined;
const budgetIssue = (issue: Issue, d: CcDraft) => (issue?.field === 'dailyBudget' && d.dailyBudget < (issue.min ?? 0) ? issue.message : null);

// ── The parts every card is made of ───────────────────────────────────────────────────────────

/**
 * One card: icon and title, a two-line hint, the controls, then a note line for an error or a quiet range. Every card on
 * the page is this shape, so titles, hints and controls line up across a row.
 */
function GoalCard({ icon, title, htmlFor, optional, hint, error, note, wide, children }: {
  icon: string; title: string; htmlFor?: string; optional?: boolean; hint: React.ReactNode;
  error?: string | null; note?: React.ReactNode; wide?: boolean; children: React.ReactNode;
}) {
  const heading = <>{title}{optional && <span className="ccd-gc-optional"> (Optional)</span>}</>;
  // Validate once they've finished (§11.4): while the field is being typed in, the error waits; it shows on blur.
  const [typing, setTyping] = useState(false);
  const shown = typing ? null : error;
  return (
    <Panel pad={18} className={`ccd-goal-card${wide ? ' ccd-goal-card--span3' : ''}${shown ? ' is-error' : ''}`}>
      <div className="ccd-gc-head">
        <span className="ccd-gc-icon"><svg width={16} height={16} viewBox="0 0 16 16" aria-hidden {...glyph}>{icons[icon]}</svg></span>
        {htmlFor ? <label htmlFor={htmlFor}>{heading}</label> : <h2>{heading}</h2>}
      </div>
      <p className="ccd-gc-hint">{hint}</p>
      <div className="ccd-gc-body" onKeyDownCapture={(e) => { if (e.key.length === 1 || e.key === 'Backspace') setTyping(true); }} onBlurCapture={() => setTyping(false)}>{children}</div>
      <p className={`ccd-gc-note${shown ? ' is-error' : ''}`} role={shown ? 'alert' : undefined}>{shown ?? note ?? ''}</p>
    </Panel>
  );
}

/** A label and its control on one line; a list of these shares one label column. */
function FieldRow({ label, htmlFor, disabled, children }: { label: React.ReactNode; htmlFor?: string; disabled?: boolean; children: React.ReactNode }) {
  return (
    <div className={`ccd-field-row${disabled ? ' is-disabled' : ''}`}>
      {htmlFor ? <label htmlFor={htmlFor}>{label}</label> : <span className="ccd-field-row__label">{label}</span>}
      <div className="ccd-field-row__control">{children}</div>
    </div>
  );
}

/** A checkbox or a switch with its label, and a grey caption under the label when there is one. */
function OptionRow({ kind, checked, disabled, label, caption, info, onToggle }: {
  kind: 'check' | 'radio' | 'switch'; checked: boolean; disabled?: boolean; label: string; caption?: string | null; info?: string; onToggle: () => void;
}) {
  const text = <span className="ccd-option-row__text"><span>{label}</span>{caption && <small>{caption}</small>}</span>;
  if (kind === 'check') {
    return (
      <button type="button" role="checkbox" aria-checked={checked} disabled={disabled} className="ccd-option-row" onClick={onToggle}>
        <Checkbox checked={checked} disabled={disabled} size={16} />{text}
      </button>
    );
  }
  if (kind === 'radio') {
    return (
      <button type="button" role="radio" aria-checked={checked} disabled={disabled} className="ccd-option-row" onClick={onToggle}>
        <Radio checked={checked} disabled={disabled} />{text}
      </button>
    );
  }
  return (
    <div className="ccd-option-row">
      <AppSwitch checked={checked} aria-label={label} disabled={disabled} className="mt-px" onCheckedChange={() => onToggle()} />
      {text}
      {info && <span className="ccd-tm-info" title={info}><InfoIcon size={13} color="hsl(var(--text-faint))" /></span>}
    </div>
  );
}

/** A number with its unit either side, e.g. "$ [ 50 ] per day". */
function NumberField({ id, value, placeholder, prefix, suffix, step = 1, min = 0, max, error, disabled, width = SINGLE_WIDTH, onChange }: {
  id: string; value: number | null; placeholder: string; prefix?: string; suffix?: string; step?: number; min?: number; max?: number;
  error?: boolean; disabled?: boolean; width?: number; onChange: (v: number | null) => void;
}) {
  return (
    <div className={`ccd-num-field${disabled ? ' is-disabled' : ''}`}>
      {prefix && <span className="ccd-num-field__unit">{prefix}</span>}
      <input
        id={id} className="ccd-input" type="number" inputMode="decimal" step={step} min={min} max={max} disabled={disabled}
        value={value ?? ''} placeholder={placeholder} aria-invalid={Boolean(error)}
        onChange={(e) => { const raw = e.target.value.trim(); const n = raw === '' ? null : Number(raw); onChange(n !== null && Number.isNaN(n) ? value : n); }}
        style={{ width, padding: '9px 12px', border: `1px solid ${error ? 'hsl(var(--destructive) / 0.45)' : BORDER}`, borderRadius: 8, font: `500 14px/1.2 ${FONT}`, color: disabled ? 'hsl(var(--text-faint))' : TEXT_PRIMARY, outline: 'none', background: disabled ? 'hsl(var(--muted))' : 'hsl(var(--card))', cursor: disabled ? 'not-allowed' : undefined }}
      />
      {suffix && <span className="ccd-num-field__unit">{suffix}</span>}
    </div>
  );
}

// ── Cards both marketplaces use ───────────────────────────────────────────────────────────────

function StartDateCard({ draft, onChange, issue }: { draft: CcDraft; onChange: Patch; issue?: Issue }) {
  const error = issue?.field === 'startDate' && draft.startDate === issue.rejected ? issue.message
    : draft.startDate && draft.startDate < todayIso() ? "The start date can't be in the past." : null;
  return (
    <GoalCard icon="date" title="Start Date" htmlFor="ccd-obj-start" hint="The day the new campaigns begin running." error={error}>
      <DateField id="ccd-obj-start" value={draft.startDate} disabledDays={{ before: dayOf(todayIso()) }} onChange={(v) => onChange({ startDate: v })} placeholder="Pick a start date" className="h-9 w-[200px]" aria-label="Start date" />
    </GoalCard>
  );
}

/** Amazon: an optional date, empty for no end. Walmart adds "Run indefinitely", which clears and locks the date. */
function EndDateCard({ draft, onChange, indefiniteBox }: { draft: CcDraft; onChange: Patch; indefiniteBox?: boolean }) {
  const [pickEnd, setPickEnd] = useState(false);
  const indefinite = Boolean(indefiniteBox) && !draft.endDate && !pickEnd;
  const error = draft.endDate && draft.endDate < draft.startDate ? 'The end date is before the start date.' : null;
  return (
    <GoalCard
      icon="date" title="End Date" htmlFor="ccd-obj-end" optional error={error}
      hint={indefiniteBox ? 'Pick the day the campaigns stop, or let them run until you stop them.' : 'Leave it empty to keep running until you stop the campaigns.'}
    >
      <DateField
        id="ccd-obj-end" value={draft.endDate} disabledDays={{ before: dayOf(draft.startDate || todayIso()) }} disabled={indefinite}
        onChange={(v) => onChange({ endDate: v })} placeholder={indefinite ? 'Runs indefinitely' : 'No end date'} clearable
        className="h-9 w-[200px]" aria-label="End date"
      />
      {indefiniteBox && (
        <OptionRow
          kind="check" checked={indefinite} label="Run indefinitely"
          onToggle={() => { if (indefinite) setPickEnd(true); else { setPickEnd(false); onChange({ endDate: '' }); } }}
        />
      )}
    </GoalCard>
  );
}

function AcosCard({ draft, onChange }: { draft: CcDraft; onChange: Patch }) {
  const max = (draft.marketplace && MARKETPLACE_CAPABILITY[draft.marketplace]?.maxTargetAcos) ?? 90;
  const v = draft.targetAcos;
  const error = v !== null && (v < 1 || v > max) ? `Enter a value between 1 and ${max}.` : null;
  return (
    <GoalCard icon="acos" title="Target ACOS" htmlFor="ccd-obj-acos" optional hint="The advertising cost of sale you are aiming for." error={error} note={`Allowed range: 1–${max}%`}>
      <NumberField id="ccd-obj-acos" value={v} placeholder="25" suffix="%" error={Boolean(error)} onChange={(n) => onChange({ targetAcos: n })} />
    </GoalCard>
  );
}

function BiddingCard({ draft, onChange, issue }: { draft: CcDraft; onChange: Patch; issue?: Issue }) {
  const options = BIDDING_STRATEGIES[draft.marketplace ?? 'amazon'];
  const value = options.includes(draft.biddingStrategy) ? draft.biddingStrategy : options[0];
  const error = issue?.field === 'biddingStrategy' && value === issue.rejected ? issue.message : null;
  return (
    <GoalCard icon="bidding" title="Strategy" htmlFor="ccd-obj-bidding" hint={BIDDING_HINT[value]} error={error}>
      <select id="ccd-obj-bidding" className="ccd-input ccd-date" value={value} onChange={(e) => onChange({ biddingStrategy: e.target.value as BiddingStrategy })}>
        {options.map((b) => <option key={b} value={b}>{BIDDING_LABEL[b]}</option>)}
      </select>
    </GoalCard>
  );
}

// ── Amazon ────────────────────────────────────────────────────────────────────────────────────

function AmazonObjectives({ draft, onChange, issue }: { draft: CcDraft; onChange: Patch; issue: Issue }) {
  const cap = MARKETPLACE_CAPABILITY.amazon;
  const budgetError = budgetIssue(issue, draft) ? budgetIssue(issue, draft)
    : draft.dailyBudget < cap.minDailyBudget ? `Enter at least ${formatCurrency(cap.minDailyBudget)} a day.` : null;
  const badPlacement = PLACEMENT_FIELDS.some(([key]) => { const v = draft.placementAdjust[key]; return v !== null && (v < 0 || v > 900); });
  return (
    <div className="ccd-goal-grid">
      <StartDateCard draft={draft} onChange={onChange} issue={issue} />
      <EndDateCard draft={draft} onChange={onChange} />
      <GoalCard
        icon="budget" title="Daily Budget" htmlFor="ccd-obj-budget" error={budgetError} note={`Minimum ${formatCurrency(cap.minDailyBudget)} a day`}
        hint="How much you are happy to spend across all the new campaigns each day."
      >
        <NumberField id="ccd-obj-budget" value={draft.dailyBudget} placeholder="50" prefix="$" suffix="per day" error={Boolean(budgetError)} onChange={(n) => onChange({ dailyBudget: Math.max(0, n ?? 0) })} />
      </GoalCard>

      <AcosCard draft={draft} onChange={onChange} />
      <BiddingCard draft={draft} onChange={onChange} issue={issue} />
      <GoalCard
        icon="layout" title="Adjust Placement Bids" optional error={badPlacement ? 'Use a value from 0% to 900%.' : null}
        hint="Raise your bid where ads show, from 0% to 900%. Leave a field empty for no change."
      >
        <div className="ccd-field-list">
          {PLACEMENT_FIELDS.map(([key, text]) => {
            const v = draft.placementAdjust[key];
            return (
              <FieldRow key={key} label={text} htmlFor={`ccd-place-${key}`}>
                <NumberField id={`ccd-place-${key}`} value={v} placeholder="0" suffix="%" min={0} max={900} width={LIST_WIDTH} error={v !== null && (v < 0 || v > 900)} onChange={(n) => onChange({ placementAdjust: { ...draft.placementAdjust, [key]: n } })} />
              </FieldRow>
            );
          })}
        </div>
      </GoalCard>
    </div>
  );
}

// ── Walmart ───────────────────────────────────────────────────────────────────────────────────

function WalmartBudgetCard({ draft, onChange, issue }: { draft: CcDraft; onChange: Patch; issue: Issue }) {
  const cap = MARKETPLACE_CAPABILITY.walmart;
  const usesDaily = draft.budgetType !== 'total';
  const usesTotal = draft.budgetType !== 'daily';
  const dailyError = !usesDaily ? null
    : budgetIssue(issue, draft) ? budgetIssue(issue, draft)
    : draft.dailyBudget < cap.minDailyBudget ? `Enter at least ${formatCurrency(cap.minDailyBudget)} a day.` : null;
  const totalError = !usesTotal ? null
    : !draft.totalBudget ? 'Enter a total budget.'
    : usesDaily && draft.totalBudget < draft.dailyBudget ? 'The total budget is below the daily budget.' : null;
  const type = BUDGET_TYPES.find((t) => t.id === draft.budgetType) ?? BUDGET_TYPES[0];
  return (
    <GoalCard
      icon="budget" title="Budget" hint={type.hint} error={dailyError ?? totalError}
      note={usesDaily ? `Minimum ${formatCurrency(cap.minDailyBudget)} a day` : undefined}
    >
      <div className="ccd-field-list">
        <span id="ccd-obj-btype" className="ccd-field-row__label">Budget Type</span>
        <div className="ccd-option-list ccd-option-list--inline" role="radiogroup" aria-labelledby="ccd-obj-btype">
          {BUDGET_TYPES.map((t) => (
            <OptionRow key={t.id} kind="radio" checked={draft.budgetType === t.id} label={t.label} onToggle={() => onChange({ budgetType: t.id })} />
          ))}
        </div>
        {/* Every row stays on the card whatever the type; the ones it does not use are locked, so the card never changes size. */}
        <FieldRow label="Daily Budget" htmlFor="ccd-obj-budget" disabled={!usesDaily}>
          <NumberField id="ccd-obj-budget" value={draft.dailyBudget} placeholder="50" prefix="$" width={LIST_WIDTH} error={Boolean(dailyError)} disabled={!usesDaily} onChange={(n) => onChange({ dailyBudget: Math.max(0, n ?? 0) })} />
        </FieldRow>
        <FieldRow label="TOTAL Budget" htmlFor="ccd-obj-total" disabled={!usesTotal}>
          <NumberField id="ccd-obj-total" value={draft.totalBudget} placeholder="1500" prefix="$" width={LIST_WIDTH} error={Boolean(totalError)} disabled={!usesTotal} onChange={(n) => onChange({ totalBudget: n })} />
        </FieldRow>
        {/* Always Yes for now: shown so the setting is known, but it can't be changed yet. */}
        <FieldRow label={<>Rollover <span className="ccd-tm-info" title="The indicator to suggest if the unspent daily budget from the previous day should be carried forward to next day’s daily budget."><InfoIcon size={13} color="hsl(var(--text-faint))" /></span></>} disabled>
          <div className="ccd-seg" role="radiogroup" aria-label="Rollover" title="Not available to change at the moment">
            <button type="button" role="radio" aria-checked className="is-on" disabled>YES</button>
            <button type="button" role="radio" aria-checked={false} disabled>NO</button>
          </div>
        </FieldRow>
      </div>
    </GoalCard>
  );
}

/** As its own card, a list of switches; across the page (`wide`), the same switches side by side. */
function InclusionsCard({ draft, onChange, hasManual, wide }: { draft: CcDraft; onChange: Patch; hasAuto: boolean; hasManual: boolean; wide?: boolean }) {
  const pi = draft.placementInclusion;
  // Every placement starts on. Manual campaigns can switch any of them off; a plan of Automatic campaigns only keeps them all on.
  const locked = !hasManual;
  return (
    <GoalCard icon="eye" title="Placement inclusions" wide={wide} hint="Choose where you'd like customers to see your ads.">
      <div className={`ccd-option-list${wide ? ' ccd-option-list--across' : ''}`}>
        {INCLUSIONS.map(([key, text, info]) => (
          <OptionRow
            key={key} kind="switch" checked={locked || pi[key]} disabled={locked} label={text} info={info}
            onToggle={() => onChange({ placementInclusion: { ...pi, [key]: !pi[key] } })}
          />
        ))}
      </div>
    </GoalCard>
  );
}

function MultipliersCard({ draft, onChange, hasAuto, hasManual }: { draft: CcDraft; onChange: Patch; hasAuto: boolean; hasManual: boolean }) {
  const bm = draft.bidMultipliers;
  const groups = MULTIPLIER_GROUPS.filter((g) => g.when === 'always' || (g.when === 'auto' ? hasAuto : hasManual));
  const bad = groups.some((g) => g.fields.some(([field]) => { const v = bm[g.key][field]; return v < 0 || v > 900; }));
  return (
    <GoalCard
      icon="multiply" title="Bid Multipliers" optional wide error={bad ? 'Use a value from 0% to 900%.' : null}
      hint="Raise bids for a placement or a device, from 0% to 900%. 0% leaves the bid as it is."
    >
      {/* One row a group: its name on the left, its fields across, each label over its box. */}
      <div className="ccd-mult">
        {groups.map((g) => (
          <div key={g.key} className="ccd-mult-row" role="group" aria-labelledby={`ccd-mult-${g.key}`}>
            <span id={`ccd-mult-${g.key}`} className="ccd-mult-name">{g.title}</span>
            <div className="ccd-mult-fields">
              {g.fields.map(([field, text]) => {
                const v = bm[g.key][field];
                return (
                  <div key={field} className="ccd-mult-field">
                    <label htmlFor={`ccd-mult-${g.key}-${field}`}>{text}</label>
                    <NumberField
                      id={`ccd-mult-${g.key}-${field}`} value={v} placeholder="0" suffix="%" min={0} max={900} width={LIST_WIDTH} error={v < 0 || v > 900}
                      onChange={(n) => onChange({ bidMultipliers: { ...bm, [g.key]: { ...bm[g.key], [field]: n ?? 0 } } })}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </GoalCard>
  );
}

function WalmartObjectives({ draft, onChange, issue }: { draft: CcDraft; onChange: Patch; issue: Issue }) {
  // The campaign choice (Auto, Manual, or both) decides the Auto-only and Manual-only settings: with both, every
  // setting shows, whatever strategies are ticked on Targeting.
  const mode = draft.campaignMode ?? 'both';
  const hasAuto = mode !== 'manual';
  const hasManual = mode !== 'auto';
  // Three cards a row, every row full; the placements close row two. Expanded targeting lives on Targeting, in the Auto
  // table, so it is set next to the Auto campaign it widens.
  return (
    <div className="ccd-goal-grid">
      <StartDateCard draft={draft} onChange={onChange} issue={issue} />
      <EndDateCard draft={draft} onChange={onChange} indefiniteBox />
      <BiddingCard draft={draft} onChange={onChange} issue={issue} />

      <WalmartBudgetCard draft={draft} onChange={onChange} issue={issue} />
      <AcosCard draft={draft} onChange={onChange} />
      <InclusionsCard draft={draft} onChange={onChange} hasAuto={hasAuto} hasManual={hasManual} />

      <MultipliersCard draft={draft} onChange={onChange} hasAuto={hasAuto} hasManual={hasManual} />
    </div>
  );
}

/** Objectives differ by marketplace: Amazon and Walmart each get their own fields, defaults and rules. */
export default function StepObjectives({ draft, onChange, issue, plain = false }: {
  draft: CcDraft; selectedProducts: CcProduct[]; onChange: Patch;
  /** A daily budget the marketplace rejected on an earlier run: the field stays red until it is raised enough. */
  issue?: Issue;
  /** Without the page heading, for the fields inside the failure-recovery popup. */
  plain?: boolean;
}) {
  return (
    <div>
      {!plain && <StepHeading title="Set your goals" />}
      {draft.marketplace === 'walmart'
        ? <WalmartObjectives draft={draft} onChange={onChange} issue={issue} />
        : <AmazonObjectives draft={draft} onChange={onChange} issue={issue} />}
    </div>
  );
}

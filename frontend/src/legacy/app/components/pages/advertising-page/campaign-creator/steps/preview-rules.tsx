import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from '@legacy/shell/legacy-portal';
import {
  MOCK_RULES, RULE_SCHEDULE, ruleIncompatibility,
  type CcCampaign, type CcDraft, type CcProduct, type CcRule,
} from '../campaign-creator.types';
import {
  ChevronRightIcon, FONT, GOOD,
  TEXT_FAINT, TEXT_MUTED, TEXT_PRIMARY, TextButton,
} from '../campaign-creator-ui';
import { Panel } from '../ccd-design';
import { DataTableToolbar } from '@/components/advertising/DataTableToolbar';
import { Checkbox } from '@/components/ui/checkbox';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { TableEmpty } from '@/components/kit/EmptyState';
import { matchesFilters, type FilterGetters, type FilterRule } from '@/lib/tableFilters';

// Section 8.7: attach the new campaigns to existing Rules. A Rule is only ever read here, never created or changed.

/** Campaign ids attached to one Rule. */
export const campaignsForRule = (draft: CcDraft, ruleId: string): string[] => draft.ruleAssignments[ruleId] ?? [];

/** Names of the Rules a campaign is attached to (section 8.7.7). */
export function rulesForCampaign(draft: CcDraft, campaignId: string): string[] {
  return MOCK_RULES.filter((r) => campaignsForRule(draft, r.id).includes(campaignId)).map((r) => r.name);
}

/** How many Rules have at least one campaign attached. */
export const attachedRuleCount = (draft: CcDraft): number => MOCK_RULES.filter((r) => campaignsForRule(draft, r.id).length > 0).length;

/** The Rules table's filters (the shared toolbar's Filter editor). */
const RULE_FILTERS: FilterGetters<CcRule> = {
  'Automation type': (r) => r.type,
  Status: (r) => r.status,
  Scope: (r) => r.scope,
};
const RULE_FILTER_FIELDS = Object.keys(RULE_FILTERS);

/** The attach checklist's filter: a campaign's product group. */
const groupOf = (c: CcCampaign) => c.groupName ?? 'Ungrouped';
const CAMPAIGN_FILTERS: FilterGetters<CcCampaign> = { Group: groupOf };
const CAMPAIGN_FILTER_FIELDS = Object.keys(CAMPAIGN_FILTERS);

// ── The checklist that opens from "Attach campaigns" ─────────────────────────────────────────

function AttachPopover({ rule, campaigns, selected, anchor, onChange, onClose }: {
  rule: CcRule; campaigns: CcCampaign[]; selected: string[]; anchor: DOMRect; onChange: (ids: string[]) => void; onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  // Filter by group, from the shared toolbar's Filter editor.
  const [filters, setFilters] = useState<FilterRule[]>([]);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeRef.current(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const q = query.trim().toLowerCase();
  const shown = campaigns.filter((c) => (!q || ('anarix_' + c.name).toLowerCase().includes(q)) && matchesFilters(c, filters, CAMPAIGN_FILTERS));
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  const width = 360;
  const left = Math.max(8, Math.min(anchor.right - width, window.innerWidth - width - 8));
  const top = Math.min(anchor.bottom + 8, Math.max(8, window.innerHeight - 440));

  return createPortal(
    <>
      <div style={{ position: 'fixed', inset: 0, zIndex: 239 }} onMouseDown={onClose} />
      <div role="dialog" aria-label={`Attach campaigns to ${rule.name}`} className="ccd-rl-pop" onMouseDown={(e) => e.stopPropagation()} style={{ top, left, width }}>
        <div className="ccd-rl-pop__head">
          <div style={{ minWidth: 0 }}>
            <strong>Attach campaigns</strong>
            <span title={rule.name}>{rule.name}</span>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="ccd-rl-pop__x">
            <svg width={10} height={10} viewBox="0 0 16 16" fill="none" aria-hidden><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          </button>
        </div>

        <div className="ccd-rl-pop__tools">
          <DataTableToolbar
            searchValue={query} onSearchChange={setQuery} searchPlaceholder="Search campaigns"
            filterFields={CAMPAIGN_FILTER_FIELDS} activeFilters={filters} onFiltersChange={setFilters}
          />
        </div>
        <div className="ccd-rl-pop__bar">
          <span className="ccd-num">{selected.length} of {campaigns.length} attached</span>
          <span style={{ display: 'inline-flex', gap: 14 }}>
            <TextButton onClick={() => onChange(Array.from(new Set([...selected, ...shown.map((c) => c.id)])))}>Select all</TextButton>
            <TextButton onClick={() => { const drop = new Set(shown.map((c) => c.id)); onChange(selected.filter((id) => !drop.has(id))); }}>Clear</TextButton>
          </span>
        </div>

        <div className="ccd-scroll ccd-rl-pop__list" role="group" aria-label="Campaigns">
          {shown.map((c) => {
            const on = selected.includes(c.id);
            return (
              <label key={c.id} className="ccd-row ccd-rl-pop__item">
                <Checkbox checked={on} onCheckedChange={() => toggle(c.id)} />
                <span className="ccd-rl-pop__name" title={c.name}>{c.name}</span>
                <span className="ccd-rl-group" title={`Group: ${groupOf(c)}`}>{groupOf(c)}</span>
              </label>
            );
          })}
          {shown.length === 0 && <div style={{ padding: '22px 14px', textAlign: 'center', font: `400 calc(13px + var(--table-bump, 0px))/1.5 ${FONT}`, color: TEXT_MUTED }}>No campaigns match.</div>}
        </div>

        <div className="ccd-rl-pop__foot">
          <button type="button" onClick={onClose} className="ccd-btn ccd-primary" style={{ padding: '8px 18px', border: 'none', borderRadius: 8, color: 'hsl(var(--primary-foreground))', font: `600 calc(12.5px + var(--table-bump, 0px))/1 ${FONT}`, cursor: 'pointer' }}>Done</button>
        </div>
      </div>
    </>,
    document.body,
  );
}

// ── One Rule, read only: a table row, plus its details row when opened ───────────────────────

const RULE_COLUMNS = 10;

function RuleRow({ rule, attached, total, onAttach }: {
  rule: CcRule; attached: number; total: number; onAttach: (anchor: DOMRect) => void;
}) {
  const [open, setOpen] = useState(false);
  const sched = RULE_SCHEDULE[rule.id];
  const active = rule.status === 'Active';

  return (
    <>
      <TableRow data-state={open ? 'selected' : undefined}>
        <TableCell>
          <button type="button" className="ccd-rl-chev" aria-expanded={open} aria-label={open ? `Hide details of ${rule.name}` : `Show details of ${rule.name}`} onClick={() => setOpen((v) => !v)}>
            <span style={{ display: 'inline-flex', transform: open ? 'rotate(90deg)' : 'none', transition: 'transform 140ms ease-out' }}><ChevronRightIcon size={11} /></span>
          </button>
        </TableCell>
        <TableCell className="max-w-0"><span className="ccd-rl-name block" title={rule.name}>{rule.name}</span></TableCell>
        <TableCell>{rule.type}</TableCell>
        <TableCell><span className="ccd-rl-status-cell"><i style={{ background: active ? GOOD : 'hsl(var(--text-faint))' }} />{rule.status}</span></TableCell>
        <TableCell>
          <span className="inline-flex items-center gap-2">
            <span className="ccd-rl-linked">{rule.assignedCampaigns} campaigns</span>
            {attached > 0 && <span className="ccd-rl-new">+{attached} new</span>}
          </span>
        </TableCell>
        <TableCell>{sched.runFrom} - {sched.runTo}</TableCell>
        <TableCell>{sched.frequency}</TableCell>
        <TableCell>{sched.lastRun}</TableCell>
        <TableCell>{sched.nextTrigger}</TableCell>
        <TableCell className="text-right">
          <button
            type="button" className={`ccd-rl-attach${attached > 0 ? ' is-on' : ''}`}
            aria-label={`Attach campaigns to ${rule.name}`}
            onClick={(e) => onAttach(e.currentTarget.getBoundingClientRect())}
          >
            {attached > 0 ? (
              <>
                <svg width={12} height={12} viewBox="0 0 16 16" fill="none" aria-hidden><path d="M3 8.4l3.2 3.2L13 4.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                {attached} of {total} attached
              </>
            ) : 'Attach campaigns'}
          </button>
        </TableCell>
      </TableRow>

      {open && (
        <TableRow className="hover:bg-transparent">
          <TableCell colSpan={RULE_COLUMNS} className="whitespace-normal p-0">
            <dl className="ccd-rl-detail">
              <div><dt>Description</dt><dd>{rule.description}</dd></div>
              <div><dt>Conditions</dt><dd>{rule.conditions}</dd></div>
              <div><dt>Actions</dt><dd>{rule.actions}</dd></div>
              <div><dt>Scope</dt><dd>{rule.scope}</dd></div>
              <div><dt>Ad type</dt><dd>{rule.adType}</dd></div>
              <div><dt>Date created</dt><dd className="ccd-num">{sched.created}</dd></div>
            </dl>
          </TableCell>
        </TableRow>
      )}
    </>
  );
}

// ── The section ──────────────────────────────────────────────────────────────────────────────

export default function RulesSection({ draft, campaigns, onChange, focusSignal = 0 }: {
  draft: CcDraft; campaigns: CcCampaign[]; selectedProducts?: CcProduct[]; onChange: (patch: Partial<CcDraft>) => void;
  /** Bumped by "Attach a Rule" in the Create prompt: the section opens, scrolls into view and flashes once. */
  focusSignal?: number;
}) {
  const marketplace = draft.marketplace ?? 'amazon';
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<FilterRule[]>([]);
  const [popover, setPopover] = useState<{ ruleId: string; anchor: DOMRect } | null>(null);
  // Rules are optional, so the section starts folded away.
  const [expanded, setExpanded] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [flash, setFlash] = useState(false);
  useEffect(() => {
    if (!focusSignal) return undefined;
    setExpanded(true);
    setFlash(true);
    const scroll = window.setTimeout(() => wrapRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    const stop = window.setTimeout(() => setFlash(false), 1400);
    return () => { window.clearTimeout(scroll); window.clearTimeout(stop); };
  }, [focusSignal]);

  const visible = useMemo(() => MOCK_RULES.filter((r) => {
    if (ruleIncompatibility(r, marketplace) !== null) return false;
    const q = query.trim().toLowerCase();
    if (q && !r.name.toLowerCase().includes(q) && !r.type.toLowerCase().includes(q)) return false;
    return matchesFilters(r, filters, RULE_FILTERS);
  }), [marketplace, query, filters]);

  const attachedRules = MOCK_RULES.filter((r) => campaignsForRule(draft, r.id).length > 0);
  const clearFilters = () => { setQuery(''); setFilters([]); };
  const setAssignment = (ruleId: string, ids: string[]) => onChange({ ruleAssignments: { ...draft.ruleAssignments, [ruleId]: ids } });
  const open = popover ? MOCK_RULES.find((r) => r.id === popover.ruleId) : undefined;
  // Said in the header even while folded away, so the state of Rules is visible without opening it.
  const shownIds = new Set(campaigns.map((c) => c.id));
  const coveredCount = new Set(attachedRules.flatMap((r) => campaignsForRule(draft, r.id)).filter((id) => shownIds.has(id))).size;
  const status = attachedRules.length === 0
    ? 'No Automations attached'
    : `${attachedRules.length} Automation${attachedRules.length === 1 ? '' : 's'} attached · ${coveredCount} of ${campaigns.length} campaign${campaigns.length === 1 ? '' : 's'}`;

  return (
    <div ref={wrapRef} className={`ccd-rl-wrap${flash ? ' ccd-rl-flash' : ''}`}>
    <Panel
      title={(
        <button type="button" className="ccd-rl-head-btn" aria-expanded={expanded} onClick={() => setExpanded((v) => !v)}>
          Automations <span className="ccd-rl-optional">(Optional)</span>
          <span className={`ccd-rl-status${attachedRules.length ? ' is-on' : ''}`}>{status}</span>
        </button>
      )}
      pad={expanded ? 20 : 0}
      aside={
        <button type="button" className={`ccd-rl-toggle${expanded ? ' is-open' : ''}`} aria-expanded={expanded} aria-label={expanded ? 'Hide automations' : 'Show automations'} onClick={() => setExpanded((v) => !v)}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden><path d="M4 6.2l4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      }
    >
      {expanded && (<>
      <p style={{ margin: '0 0 16px', font: `400 calc(13px + var(--table-bump, 0px))/1.55 ${FONT}`, color: TEXT_MUTED }}>
        Attach your new campaigns to the Automations already in your account. Automations can't be created or changed from here.
      </p>

      <DataTableToolbar
        searchValue={query} onSearchChange={setQuery} searchPlaceholder="Search by name or type"
        filterFields={RULE_FILTER_FIELDS} activeFilters={filters} onFiltersChange={setFilters}
      />

      <div data-table-frame>
        <Table variant="compact" className="table-fixed" style={{ minWidth: 1414 }}>
          <colgroup>
            <col style={{ width: 40 }} /><col style={{ width: 248 }} /><col style={{ width: 108 }} /><col style={{ width: 108 }} /><col style={{ width: 190 }} /><col style={{ width: 198 }} /><col style={{ width: 108 }} /><col style={{ width: 108 }} /><col style={{ width: 150 }} /><col style={{ width: 194 }} />
          </colgroup>
          <TableHeader>
            <TableRow className="bg-card hover:bg-card">
              <TableHead aria-label="Details" />
              <TableHead>Automation name</TableHead><TableHead>Automation type</TableHead><TableHead>Status</TableHead><TableHead>Linked campaigns</TableHead><TableHead>Run between</TableHead><TableHead>Frequency</TableHead><TableHead>Last run</TableHead><TableHead>Next trigger</TableHead><TableHead className="text-right">Attach</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody
            empty={
              <TableEmpty
                colSpan={RULE_COLUMNS} kind="filtered" title="No Automations match these filters"
                tip="Try a different name or type, or clear the filters to see every Automation you can use here."
                action={{ label: 'Clear filters', onClick: clearFilters }}
              />
            }
          >
            {visible.map((r) => (
              <RuleRow
                key={r.id} rule={r} attached={campaignsForRule(draft, r.id).length} total={campaigns.length}
                onAttach={(anchor) => setPopover({ ruleId: r.id, anchor })}
              />
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="ccd-rl-summary">
        {attachedRules.length === 0 ? (
          <p style={{ margin: 0, font: `400 calc(12.5px + var(--table-bump, 0px))/1.5 ${FONT}`, color: TEXT_FAINT }}>No campaigns attached to an Automation yet. Automations are optional, and your campaigns will be created without any automation.</p>
        ) : (
          <>
            <div style={{ font: `600 calc(13px + var(--table-bump, 0px))/1.3 ${FONT}`, color: TEXT_PRIMARY, marginBottom: 6 }}>{attachedRules.length} Automation{attachedRules.length === 1 ? '' : 's'} attached</div>
            {attachedRules.map((r) => {
              const n = campaignsForRule(draft, r.id).length;
              return (
                <div key={r.id} className="ccd-rl-summary__row">
                  <span className="ccd-rl-summary__name" title={r.name}>{r.name}</span>
                  <span className="ccd-num" style={{ color: TEXT_MUTED }}>Applied to {n} of {campaigns.length} campaign{campaigns.length === 1 ? '' : 's'}</span>
                  <TextButton onClick={() => setAssignment(r.id, [])}>Detach all</TextButton>
                </div>
              );
            })}
          </>
        )}
      </div>

      {popover && open && (
        <AttachPopover
          rule={open} campaigns={campaigns} selected={campaignsForRule(draft, open.id)} anchor={popover.anchor}
          onChange={(ids) => setAssignment(open.id, ids)} onClose={() => setPopover(null)}
        />
      )}
      </>)}
    </Panel>
    </div>
  );
}

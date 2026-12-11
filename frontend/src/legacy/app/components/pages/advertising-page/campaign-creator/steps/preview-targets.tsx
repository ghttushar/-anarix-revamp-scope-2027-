import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from '@legacy/shell/legacy-portal';
import { HoldButton } from '@/components/motion/HoldButton';
import { Button } from '@/components/ui/button';
import {
  type CcAdGroup, type CcCampaign, type CcNegative, type CcTarget, type NegativeMatch, type TargetSource,
} from '../campaign-creator.types';
import { Checkbox as ChoiceMark, InfoIcon } from '../campaign-creator-ui';
import { Checkbox } from '@/components/ui/checkbox';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { TableEmpty } from '@/components/kit/EmptyState';
import { DataTableToolbar } from '@/components/advertising/DataTableToolbar';
import { BarIconButton } from '@/components/bars/BarIconButton';
import { Trash2 } from 'lucide-react';
import { matchesFilters, type FilterGetters, type FilterRule } from '@/lib/tableFilters';
import { MATCH_LABEL, NumField, campaignLabel } from './preview-cells';

// Sections 8.5 and 8.6: one popup to add and edit a campaign's keywords, product targets and negatives.

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const ASIN = /^[A-Z0-9]{10}$/i;

// ── What can be added ─────────────────────────────────────────────────────────────────────────

type Kind = 'keyword' | 'product' | 'neg-keyword' | 'neg-product';

interface KindDef {
  label: string;
  /** Column heading for the text itself. */
  term: string;
  /** What one entry is called in counts and the Add button. */
  noun: string;
  placeholder: string;
  matches: { id: string; label: string }[];
  hasBid: boolean;
}

const KINDS: Record<Kind, KindDef> = {
  keyword: {
    label: 'Keyword targets', term: 'Keyword', noun: 'keyword', hasBid: true,
    placeholder: 'Type or paste keywords, one per line',
    matches: [{ id: 'exact', label: 'Exact' }, { id: 'phrase', label: 'Phrase' }, { id: 'broad', label: 'Broad' }],
  },
  product: {
    label: 'Product targets', term: 'ASIN or category', noun: 'target', hasBid: true,
    placeholder: 'Type or paste ASINs or category names, one per line',
    matches: [{ id: 'product', label: 'Product (ASIN)' }, { id: 'category', label: 'Category' }],
  },
  'neg-keyword': {
    label: 'Negative keywords', term: 'Keyword', noun: 'keyword', hasBid: false,
    placeholder: 'Type or paste negative keywords, one per line',
    matches: [{ id: 'negative-phrase', label: 'Negative phrase' }, { id: 'negative-exact', label: 'Negative exact' }],
  },
  'neg-product': {
    label: 'Negative product targets', term: 'ASIN', noun: 'ASIN', hasBid: false,
    placeholder: 'Type or paste ASINs to exclude, one per line',
    matches: [],
  },
};

const KEYWORD_MATCH = ['exact', 'phrase', 'broad', 'brand', 'competitor'];
const PRODUCT_MATCH = ['product', 'asin-expanded', 'category'];

/** One line of the table, whichever kind it belongs to. */
interface Row { id: string; text: string; match: string; bid: number | null; source: TargetSource | null }

/** The added-targets table filters (the shared toolbar's Filter editor): match type and bid. */
const TARGET_FILTERS: FilterGetters<Row> = {
  'Match type': (r) => MATCH_LABEL[r.match] ?? r.match,
  Bid: (r) => r.bid,
};
const TARGET_FILTER_FIELDS = Object.keys(TARGET_FILTERS);

function rowsOf(ag: CcAdGroup, kind: Kind): Row[] {
  if (kind === 'keyword' || kind === 'product') {
    const types = kind === 'keyword' ? KEYWORD_MATCH : PRODUCT_MATCH;
    return ag.targets.filter((t) => types.includes(t.matchType)).map((t) => ({ id: t.id, text: t.label, match: t.matchType, bid: t.bid, source: t.source }));
  }
  const wanted = kind === 'neg-keyword' ? 'keyword' : 'product';
  return ag.negatives.filter((n) => n.kind === wanted).map((n) => ({
    id: n.id, text: n.text, match: n.kind === 'keyword' ? (n.matchType ?? 'negative-exact') : 'negative-asin', bid: null, source: null,
  }));
}

function patchRow(ag: CcAdGroup, kind: Kind, id: string, patch: Partial<Row>): CcAdGroup {
  if (kind === 'keyword' || kind === 'product') {
    return {
      ...ag,
      targets: ag.targets.map((t) => t.id !== id ? t : {
        ...t,
        label: patch.text ?? t.label,
        matchType: (patch.match ?? t.matchType) as CcTarget['matchType'],
        bid: patch.bid ?? t.bid,
        source: patch.source ?? t.source,
      }),
    };
  }
  return {
    ...ag,
    negatives: ag.negatives.map((n) => n.id !== id ? n : {
      ...n,
      text: patch.text ?? n.text,
      matchType: n.kind === 'keyword' ? ((patch.match as NegativeMatch | undefined) ?? n.matchType ?? 'negative-exact') : n.matchType,
    }),
  };
}

function removeRows(ag: CcAdGroup, kind: Kind, ids: string[]): CcAdGroup {
  if (kind === 'keyword' || kind === 'product') return { ...ag, targets: ag.targets.filter((t) => !ids.includes(t.id)) };
  return { ...ag, negatives: ag.negatives.filter((n) => !ids.includes(n.id)) };
}

function addRows(ag: CcAdGroup, kind: Kind, rows: Row[]): CcAdGroup {
  if (kind === 'keyword' || kind === 'product') {
    const added: CcTarget[] = rows.map((r) => ({ id: r.id, label: r.text, matchType: r.match as CcTarget['matchType'], bid: r.bid ?? 0, source: r.source ?? 'Custom input' }));
    return { ...ag, targets: [...ag.targets, ...added] };
  }
  const added: CcNegative[] = rows.map((r) => (kind === 'neg-keyword'
    ? { id: r.id, text: r.text, kind: 'keyword', matchType: r.match as NegativeMatch }
    : { id: r.id, text: r.text, kind: 'product' }));
  return { ...ag, negatives: [...ag.negatives, ...added] };
}

let idCounter = 0;
const newId = () => `new-${Date.now().toString(36)}-${idCounter++}`;

const parseTerms = (text: string): string[] => {
  const seen = new Set<string>();
  return text.split(/[\n,;]+/).map((t) => t.trim()).filter((t) => {
    const key = t.toLowerCase();
    if (!t || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

// ── Small marks ───────────────────────────────────────────────────────────────────────────────

const Info = ({ tip }: { tip: string }) => <span className="ccd-tm-info" title={tip}><InfoIcon size={13} color="hsl(var(--text-faint))" /></span>;
const PencilIcon = () => <svg width={13} height={13} viewBox="0 0 16 16" fill="none" aria-hidden><path d="M2.5 13.5l.7-3 7.6-7.6a1.4 1.4 0 0 1 2 0l.3.3a1.4 1.4 0 0 1 0 2l-7.6 7.6z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;

// ── The popup ─────────────────────────────────────────────────────────────────────────────────

export function TargetingPopup({ campaign, onSave, onClose }: { campaign: CcCampaign; onSave: (next: CcCampaign) => void; onClose: () => void }) {
  const uid = useId();
  const isAuto = campaign.kind === 'auto';
  const kinds: Kind[] = isAuto ? ['neg-keyword', 'neg-product'] : ['keyword', 'product', 'neg-keyword', 'neg-product'];

  const [work, setWork] = useState<CcCampaign>(campaign);
  const [agId, setAgId] = useState(campaign.adGroups[0]?.id ?? '');
  const [kind, setKind] = useState<Kind>(kinds[0]);
  const [text, setText] = useState('');
  const [matches, setMatches] = useState<string[]>([]);
  const [bid, setBid] = useState(() => campaign.adGroups.flatMap((a) => a.targets)[0]?.bid ?? 0.75);
  const [notice, setNotice] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [filterText, setFilterText] = useState('');
  const [filters, setFilters] = useState<FilterRule[]>([]);

  const ag = work.adGroups.find((a) => a.id === agId) ?? work.adGroups[0];
  const def = KINDS[kind];
  const rows = useMemo(() => (ag ? rowsOf(ag, kind) : []), [ag, kind]);
  const dirty = JSON.stringify(work) !== JSON.stringify(campaign);

  const dialogRef = useRef<HTMLDivElement>(null);
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !dirtyRef.current) closeRef.current(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); opener?.focus?.(); };
  }, []);

  function keepFocusInside(e: React.KeyboardEvent) {
    if (e.key !== 'Tab') return;
    const items = dialogRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)');
    if (!items || items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === dialogRef.current)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
  }

  const editAdGroup = (fn: (a: CcAdGroup) => CcAdGroup) => setWork((w) => ({ ...w, adGroups: w.adGroups.map((a) => (a.id === ag.id ? fn(a) : a)) }));
  const pickKind = (next: Kind) => { setKind(next); setMatches([]); setNotice(null); setSelected([]); setFilterText(''); setFilters([]); };

  // The list on the left
  const terms = useMemo(() => parseTerms(text), [text]);
  const canAdd = terms.length > 0 && (def.matches.length === 0 || matches.length > 0);
  const toggleMatch = (id: string) => setMatches((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));

  function add() {
    if (!canAdd || !ag) return;
    const existing = new Set(rows.map((r) => `${r.text.toLowerCase()}|${r.match}`));
    const matchIds = def.matches.length ? matches : ['negative-asin'];
    const fresh: Row[] = [];
    const invalid = new Set<string>();
    let duplicates = 0;
    terms.forEach((term) => matchIds.forEach((m) => {
      const needsAsin = kind === 'neg-product' || (kind === 'product' && m === 'product');
      if (needsAsin && !ASIN.test(term)) { invalid.add(term); return; }
      const value = needsAsin ? term.toUpperCase() : term;
      const key = `${value.toLowerCase()}|${m}`;
      if (existing.has(key)) { duplicates += 1; return; }
      existing.add(key);
      fresh.push({ id: newId(), text: value, match: m, bid: def.hasBid ? bid : null, source: def.hasBid ? 'Custom input' : null });
    }));
    if (fresh.length) editAdGroup((a) => addRows(a, kind, fresh));
    if (fresh.length) setText('');
    const parts = [fresh.length ? `Added ${plural(fresh.length, def.noun)}.` : 'Nothing was added.'];
    if (duplicates) parts.push(`${plural(duplicates, 'duplicate')} skipped.`);
    if (invalid.size) parts.push(`${plural(invalid.size, 'entry', 'entries')} ${invalid.size === 1 ? "isn't" : "aren't"} a valid ASIN.`);
    setNotice(parts.join(' '));
  }

  // The table on the right
  const q = filterText.trim().toLowerCase();
  const shown = rows.filter((r) => (!q || r.text.toLowerCase().includes(q)) && matchesFilters(r, filters, TARGET_FILTERS));
  const selectedHere = selected.filter((id) => rows.some((r) => r.id === id));
  const allOn = shown.length > 0 && shown.every((r) => selectedHere.includes(r.id));
  const toggleRow = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const toggleAll = () => setSelected(allOn ? selected.filter((id) => !shown.some((r) => r.id === id)) : Array.from(new Set([...selected, ...shown.map((r) => r.id)])));
  const clearSelected = () => { editAdGroup((a) => removeRows(a, kind, selectedHere)); setSelected([]); };

  const matchChoices = (current: string) => {
    const base = def.matches.map((m) => m.id);
    return base.includes(current) ? base : [...base, current];
  };

  return createPortal(
    <div className="ccd-tm-back" onMouseDown={() => { if (!dirty) onClose(); }}>
      <div
        ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={`${uid}-title`} tabIndex={-1} className="ccd-tm"
        onMouseDown={(e) => e.stopPropagation()} onKeyDown={keepFocusInside}
      >
        <header className="ccd-tm-head">
          <div style={{ minWidth: 0 }}>
            <h2 id={`${uid}-title`} className="ccd-tm-title">Edit targeting</h2>
            <div className="ccd-tm-sub" title={campaignLabel(work)}>
              <b>Campaign:</b> {campaignLabel(work)}
              {work.adGroups.length === 1 && <> <span aria-hidden className="ccd-tm-sep">/</span> <b>Ad group:</b> {ag?.name}</>}
            </div>
          </div>
          <div className="ccd-tm-actions">
            {dirty && <span className="ccd-tm-dirty">Unsaved changes</span>}
            <Button variant="text" onClick={onClose}>Cancel</Button>
            <HoldButton tone="primary" size="default" disabled={!dirty} onConfirm={() => onSave(work)}>Save targeting</HoldButton>
          </div>
        </header>

        <div className="ccd-tm-body">
          <div className="ccd-tm-left ccd-scroll">
            <div className="ccd-tm-field">
              <label className="ccd-tm-label" htmlFor={`${uid}-kind`}>Add as <Info tip="Choose what you are adding. The table on the right switches to match." /></label>
              <select id={`${uid}-kind`} className="ccd-tm-select ccd-input" value={kind} onChange={(e) => pickKind(e.target.value as Kind)}>
                {kinds.map((k) => <option key={k} value={k}>{KINDS[k].label} ({ag ? rowsOf(ag, k).length : 0})</option>)}
              </select>
              {isAuto && <p className="ccd-tm-hint">Automatic campaigns are matched by the marketplace, so only negatives can be added.</p>}
            </div>

            {work.adGroups.length > 1 && (
              <div className="ccd-tm-field">
                <label className="ccd-tm-label" htmlFor={`${uid}-ag`}>Ad group</label>
                <select id={`${uid}-ag`} className="ccd-tm-select ccd-input" value={ag?.id} onChange={(e) => { setAgId(e.target.value); setSelected([]); }}>
                  {work.adGroups.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
            )}

            <div className="ccd-tm-field">
              <div className="ccd-tm-labelrow">
                <label className="ccd-tm-label" htmlFor={`${uid}-list`}>Enter list <Info tip="One entry per line. Commas also work." /></label>
                <button type="button" className="ccd-tm-add" disabled={!canAdd} onClick={add}>Add {kind.startsWith('neg') ? 'negative ' : ''}{def.noun}s</button>
              </div>
              <textarea
                id={`${uid}-list`} className="ccd-tm-text ccd-input" value={text} placeholder={def.placeholder} spellCheck={false}
                onChange={(e) => { setText(e.target.value); setNotice(null); }}
              />
              <div className="ccd-tm-count ccd-num">{String(terms.length).padStart(2, '0')} {terms.length === 1 ? def.noun : `${def.noun}s`} entered</div>
              {notice && <div role="status" className="ccd-tm-notice">{notice}</div>}
            </div>

            {def.matches.length > 0 && (
              <div className="ccd-tm-field">
                <div className="ccd-tm-label">Match type <Info tip="Pick one or more. Each entry is added once per match type." /></div>
                <div className="ccd-tm-checks" role="group" aria-label="Match type">
                  {def.matches.map((m) => (
                    <button key={m.id} type="button" role="checkbox" aria-checked={matches.includes(m.id)} className="ccd-tm-check" onClick={() => toggleMatch(m.id)}>
                      <ChoiceMark checked={matches.includes(m.id)} size={16} />{m.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {def.hasBid && (
              <div className="ccd-tm-field">
                <div className="ccd-tm-label">Bid <Info tip="The bid for everything you add now. You can change each one in the table." /></div>
                <NumField value={bid} prefix="$" width={64} label="Bid for new targets" onCommit={setBid} />
              </div>
            )}
          </div>

          <div className="ccd-tm-div" aria-hidden />

          <div className="ccd-tm-right">
            <div className="ccd-tm-rh">
              <h3>Added targets <span>{def.label}</span><b className="ccd-num">{rows.length}</b></h3>
            </div>

            <DataTableToolbar
              searchValue={filterText}
              onSearchChange={setFilterText}
              searchPlaceholder="Search added targets"
              filterFields={def.hasBid ? TARGET_FILTER_FIELDS : []}
              activeFilters={filters}
              onFiltersChange={setFilters}
              tools={
                <BarIconButton
                  icon={Trash2} label="Remove the ticked targets" name="Clear" tone="danger"
                  badge={selectedHere.length || undefined} disabled={selectedHere.length === 0} onClick={clearSelected}
                />
              }
            />

            <div data-table-frame className="min-h-0 flex-1">
              <Table variant="secondary" className="table-fixed" style={{ minWidth: 560 }}>
                <colgroup>
                  <col style={{ width: 44 }} /><col /><col style={{ width: def.hasBid ? 112 : kind === 'neg-keyword' ? 170 : 150 }} />{def.hasBid && <col style={{ width: 104 }} />}
                </colgroup>
                <TableHeader>
                  <TableRow>
                    <TableHead>
                      <Checkbox checked={allOn} aria-label="Select all shown" disabled={shown.length === 0} onCheckedChange={toggleAll} />
                    </TableHead>
                    <TableHead>{def.term}</TableHead>
                    <TableHead>Match type</TableHead>
                    {def.hasBid && <TableHead>Bid</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody
                  empty={
                    <TableEmpty
                      colSpan={def.hasBid ? 4 : 3}
                      kind={rows.length === 0 ? 'empty' : 'filtered'}
                      title={rows.length === 0 ? `No ${def.label.toLowerCase()} yet` : 'Nothing matches these filters'}
                      tip={rows.length === 0 ? 'Enter a list on the left and choose Add.' : 'Reset the filters to see everything in this ad group.'}
                    />
                  }
                >
                  {shown.map((r) => {
                    const on = selectedHere.includes(r.id);
                    return (
                      <TableRow key={r.id} data-state={on ? 'selected' : undefined}>
                        <TableCell>
                          <Checkbox checked={on} aria-label={`Select ${r.text}`} onCheckedChange={() => toggleRow(r.id)} />
                        </TableCell>
                        <TableCell>
                          <input
                            className="ccd-tm-cell" value={r.text} aria-label={`${def.term} ${r.text}`} title={r.text}
                            onChange={(e) => editAdGroup((a) => patchRow(a, kind, r.id, { text: e.target.value }))}
                            onBlur={(e) => {
                              const v = e.target.value.trim();
                              if (!v) editAdGroup((a) => removeRows(a, kind, [r.id]));
                              else if (v !== r.text) editAdGroup((a) => patchRow(a, kind, r.id, { text: v }));
                            }}
                          />
                        </TableCell>
                        <TableCell>
                          {def.matches.length > 0 ? (
                            <select className="ccd-tm-cell" aria-label={`Match type for ${r.text}`} value={r.match} onChange={(e) => editAdGroup((a) => patchRow(a, kind, r.id, { match: e.target.value }))}>
                              {matchChoices(r.match).map((m) => <option key={m} value={m}>{MATCH_LABEL[m] ?? m}</option>)}
                            </select>
                          ) : <span className="ccd-tm-static">{MATCH_LABEL[r.match]}</span>}
                        </TableCell>
                        {def.hasBid && (
                          <TableCell><NumField value={r.bid ?? 0} prefix="$" width={44} label={`Bid for ${r.text}`} onCommit={(v) => editAdGroup((a) => patchRow(a, kind, r.id, { bid: v }))} /></TableCell>
                        )}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

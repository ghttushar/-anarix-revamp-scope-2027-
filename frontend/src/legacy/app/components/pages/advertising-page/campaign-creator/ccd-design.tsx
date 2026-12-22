// @ts-nocheck -- ported verbatim from the source repo, which uses looser TS settings
import { AnimatePresence, motion } from 'motion/react';
import { MANUAL_STRATEGY_CATALOG, STRUCTURE_CATALOG, TARGETING_STRATEGY_CATALOG, budgetSummary, type CcDraft, type CcProduct, type CcStepId } from './campaign-creator.types';
import { BORDER, BRAND, CheckIcon, FONT, GOOD, HAIR, TEXT_FAINT, TEXT_MUTED, TEXT_PRIMARY } from './campaign-creator-ui';
export { CampaignSummaryProvider } from './campaign-summary-context';

/**
 * The line under Targeting in the summary: the Auto count (Amazon's Auto types; Walmart, which has none, its expanded
 * targeting), then the Manual strategies when any are picked.
 */
function targetingSub(draft: CcDraft): string | undefined {
  const parts: string[] = [];
  if (draft.targetingStrategies.includes('auto')) {
    if (draft.marketplace === 'walmart') {
      const n = Number(draft.expandedTargeting.brandTerms) + Number(draft.expandedTargeting.complementary);
      parts.push(n ? `${n} expanded targeting` : 'No expanded targeting');
    } else parts.push(`${draft.autoTypes.length} Auto type${draft.autoTypes.length === 1 ? '' : 's'}`);
  }
  const strategies = MANUAL_STRATEGY_CATALOG.filter((s) => (draft.manualStrategies ?? []).includes(s.id)).map((s) => s.label);
  if (strategies.length) parts.push(strategies.join(', '));
  return parts.length ? parts.join(' · ') : undefined;
}

/** Signals' page tint — what every card sits on. */
export const PAGE_TINT = 'hsl(var(--muted))';
export const DISPLAY = "Satoshi, Noto Sans, sans-serif";

// ── Card ──────────────────────────────────────────────────────────────────────────────────────

/** A white surface. An optional title becomes a quiet header row with a hairline under it. */
export function Panel({ children, title, aside, pad = 20, style, className }: {
  children: React.ReactNode; title?: React.ReactNode; aside?: React.ReactNode; pad?: number | string; style?: React.CSSProperties; className?: string;
}) {
  return (
    <section className={`ccd-panel ${className ?? ''}`} style={{ background: 'hsl(var(--card))', border: `1px solid ${BORDER}`, borderRadius: 16, overflow: 'hidden', minWidth: 0, ...style }}>
      {title && (
        <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '14px 20px', borderBottom: `1px solid ${HAIR}` }}>
          <h2 style={{ margin: 0, font: `600 14px/1.3 ${DISPLAY}`, color: TEXT_PRIMARY, letterSpacing: '-0.01em' }}>{title}</h2>
          {aside}
        </header>
      )}
      <div style={{ padding: pad }}>{children}</div>
    </section>
  );
}

// ── Previous-step summary (kept for reference by other modules) ────────────────────────────────

export interface SummaryItem { id: CcStepId; label: string; value: string; sub?: string }

export function summaryFor(step: CcStepId, draft: CcDraft, selectedProducts: CcProduct[]): SummaryItem[] {
  const n = selectedProducts.length;
  const items: SummaryItem[] = [];
  if (step === 'products') items.push({ id: 'entry', label: 'Ad type', value: 'Sponsored Products', sub: 'Amazon' });
  if (['objectives', 'targeting', 'structure'].includes(step)) {
    items.push({ id: 'products', label: 'Products', value: `${n} product${n === 1 ? '' : 's'} selected` });
  }
  if (['targeting', 'structure'].includes(step)) {
    const extras = Object.values(draft.extraObjectives).filter((v) => v !== null).length;
    items.push({
      id: 'objectives', label: 'Goals', value: budgetSummary(draft),
      sub: [draft.targetAcos != null ? `${draft.targetAcos}% target ACOS` : 'No ACOS target', ...(extras ? [`+${extras} more`] : [])].join(' · '),
    });
  }
  if (step === 'structure') {
    const names = draft.targetingStrategies.map((s) => TARGETING_STRATEGY_CATALOG[s].label);
    items.push({ id: 'targeting', label: 'Targeting', value: names.length ? names.join(', ') : 'None yet', sub: targetingSub(draft) });
  }
  return items;
}

// ── Live campaign summary (right column) ──────────────────────────────────────────────────────

const ORDER: CcStepId[] = ['entry', 'products', 'objectives', 'targeting', 'structure'];

/** Rows for the live summary: every step's choice, filled in once that step has been passed. */
function liveRows(step: CcStepId, draft: CcDraft, selectedProducts: CcProduct[]) {
  const ci = ORDER.indexOf(step);
  const passed = (id: CcStepId) => ORDER.indexOf(id) < ci;
  const n = selectedProducts.length;
  const extras = Object.values(draft.extraObjectives).filter((v) => v !== null).length;
  const names = draft.targetingStrategies.map((s) => TARGETING_STRATEGY_CATALOG[s].label);
  const structure = STRUCTURE_CATALOG.find((s) => s.id === draft.structureId);
  return [
    { id: 'entry', label: 'Ad type', set: passed('entry'), value: 'Sponsored Products', sub: 'Amazon' },
    { id: 'products', label: 'Products', set: passed('products'), value: `${n} product${n === 1 ? '' : 's'}`, sub: selectedProducts.slice(0, 2).map((p) => p.name ?? p.title).filter(Boolean).join(', ') || undefined },
    { id: 'objectives', label: 'Goals', set: passed('objectives'), value: budgetSummary(draft), sub: [draft.targetAcos != null ? `${draft.targetAcos}% target ACOS` : 'No ACOS target', ...(extras ? [`+${extras} more`] : [])].join(' · ') },
    { id: 'targeting', label: 'Targeting', set: passed('targeting'), value: names.length ? names.join(', ') : 'None', sub: targetingSub(draft) },
    { id: 'structure', label: 'Structure', set: passed('structure'), value: structure ? structure.name : draft.structureId === 'custom' ? 'Custom' : '—', sub: structure?.tagline },
  ] as { id: CcStepId; label: string; set: boolean; value: string; sub?: string }[];
}

export function LiveSummary({ step, draft, selectedProducts, onJump }: {
  step: CcStepId; draft: CcDraft; selectedProducts: CcProduct[]; onJump: (id: CcStepId) => void;
}) {
  const rows = liveRows(step, draft, selectedProducts);
  const done = rows.filter((r) => r.set).length;
  return (
    <aside className="ccd-summary" style={{ background: 'hsl(var(--card))', border: `1px solid ${BORDER}`, borderRadius: 18, overflow: 'hidden', boxShadow: 'var(--ccd-shadow-card)' }}>
      <div style={{ padding: '18px 20px 16px', background: 'var(--ccd-summary-head)', color: 'hsl(var(--primary-foreground))' }}>
        <div style={{ font: `600 10.5px/1 ${FONT}`, letterSpacing: '.12em', textTransform: 'uppercase', opacity: 0.75 }}>Your campaign</div>
        <div style={{ marginTop: 8, display: 'flex', alignItems: 'baseline', gap: 6 }}>
          <span className="ccd-num" style={{ font: `700 28px/1 ${DISPLAY}`, letterSpacing: '-0.02em' }}>{done}</span>
          <span style={{ font: `500 13px/1 ${FONT}`, opacity: 0.8 }}>of {rows.length} decisions made</span>
        </div>
        <div style={{ marginTop: 14, height: 4, borderRadius: 4, background: 'rgba(255, 255, 255, .2)', overflow: 'hidden' }}>
          <motion.div initial={false} animate={{ width: `${(done / rows.length) * 100}%` }} transition={{ type: 'spring', stiffness: 180, damping: 26 }} style={{ height: '100%', borderRadius: 4, background: 'hsl(var(--card))' }} />
        </div>
      </div>
      <ul style={{ listStyle: 'none', margin: 0, padding: 8 }}>
        {rows.map((r) => {
          const current = r.id === step;
          return (
            <li key={r.id}>
              <button type="button" disabled={!r.set} onClick={() => r.set && onJump(r.id)} className={r.set ? 'ccd-row' : undefined} title={r.set ? `Edit ${r.label.toLowerCase()}` : undefined}
                style={{ width: '100%', display: 'flex', alignItems: 'flex-start', gap: 12, padding: '11px 12px', border: 'none', borderRadius: 12, textAlign: 'left', background: current ? 'var(--ccd-brand-tint)' : 'transparent', cursor: r.set ? 'pointer' : 'default' }}>
                <span style={{ flex: 'none', marginTop: 1, width: 20, height: 20, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: r.set ? 'hsl(var(--success) / 0.12)' : current ? 'hsl(var(--card))' : 'hsl(var(--muted))', boxShadow: r.set ? 'inset 0 0 0 1px hsl(var(--success) / 0.4)' : current ? `inset 0 0 0 1.5px ${BRAND}` : 'none' }}>
                  {r.set ? <CheckIcon size={11} color={GOOD} /> : current ? <span className="ccd-pulse" style={{ width: 6, height: 6, borderRadius: '50%', background: BRAND }} /> : null}
                </span>
                <span style={{ minWidth: 0, flex: 1 }}>
                  <span style={{ display: 'block', font: `600 11px/1.3 ${FONT}`, letterSpacing: '.06em', textTransform: 'uppercase', color: current ? BRAND : TEXT_FAINT }}>{r.label}</span>
                  <AnimatePresence mode="wait" initial={false}>
                    {r.set ? (
                      <motion.span key="v" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} style={{ display: 'block' }}>
                        <span style={{ display: 'block', marginTop: 3, font: `600 13.5px/1.35 ${FONT}`, color: TEXT_PRIMARY, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.value}</span>
                        {r.sub && <span style={{ display: 'block', marginTop: 1, font: `400 12px/1.4 ${FONT}`, color: TEXT_MUTED, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.sub}</span>}
                      </motion.span>
                    ) : (
                      <motion.span key="e" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ display: 'block', marginTop: 3, font: `400 13px/1.35 ${FONT}`, color: current ? 'hsl(var(--text-body))' : TEXT_FAINT }}>
                        {current ? 'Deciding now…' : 'Not set yet'}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}


/** Legacy horizontal summary — superseded by LiveSummary. */
export function StepSummary(_: { items: SummaryItem[]; onJump: (id: CcStepId) => void }) {
  return null;
}

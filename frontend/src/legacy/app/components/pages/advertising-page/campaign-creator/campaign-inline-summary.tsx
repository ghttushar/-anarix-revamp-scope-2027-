// @ts-nocheck -- presentation-only campaign brief for the ported creator
import { Fragment } from 'react';
import { motion } from 'motion/react';
import { STRUCTURE_CATALOG, type CcStepId } from './campaign-creator.types';
import { useCampaignSummary } from './campaign-summary-context';
import ScopeSwitch from './scope-switch';

const ICONS = {
  ad: <><rect x="3" y="4" width="18" height="16" rx="3"/><path d="m8 13 3-3 3 3 3-3 4 4M8 8h.01"/></>,
  products: <><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/></>,
  budget: <><circle cx="12" cy="12" r="9"/><path d="M15.5 8.5c-.8-.7-1.9-1-3.1-1-1.7 0-3 .8-3 2s1.1 1.8 3 2.2 3 1 3 2.2-1.3 2.1-3 2.1c-1.4 0-2.7-.5-3.6-1.3M12 5.5v13"/></>,
  target: <><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/></>,
  keywords: <><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5.5 5.5M8 10.5h5M10.5 8v5"/></>,
  structure: <><rect x="3" y="4" width="6" height="5" rx="1"/><rect x="15" y="4" width="6" height="5" rx="1"/><rect x="9" y="15" width="6" height="5" rx="1"/><path d="M6 9v3h12V9M12 12v3"/></>,
};

function Glyph({ type }: { type: keyof typeof ICONS }) {
  return <svg viewBox="0 0 24 24" aria-hidden>{ICONS[type]}</svg>;
}

function ProductStack({ products }: { products: ReturnType<typeof useCampaignSummary>['selectedProducts'] }) {
  return (
    <span className="ccd-setup-products" aria-hidden>
      {products.slice(0, 3).map((product, index) => (
        <motion.i key={product.id} layout initial={{ opacity: 0, scale: .65, x: 12 }} animate={{ opacity: 1, scale: 1, x: 0 }} style={{ '--ccd-product-color': product.thumbnailColor, zIndex: 4 - index }} />
      ))}
      {products.length === 0 && <i className="is-empty" />}
    </span>
  );
}

/** Three bars that rise and fill with the daily budget: more budget, more bars lit. */
function BudgetStack({ budget }: { budget: number }) {
  const lit = budget <= 0 ? 0 : budget < 100 ? 1 : budget < 500 ? 2 : 3;
  const heights = [14, 23, 32];
  const shades = ['hsl(var(--primary) / 0.7)', 'hsl(var(--primary) / 0.7)', 'hsl(var(--primary))'];
  return (
    <span className="ccd-dyn" aria-hidden>
      {heights.map((h, i) => (
        <motion.i
          key={i} className="ccd-dyn-bar" style={{ left: 6 + i * 16 }}
          initial={{ height: 6, opacity: 0 }} animate={{ height: h, opacity: 1, backgroundColor: i < lit ? shades[i] : 'hsl(var(--line-2))' }}
          transition={{ type: 'spring', stiffness: 220, damping: 22, delay: i * 0.05 }}
        />
      ))}
    </span>
  );
}

/** Keywords as a short list that fills in as keywords are added, with a magnifier: the same footprint as the other tiles' graphics. */
function KeywordsMark({ count }: { count: number }) {
  const lit = count <= 0 ? 0 : count < 4 ? 1 : count < 10 ? 2 : 3;
  const bars = [14, 18, 12];
  return (
    <span className="ccd-dyn" aria-hidden>
      <svg width="58" height="40" viewBox="0 0 58 40" fill="none">
        {[0, 1, 2].map((i) => {
          const on = i < lit;
          return (
            <g key={i}>
              <rect x="3" y={3 + i * 12} width="40" height="9.5" rx="4.75" fill="hsl(var(--card))" stroke={on ? 'hsl(var(--primary))' : 'hsl(var(--primary) / 0.14)'} strokeWidth="1.2" style={{ transition: 'stroke 240ms ease-out' }} />
              <circle cx="8.6" cy={7.75 + i * 12} r="2" fill={on ? 'hsl(var(--primary))' : 'hsl(var(--line-2))'} style={{ transition: 'fill 240ms ease-out' }} />
              <rect x="14" y={6.5 + i * 12} width={bars[i] + 8} height="2.5" rx="1.25" fill={on ? 'hsl(var(--input))' : 'hsl(var(--line-2))'} />
            </g>
          );
        })}
        <circle cx="48" cy="26" r="6" fill="hsl(var(--card))" stroke="hsl(var(--primary))" strokeWidth="1.6" />
        <path d="m52.4 30.4 3.4 3.4" stroke="hsl(var(--primary))" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    </span>
  );
}

/** The chosen ad format as a tiny placement preview: a promoted result that slides in among the normal ones. */
function AdFormatMark() {
  return (
    <span className="ccd-dyn" aria-hidden>
      <svg width="58" height="40" viewBox="0 0 58 40" fill="none">
        <rect x="4" y="3" width="50" height="34" rx="7" fill="hsl(var(--card))" stroke="hsl(var(--primary) / 0.14)" strokeWidth="1.2" />
        <rect x="10" y="8" width="26" height="4" rx="2" fill="hsl(var(--line-2))" />
        <rect x="10" y="30" width="36" height="3.5" rx="1.75" fill="hsl(var(--line-2))" />
        <motion.g initial={{ y: 9, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 18, delay: 0.1 }}>
          <rect x="7.5" y="14.5" width="43" height="13.5" rx="4.5" fill="hsl(var(--card))" stroke="hsl(var(--primary))" strokeWidth="1.3" />
          <rect x="11" y="17.5" width="8" height="8" rx="2.4" fill="hsl(var(--primary) / 0.14)" />
          <path d="M12.6 22.4a2.4 2.4 0 0 1 4.8 0" stroke="hsl(var(--primary))" strokeWidth="1.2" strokeLinecap="round" />
          <rect x="22" y="18" width="16" height="2.4" rx="1.2" fill="hsl(var(--input))" />
          <rect x="22" y="22.4" width="11" height="2.2" rx="1.1" fill="hsl(var(--border))" />
          <rect x="40" y="19.5" width="8" height="4.5" rx="2.25" fill="hsl(var(--primary))" />
        </motion.g>
      </svg>
    </span>
  );
}

/**
 * The targeting choices as a miniature of the Targeting tables: an Auto bar on top, then the Manual table's two rows,
 * keyword targeting (Broad, Phrase, Exact) and product targeting (ASIN Exact, ASIN Expanded, Category). A cell fills in
 * when its option is ticked.
 */
function RouteDots({ routes, keywordsOnly }: { routes: string[]; keywordsOnly?: boolean }) {
  const on = new Set(routes);
  const rows = [
    { y: 14, ids: ['broad', 'phrase', 'exact'] },
    // Walmart has no product targeting, so no product row.
    ...(keywordsOnly ? [] : [{ y: 26, ids: ['product', 'asin-expanded', 'category'] }]),
  ];
  const LIT = 'hsl(var(--primary))';
  const UNLIT = 'hsl(var(--line-2))';
  const W = (54 - 4) / 3;
  let n = 0;
  return (
    <span className="ccd-dyn" aria-hidden>
      <svg width="58" height="40" viewBox="0 0 58 40" fill="none">
        <motion.rect x="2" y="2" width="54" height="7" rx="3.5" initial={false} animate={{ fill: on.has('auto') ? 'hsl(var(--muted-foreground))' : UNLIT }} transition={{ duration: 0.28 }} />
        {rows.map((r) => (
          <g key={r.y}>
            {r.ids.map((id, k) => (
              <motion.rect
                key={id} x={2 + k * (W + 2)} y={r.y} width={W} height={9} rx={2.6}
                initial={false} animate={{ fill: on.has(id) ? LIT : UNLIT }} transition={{ duration: 0.28, delay: n++ * 0.03 }}
              />
            ))}
          </g>
        ))}
      </svg>
    </span>
  );
}

/** A campaign node on top with its ad-group nodes below; the shape follows the chosen structure. */
function StructureNodes({ structureId }: { structureId?: string }) {
  const set = !!structureId;
  const leaves = structureId === 'consolidated' ? 2 : 3;
  const xs = leaves === 2 ? [9, 35] : [2, 22, 42];
  return (
    <span className="ccd-dyn" aria-hidden>
      <svg width="58" height="40" viewBox="0 0 58 40" fill="none">
        {xs.map((x) => (
          <motion.path key={'l' + x + leaves} d={`M29 14V20H${x + 7}V26`} stroke={set ? 'hsl(var(--primary) / 0.32)' : 'hsl(var(--border))'} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"
            initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.4 }} />
        ))}
        <rect x="22" y="3" width="14" height="11" rx="3" fill={set ? 'hsl(var(--primary))' : 'hsl(var(--card))'} stroke={set ? 'hsl(var(--primary))' : 'hsl(var(--input))'} strokeWidth="1.4" strokeDasharray={set ? undefined : '2.5 2.5'} />
        {xs.map((x, i) => (
          <motion.rect key={'n' + x + leaves} x={x} y="26" width="14" height="11" rx="3" fill={set ? 'hsl(var(--primary) / 0.14)' : 'hsl(var(--card))'} stroke={set ? 'hsl(var(--primary) / 0.7)' : 'hsl(var(--input))'} strokeWidth="1.4" strokeDasharray={set ? undefined : '2.5 2.5'}
            initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.08 * i, type: 'spring', stiffness: 260, damping: 20 }} style={{ transformBox: 'fill-box', transformOrigin: 'center' }} />
        ))}
      </svg>
    </span>
  );
}

/** Preview as a stack of campaign cards, the front one filled in: the same footprint as the other tiles' graphics. */
function PreviewMark() {
  return (
    <span className="ccd-dyn" aria-hidden>
      <svg width="58" height="40" viewBox="0 0 58 40" fill="none">
        <rect x="16" y="2" width="38" height="26" rx="6" fill="hsl(var(--muted))" stroke="hsl(var(--primary) / 0.14)" strokeWidth="1.2" />
        <rect x="10" y="7" width="38" height="26" rx="6" fill="hsl(var(--card))" stroke="hsl(var(--border))" strokeWidth="1.2" />
        <rect x="4" y="12" width="38" height="26" rx="6" fill="hsl(var(--card))" stroke="hsl(var(--primary))" strokeWidth="1.3" />
        <rect x="9" y="17" width="14" height="4" rx="2" fill="hsl(var(--primary))" />
        <rect x="9" y="25" width="26" height="2.6" rx="1.3" fill="hsl(var(--border))" />
        <rect x="9" y="30" width="18" height="2.6" rx="1.3" fill="hsl(var(--line-2))" />
      </svg>
    </span>
  );
}

/** The campaigns chosen with the ad format, as the Ad format tile writes them. */
const MODE_LABEL = { auto: 'Auto', manual: 'Manual', both: 'Auto and manual' };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** The titles of the open step's tile. */
const ACTIVE_TITLE = { products: 'Products', keywords: 'Keywords', objectives: 'Objectives', targeting: 'Targeting', structure: 'Structure', preview: 'Preview' };

const Tick = () => (
  <i className="ccd-jb-tick" aria-hidden><svg width="9" height="9" viewBox="0 0 16 16" fill="none"><path d="M3.5 8.4l3 3 6-6.4" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg></i>
);

const Cross = () => (
  <i className="ccd-jb-tick ccd-jb-cross" aria-hidden><svg width="8" height="8" viewBox="0 0 16 16" fill="none"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></svg></i>
);

/**
 * One bar for the whole journey. Steps already done are summary tiles you can go back to, the step you are on is
 * the open tile (with the group dropdown), and the steps still to come are plain numbered chips.
 */
export function JourneyBar() {
  const context = useCampaignSummary();
  if (!context || !context.steps || !context.steps.some((st) => st.id === context.step)) return null;
  const { step, draft, selectedProducts, totalProducts, groupCount = 0, onJump, steps, furthestIndex, issueStep } = context;
  const structure = STRUCTURE_CATALOG.find((item) => item.id === draft.structureId);
  // What was added on Keywords lives in the campaigns: targets typed in there, and negatives whose ids come from its
  // popup ("kw-…"), as opposed to the ones a structure builds in.
  const adGroups = (draft.generatedCampaigns ?? []).flatMap((c) => c.adGroups);
  const keywordCount = adGroups.reduce((n, ag) => n + ag.targets.filter((t) => t.source === 'Custom input').length, 0);
  const negativeCount = adGroups.reduce((n, ag) => n + ag.negatives.filter((x) => x.id.includes('-kw-')).length, 0);
  const kwTotal = keywordCount + negativeCount;
  // On Amazon the step also takes product targets, so it is named for both.
  const keywordsName = draft.marketplace === 'walmart' ? 'Keywords' : 'Keywords & product targets';
  const kwSummary = `${plural(keywordCount, 'keyword')} · ${plural(negativeCount, 'negative')}`;
  const productCount = totalProducts ?? selectedProducts.length;

  const graphic = {
    entry: <AdFormatMark />,
    products: <ProductStack products={selectedProducts} />,
    keywords: <KeywordsMark count={kwTotal} />,
    objectives: <BudgetStack budget={draft.dailyBudget} />,
    targeting: <RouteDots routes={draft.targetingStrategies} keywordsOnly={draft.marketplace === 'walmart'} />,
    structure: <StructureNodes structureId={draft.structureId} />,
    preview: <PreviewMark />,
  };
  const done = {
    entry: { eyebrow: 'Sponsored Products', value: MODE_LABEL[draft.campaignMode ?? 'both'] },
    products: { eyebrow: 'Products', value: `${plural(productCount, 'product')} · ${plural(groupCount, 'group')}` },
    keywords: { eyebrow: keywordsName, value: kwSummary },
    objectives: { eyebrow: 'Objectives', value: null },
    targeting: { eyebrow: 'Targeting', value: null },
    structure: { eyebrow: 'Structure', value: structure?.name ?? 'Custom' },
  };

  const list = [{ id: 'entry', label: 'Ad format' }, ...steps];
  const current = list.findIndex((item) => item.id === step);

  return (
    <nav className="ccd-jb" aria-label="Campaign creation steps">
      <ol>
        {list.map((item, i) => {
          const isActive = i === current;
          const isDone = i < current;
          const reachable = i === 0 || i - 1 <= furthestIndex;
          const hasIssue = item.id === issueStep;
          return (
            <Fragment key={item.id}>
            {i > 0 && <li className={`ccd-jb-rail${i <= current ? ' is-done' : ''}`} aria-hidden />}
            <li className={`ccd-jb-li${isActive ? ' is-active' : ''}`}>
              {isDone && (
                <button type="button" className={`ccd-jb-tile${hasIssue ? ' is-issue' : ''}`} disabled={!reachable} onClick={() => onJump(item.id)} aria-label={`${done[item.id].eyebrow}${done[item.id].value ? `: ${done[item.id].value}` : ''}.${hasIssue ? ' Needs a fix.' : ''} Go back to this step`}>
                  {graphic[item.id]}
                  {done[item.id].value === null ? (
                    <span className="ccd-jb-copy ccd-jb-copy--name"><strong>{done[item.id].eyebrow}</strong></span>
                  ) : (
                    <span className="ccd-jb-copy" title={item.id === 'keywords' ? `${plural(keywordCount, 'keyword')} · ${plural(negativeCount, 'negative keyword')}` : `${done[item.id].eyebrow}: ${done[item.id].value}`}><small>{done[item.id].eyebrow}</small><strong>{done[item.id].value}</strong></span>
                  )}
                  {hasIssue ? <Cross /> : <Tick />}
                </button>
              )}
              {isActive && ACTIVE_TITLE[item.id] && (
                <div className={`ccd-jb-active${hasIssue ? ' is-issue' : ''}`} aria-current="step">
                  {graphic[item.id]}
                  <span className="ccd-jb-title">{item.id === 'keywords' ? keywordsName : ACTIVE_TITLE[item.id]}</span>
                  {hasIssue && <Cross />}
                </div>
              )}
              {/* A step already reached stays one click away, so going back never costs the progress made after it. */}
              {i > current && reachable && (
                <button type="button" className="ccd-jb-tile ccd-jb-tile--ahead" onClick={() => onJump(item.id)} aria-label={`${item.id === 'keywords' ? keywordsName : item.label}. Go forward to this step`}>
                  {graphic[item.id]}
                  <span className="ccd-jb-copy ccd-jb-copy--name"><strong>{item.id === 'keywords' ? keywordsName : item.label}</strong></span>
                  {i - 1 < furthestIndex && <Tick />}
                </button>
              )}
              {i > current && !reachable && (
                <div className="ccd-jb-chip"><span className="ccd-jb-node">{i}</span><span>{item.id === 'keywords' ? keywordsName : item.label}</span></div>
              )}
            </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}

/** Ends a page heading with "for" and a group dropdown. */
export function HeadingGroup({ children }: { children: React.ReactNode }) {
  return <span className="ccd-h-group">{' for '}{children}</span>;
}

/** The group dropdown, written into the page heading on the pages that are set up group by group. */
export function GroupSwitch() {
  const context = useCampaignSummary();
  if (!context || !context.scopes || context.scopes.length === 0 || !context.onScopeChange) return null;
  const { step, scopes, activeScopeId, pendingScopes, onScopeChange, onApplyToGroups, appliedCount, onUndoApply } = context;
  return (
    <HeadingGroup>
      <ScopeSwitch scopes={scopes} activeId={activeScopeId ?? scopes[0].id} pending={pendingScopes ?? new Set()} onChange={onScopeChange} onApply={step === 'products' || step === 'keywords' ? undefined : onApplyToGroups} appliedCount={appliedCount ?? null} onUndo={onUndoApply} />
    </HeadingGroup>
  );
}

// @ts-nocheck -- ported verbatim from the source repo, which uses looser TS settings
import { toast } from '@/lib/toast';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import './campaign-creator.css';
import {
  EMPTY_DRAFT, STEP_ORDER, accountCampaignLimits, objectiveDefaults, objectivesBlocked, applyCampaignMode, flattenProducts, productsFor, splitProductsIssue, targetingBlocked, validateCampaignLimit,
  type CcDraft, type CcStepId,
} from './campaign-creator.types';
import { ArrowRightIcon, CcGlobalStyles, HAIR, PrimaryButton } from './campaign-creator-ui';
import { BackButton } from '@/components/kit/BackButton';
import { useAan } from '@/components/aan/AanContext';
import { STRUCTURE_WELCOME, useAanStructureResponder } from './aan-structure';
import { CampaignSummaryProvider, Panel } from './ccd-design';
import { JourneyBar } from './campaign-inline-summary';
import StepEntry from './steps/step-entry';
import StepProducts from './steps/step-products';
import StepKeywords from './steps/step-keywords';
import StepObjectives from './steps/step-objectives';
import StepTargeting from './steps/step-targeting';
import StepStructure from './steps/step-structure';
import StepPreview from './steps/step-preview';
import { walmartComboIssue } from './steps/plan-campaigns';
import { DEFAULT_SCOPE_ID, applyPageToGroups, applyScopedPatch, buildScopes, pickSettings, placeUngrouped, pruneGroups, totalCampaignsFor } from './product-groups';
import { allocationMatches } from './steps/budget-math';
import StepCreating from './steps/step-creating';
import CampaignModeDialog from './steps/campaign-mode-dialog';
import ResetProgressDialog from './steps/reset-progress-dialog';
import { ReasonMark, WithReason } from '@/components/kit/DisabledHint';
import { StepIndicator } from '@/components/kit/StepIndicator';
import { useLeaveGuard } from '@/hooks/useLeaveGuard';
import NoRulesDialog from './steps/no-rules-dialog';
import MarketplaceHeader from './marketplace-header';
import StepResult from './steps/step-result';
import CreationActivity, { ActivityButton } from './steps/creation-activity';
import { COUNT_ROWS, SEED_RUNS, advanceCounts, withoutCampaigns, issueHolds, type CreationRun, type FailedCampaign } from './steps/creation-runs.mock';
import RetryDialog, { objectivesValid, type CampaignFixState, type RetrySubmit } from './steps/retry-dialog';
import FixBanner from './steps/fix-banner';
import { useNavigate } from 'react-router-dom';

const NUMBERED_STEPS: { id: CcStepId; label: string }[] = [
  { id: 'products', label: 'Products' },
  { id: 'targeting', label: 'Targeting' },
  { id: 'structure', label: 'Structure' },
  { id: 'objectives', label: 'Objectives' },
  { id: 'keywords', label: 'Keywords' },
  { id: 'preview', label: 'Preview' },
];

/** Campaign-building output, not setup: changing these never undoes later steps. */
const OUTPUT_KEYS = new Set(['generatedCampaigns', 'generatedKey', 'naming']);

/** A run that finishes in the background says so with a success toast that links to the result. */
function notifyRunDone(r: CreationRun) {
  const n = r.created.campaigns[1];
  toast.success(`${n} campaign${n === 1 ? '' : 's'} created`, {
    id: `cc-run-${r.id}`,
    description: `${r.entity} finished. ${COUNT_ROWS.map(({ key, label }) => `${r.created[key][1]} ${label}`).join(', ')} created.`,
    link: { label: 'Open Campaign Manager', to: '/advertising/campaigns' },
  });
}

export default function CampaignCreator() {

  // ?view=activity opens straight onto Creation activity (where a failed-run toast links to).
  const [step, setStep] = useState<CcStepId>(() =>
    (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('view') === 'activity' ? 'activity' : 'entry'));

  // The page header carries the Marketplace dropdown (MarketplaceHeader, below) on every step; it only opens on the ad
  // format page, since every later choice depends on the marketplace.
  const onEntry = step === 'entry';
  const [furthestIndex, setFurthestIndex] = useState(0);
  const [draft, setDraft] = useState<CcDraft>(EMPTY_DRAFT);
  // Asked after the ad format: Auto, Manual, or both.
  const [modeOpen, setModeOpen] = useState(false);
  const [dir, setDir] = useState<'fwd' | 'back'>('fwd');
  // Which group the later steps are being set up for, once the products have been grouped.
  const [scopeId, setScopeId] = useState(DEFAULT_SCOPE_ID);

  // Creation activity: runs still being created, and the ones that failed.
  const [runs, setRuns] = useState<CreationRun[]>(SEED_RUNS);
  // The failed run whose Retry popup is open (config fix, reconnect, or the failed-campaign list).
  const [retrying, setRetrying] = useState<CreationRun | null>(null);
  const navigate = useNavigate();
  // A failed job (or one of its campaigns) being fixed in the flow. The user's own plan is stashed and comes back after.
  const [fixing, setFixing] = useState<{
    run: CreationRun; campaign?: FailedCampaign; keywords?: string[];
    stash: { draft: CcDraft; furthestIndex: number; scopeId: string };
  } | null>(null);
  // Per job with failed campaigns: which are fixed, and which were taken out of the retry.
  const [campaignFixes, setCampaignFixes] = useState<Record<string, CampaignFixState>>({});
  const fixStateOf = (runId: string): CampaignFixState => campaignFixes[runId] ?? { fixed: [], removed: [] };
  // The setting the marketplace rejected, highlighted on Objectives while the fix is open.
  const issue = fixing ? (fixing.campaign ? fixing.campaign.issue : fixing.run.issue) ?? null : null;

  // Runs in process count up, each at its own pace, and finish once everything is created.
  const processingKey = runs.filter((r) => r.status === 'processing' && !r.steady).map((r) => r.id + (r.pace ?? 300)).join(',');
  useEffect(() => {
    const live = runs.filter((r) => r.status === 'processing' && !r.steady);
    const timers = live.map((run) => window.setInterval(() => {
      setRuns((prev) => prev.map((r) => {
        if (r.id !== run.id || r.status !== 'processing') return r;
        const next = advanceCounts(r.created);
        if (next) return { ...r, created: next };
        notifyRunDone(r);
        return { ...r, status: 'done' };
      }));
    }, run.pace ?? 300));
    return () => timers.forEach(window.clearInterval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [processingKey]);

  // Pin the wizard to the viewport so the footer always sits at the bottom, whatever the step's content height.
  const rootRef = useRef<HTMLDivElement>(null);
  const [rootHeight, setRootHeight] = useState<number | null>(null);
  useLayoutEffect(() => {
    const measure = () => {
      if (rootRef.current) setRootHeight(Math.max(420, window.innerHeight - rootRef.current.getBoundingClientRect().top));
    };
    measure();
    // The page chrome (sub-header) mounts after this component, shifting our top edge — re-measure once it settles.
    const timers = [60, 250, 800].map((ms) => window.setTimeout(measure, ms));
    window.addEventListener('resize', measure);
    return () => { timers.forEach(window.clearTimeout); window.removeEventListener('resize', measure); };
  }, []);

  // A new step starts at the top, not wherever the last one was scrolled to.
  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => { mainRef.current?.scrollTo({ top: 0 }); }, [step]);

  const rawUpdate = (patch: Partial<CcDraft>) => setDraft((prev) => ({ ...prev, ...patch }));

  // Going back and changing an earlier step: the steps after it have to be gone through again, so ask first. A held
  // change is applied only once the user agrees; "Keep my progress" drops it and remounts the page so its inputs re-read
  // the draft. Keywords only feeds Review, and a marketplace fix-and-retry jumps straight to its step, so neither asks.
  const [pendingChange, setPendingChange] = useState<{ apply: () => void } | null>(null);
  const [resetNonce, setResetNonce] = useState(0);
  const currentIdx = step === 'entry' ? -1 : NUMBERED_STEPS.findIndex((s) => s.id === step);
  const guardOn = furthestIndex > Math.max(currentIdx, 0) && (step === 'entry' || currentIdx >= 0) && step !== 'keywords' && step !== 'preview' && !fixing;
  const changesSetup = (patch: Partial<CcDraft>, base: CcDraft) => Object.keys(patch).some((k) => !OUTPUT_KEYS.has(k) && JSON.stringify(patch[k]) !== JSON.stringify(base[k]));
  const guard = (apply: () => void, patch: Partial<CcDraft>, base: CcDraft) => {
    if (guardOn && changesSetup(patch, base)) setPendingChange({ apply });
    else apply();
  };
  const keepProgress = () => { setPendingChange(null); setResetNonce((n) => n + 1); };
  const redoLaterSteps = () => {
    const held = pendingChange;
    setPendingChange(null);
    held?.apply();
    setFurthestIndex(Math.max(currentIdx, 0));
    setDraft((prev) => ({ ...prev, generatedCampaigns: undefined, generatedKey: undefined }));
  };
  // Products stays reachable after any reset, so it is never one of the steps to redo.
  const laterSteps = NUMBERED_STEPS.slice(Math.max(currentIdx + 1, 1), furthestIndex + 1).map((s) => s.label);
  const update = (patch: Partial<CcDraft>) => guard(() => rawUpdate(patch), patch, draft);

  const products = useMemo(() => (draft.marketplace ? productsFor(draft.marketplace) : []), [draft.marketplace]);
  const selectedProducts = useMemo(() => flattenProducts(products).filter((p) => draft.productIds.includes(p.id)), [products, draft.productIds]);

  // Campaigns the account can still add — what a structure is validated against (spec §7.6).
  const campaignLimit = draft.marketplace ? accountCampaignLimits(draft.marketplace).available : 1000;

  // Product groups: each group (and the products in no group) is set up on its own, picked from a dropdown on each step.
  const scopes = useMemo(() => buildScopes(draft, selectedProducts), [draft, selectedProducts]);
  const activeScope = scopes.find((s) => s.id === scopeId) ?? scopes[0] ?? null;
  const viewDraft = activeScope ? activeScope.draft : draft;
  const viewProducts = activeScope ? activeScope.products : selectedProducts;
  const activeScopeId = activeScope?.id ?? null;
  const rawViewUpdate = (patch: Partial<CcDraft>) => setDraft((prev) => ({ ...prev, ...(activeScopeId ? applyScopedPatch(prev, activeScopeId, patch) : patch) }));
  const viewUpdate = (patch: Partial<CcDraft>) => guard(() => rawViewUpdate(patch), patch, viewDraft);

  // Ask Aan on the Structure step opens the Aan side panel, which builds the custom structure onto this page.
  const { openAan } = useAan();
  useAanStructureResponder(step === 'structure', viewDraft, viewProducts, viewUpdate);
  const askAanForStructure = () => openAan({ context: { page: 'Campaign Creator', detail: 'Campaign structure' }, welcome: STRUCTURE_WELCOME });
  const gateScopes = scopes.length ? scopes : [{ id: 'all', name: '', products: selectedProducts, settings: pickSettings(draft) }];

  // A product that is no longer selected leaves its group, and an empty group goes away.
  useEffect(() => {
    if (pruneGroups(draft.productGroups, draft.productIds) !== draft.productGroups) {
      setDraft((prev) => ({ ...prev, productGroups: pruneGroups(prev.productGroups, prev.productIds) }));
    }
  }, [draft.productIds, draft.productGroups]);

  // Every product is always in a group: new ones join Group 1 (made when the first products are added).
  useEffect(() => {
    if (placeUngrouped(draft)) {
      setDraft((prev) => { const next = placeUngrouped(prev); return next ? { ...prev, productGroups: next } : prev; });
    }
  }, [draft.productIds, draft.productGroups]);

  // Groups that still need a choice on the page being shown, marked in the dropdown.
  const pendingScopes = new Set(scopes.filter((g) => {
    if (step === 'objectives') return objectivesBlocked(g.settings, draft.marketplace) || issueHolds(issue, g.settings);
    if (step === 'targeting') return targetingBlocked(g.settings, draft.marketplace);
    if (step === 'structure') return !g.settings.structureId || (g.settings.structureId === 'custom' && !g.settings.customCampaigns) || Boolean(splitProductsIssue({ ...g.settings, marketplace: draft.marketplace }, g.products.length));
    return false;
  }).map((g) => g.id));

  // A group is done on a page once it has what the page asks for. Nothing on Keywords is required.
  const notDone = pendingScopes;
  const completedScopes = scopes.length - notDone.size;

  // Copy this page's setup from the group being set up to the groups ticked in the dropdown, with one step of undo.
  const undoApplyRef = useRef<Partial<CcDraft> | null>(null);
  const [appliedCount, setAppliedCount] = useState<number | null>(null);
  useEffect(() => {
    if (appliedCount === null) return undefined;
    const id = window.setTimeout(() => { undoApplyRef.current = null; setAppliedCount(null); }, 15000);
    return () => window.clearTimeout(id);
  }, [appliedCount]);
  useEffect(() => { undoApplyRef.current = null; setAppliedCount(null); }, [step, activeScopeId]);
  const applyToGroups = (ids: string[]) => {
    if (!activeScopeId) return;
    const result = applyPageToGroups(draft, activeScopeId, step, new Set(ids));
    if (!result) return;
    guard(() => {
      undoApplyRef.current = result.undo;
      setDraft((prev) => ({ ...prev, ...result.patch }));
      setAppliedCount(result.count);
    }, result.patch, draft);
  };
  const undoApply = () => {
    const before = undoApplyRef.current;
    undoApplyRef.current = null;
    if (before) setDraft((prev) => ({ ...prev, ...before }));
    setAppliedCount(null);
  };


  // The rejected setting is open while any group still breaks it.
  const issueOpen = Boolean(issue && gateScopes.some((g) => issueHolds(issue, g.settings)));

  const totalCampaigns = totalCampaignsFor(gateScopes, draft.marketplace);
  const limitCheck = totalCampaigns !== null ? validateCampaignLimit(totalCampaigns, campaignLimit) : { ok: true };

  const heading = (id: CcStepId) => setDir(STEP_ORDER.indexOf(id) >= STEP_ORDER.indexOf(step) ? 'fwd' : 'back');
  function goTo(id: CcStepId) {
    heading(id);
    setStep(id);
  }
  function advance(id: CcStepId) {
    const idx = NUMBERED_STEPS.findIndex((s) => s.id === id);
    if (idx >= 0) setFurthestIndex((prev) => Math.max(prev, idx));
    heading(id);
    setStep(id);
  }

  const numberedIndex = NUMBERED_STEPS.findIndex((s) => s.id === step);


  // A retry puts the run back in process and creates only what is missing: what was already created stays counted.
  // Retries are unlimited; each one queues the job again.
  function resumeRun(run: CreationRun, fix: RetrySubmit = {}) {
    setRetrying(null);
    setCampaignFixes((m) => { const next = { ...m }; delete next[run.id]; return next; });
    setRuns((prev) => prev.map((r) => (r.id === run.id ? {
      ...r,
      status: 'processing',
      pace: 380,
      steady: false,
      retries: (r.retries ?? 0) + 1,
      retryAfter: undefined,
      created: fix.dropped?.length ? withoutCampaigns(r.created, fix.dropped) : r.created,
    } : r)));
    toast.success('Retry started. This job has been queued again.', { id: `cc-retry-${run.id}` });
  }

  // Fixing happens in the flow itself: the run's saved settings load into the steps, the rejected one highlighted, and
  // saving goes back to Creation activity with the user's own plan restored.
  function startFix(run: CreationRun, campaign?: FailedCampaign) {
    const source = campaign ? campaign.draft() : run.draft?.();
    if (!source) return;
    setRetrying(null);
    setFixing({ run, campaign, keywords: campaign?.keywords, stash: { draft, furthestIndex, scopeId } });
    setDraft(source);
    setFurthestIndex(NUMBERED_STEPS.length - 1);
    setScopeId(DEFAULT_SCOPE_ID);
    goTo(campaign?.duplicate && !campaign.issue ? 'keywords' : 'objectives');
  }
  function endFix() {
    if (!fixing) return;
    setDraft(fixing.stash.draft);
    setFurthestIndex(fixing.stash.furthestIndex);
    setScopeId(fixing.stash.scopeId);
    setFixing(null);
    goTo('activity');
  }

  function retryRun(run: CreationRun) {
    // A marketplace hiccup goes straight back in the queue; access needs a reconnect first.
    if (run.category === 'api') { resumeRun(run); return; }
    if (run.category === 'access') { setRetrying(run); return; }
    if (run.category === 'config') { startFix(run); return; }
    if (run.category === 'campaign') {
      // One campaign to fix goes straight into the flow; two or more open the list to pick from.
      const st = fixStateOf(run.id);
      const remaining = (run.failedCampaigns ?? []).filter((c) => !st.removed.includes(c.id));
      const open = remaining.filter((c) => !st.fixed.includes(c.id));
      if (remaining.length === 1 && open.length === 1) startFix(run, open[0]);
      else setRetrying(run);
    }
  }

  // Whether the fix is done, and what the save button does.
  const dupStill = Boolean(fixing?.campaign?.duplicate && fixing.keywords?.includes(fixing.campaign.duplicate));
  const fixWhy = !fixing ? null
    : issueOpen ? 'Fix the highlighted setting on Objectives to save'
    : dupStill ? `Remove "${fixing.campaign?.duplicate}" to save`
    : gateScopes.some((g) => !objectivesValid({ ...draft, ...g.settings })) ? 'Fix the errors on Objectives to save' : null;
  const fixRest = (() => {
    if (!fixing?.campaign) return [] as FailedCampaign[];
    const st = fixStateOf(fixing.run.id);
    return (fixing.run.failedCampaigns ?? []).filter((c) => c.id !== fixing.campaign!.id && !st.removed.includes(c.id) && !st.fixed.includes(c.id));
  })();
  const fixPosition = fixing?.campaign && (fixing.run.failedCampaigns?.length ?? 0) > 1
    ? `${(fixing.run.failedCampaigns ?? []).findIndex((c) => c.id === fixing.campaign!.id) + 1} of ${fixing.run.failedCampaigns!.length}` : undefined;
  function saveFix() {
    if (!fixing) return;
    const { run, campaign } = fixing;
    const fixedDraft = draft;
    endFix();
    if (!campaign) { resumeRun(run, { draft: fixedDraft }); return; }
    const st = fixStateOf(run.id);
    if (fixRest.length === 0) {
      resumeRun(run, { dropped: (run.failedCampaigns ?? []).filter((c) => st.removed.includes(c.id)) });
      return;
    }
    // Others still need a fix: back on Creation activity, the list opens again on its own.
    setCampaignFixes((m) => ({ ...m, [run.id]: { ...st, fixed: [...st.fixed.filter((id) => id !== campaign.id), campaign.id] } }));
    toast.success(`${campaign.name} fixed`, { id: `cc-fix-${campaign.id}`, description: `${fixRest.length} more to fix before the retry.` });
    setRetrying(run);
  }



  const structureBlocked = gateScopes.some((g) => !g.settings.structureId || (g.settings.structureId === 'custom' && !g.settings.customCampaigns) || Boolean(splitProductsIssue({ ...g.settings, marketplace: draft.marketplace }, g.products.length))) || !limitCheck.ok;

  // Preview guards the Create button: nothing to create, or budgets that don't add up to the daily budget (spec §8.4).
  const previewCampaigns = draft.generatedCampaigns ?? [];
  const previewCount = previewCampaigns.length;
  const planBudget = gateScopes.reduce((sum, g) => sum + g.settings.dailyBudget, 0);
  const previewBudgetOk = allocationMatches(previewCampaigns, planBudget);

  // Creating with no campaign attached to a Rule asks first, as the Rules section is easy to miss on a long Review page.
  // "Attach a Rule" bumps rulesFocus, which opens the section and scrolls to it.
  const [noRulesOpen, setNoRulesOpen] = useState(false);
  const [rulesFocus, setRulesFocus] = useState(0);
  const anyRule = Object.values(draft.ruleAssignments ?? {}).some((ids) => ids.length > 0);
  function createCampaigns() {
    setNoRulesOpen(false);
    // A fixed run goes through this time, so it leaves the failed list.
    setDir('fwd'); setStep('creating');
  }

  // Every blocked Continue says what's missing, right beside it (§8).
  const comboIssue = walmartComboIssue(previewCampaigns, draft.marketplace);
  const objectivesWhy = issueOpen ? 'Fix the highlighted setting to continue' : 'Set a budget and bid for every group to continue';
  const structureWhy = !limitCheck.ok ? 'This plan is over your account\'s campaign limit — merge groups or pick a leaner structure' : 'Choose a campaign structure for every group to continue';
  const footers: Partial<Record<CcStepId, { back?: () => void; backLabel?: string; next?: () => void; nextLabel?: string; disabled?: boolean; why?: string }>> = {
    entry: { next: () => setModeOpen(true), nextLabel: 'Get started', disabled: !draft.adType, why: 'Pick an ad format to get started' },
    activity: { back: () => goTo('entry'), backLabel: 'Create campaign' },
    products: { back: () => goTo('entry'), next: () => advance('targeting'), nextLabel: 'Continue', disabled: draft.productIds.length === 0, why: 'Select at least one product to continue' },
    keywords: { back: () => goTo('objectives'), next: () => advance('preview'), nextLabel: 'Continue', disabled: Boolean(comboIssue), why: comboIssue ?? undefined },
    objectives: { back: () => goTo('structure'), next: () => advance('keywords'), nextLabel: 'Continue', disabled: issueOpen || gateScopes.some((g) => objectivesBlocked(g.settings, draft.marketplace)), why: objectivesWhy },
    targeting: { back: () => goTo('products'), next: () => advance('structure'), nextLabel: 'Continue', disabled: gateScopes.some((g) => targetingBlocked(g.settings, draft.marketplace)), why: 'Pick how every group targets shoppers to continue' },
    structure: { back: () => goTo('targeting'), next: () => advance('objectives'), nextLabel: 'Continue', disabled: structureBlocked, why: structureWhy },
    preview: {
      back: () => goTo('keywords'),
      next: () => (anyRule ? createCampaigns() : setNoRulesOpen(true)),
      nextLabel: previewCount > 0 ? `Create ${previewCount} campaign${previewCount === 1 ? '' : 's'}` : 'Create campaigns',
      disabled: previewCount === 0 || !previewBudgetOk,
      why: previewCount === 0 ? 'No campaigns in this plan yet — go back and add products' : 'Campaign budgets must add up to the plan budget',
    },
    result: {
      back: () => { setDraft(EMPTY_DRAFT); setFurthestIndex(0); setStep('entry'); }, backLabel: 'Create another',
      next: () => {}, nextLabel: 'Go to Campaign Manager',
    },
  };
  // While fixing, every step of the flow saves the fix (or cancels it) instead of moving on.
  const footer = fixing && NUMBERED_STEPS.some((s) => s.id === step)
    ? {
      back: endFix, backLabel: 'Cancel fix', next: saveFix,
      nextLabel: fixing.campaign && fixRest.length ? 'Save fix' : 'Save & retry',
      disabled: Boolean(fixWhy), why: fixWhy ?? undefined,
    }
    : footers[step];
  // A half-built plan isn't lost by a stray click on the nav (§12.3).
  const inProgress = Boolean(fixing) || (draft.productIds.length > 0 && step !== 'result' && step !== 'creating' && step !== 'activity' && step !== 'entry');
  useLeaveGuard(inProgress, fixing ? `Your fix for ${fixing.campaign?.name ?? fixing.run.entity} isn't saved yet and will be lost if you leave.` : `Your campaign plan (${draft.productIds.length} product${draft.productIds.length === 1 ? '' : 's'}) isn't created yet and will be lost if you leave.`);
  const framed = numberedIndex >= 0;
  const slide = dir === 'fwd' ? 28 : -28;
  const focusWidth = step === 'result' ? 880 : step === 'creating' ? 720 : 760;

  return (
    <MotionConfig reducedMotion="user">
    <CampaignSummaryProvider value={{ step, draft: step === 'products' ? draft : viewDraft, selectedProducts: step === 'products' ? selectedProducts : viewProducts, onJump: goTo, steps: NUMBERED_STEPS, furthestIndex, totalProducts: selectedProducts.length, groupCount: draft.productGroups.length, scopes: ['keywords', 'objectives', 'targeting', 'structure'].includes(step) ? scopes : undefined, activeScopeId: activeScopeId ?? undefined, pendingScopes: notDone, onScopeChange: setScopeId, onApplyToGroups: applyToGroups, onUndoApply: undoApply, appliedCount, issueStep: issueOpen ? 'objectives' : dupStill ? 'keywords' : undefined }}>
    <div ref={rootRef} className="ccd-root" style={{ height: rootHeight ?? '100%', display: 'flex', background: 'var(--ccd-page-bg)', fontFamily: 'Noto Sans, sans-serif' }}>
      <CcGlobalStyles />
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>

      {framed && (
      <header className="ccd-topbar"><JourneyBar /></header>
      )}

      <div style={{ flex: 1, minHeight: 0, display: 'flex' }}>
        <main ref={mainRef} className={`ccd-scroll${step === 'structure' ? ' is-fit' : ''}`} style={{ flex: 1, minWidth: 0, overflowY: 'auto', overflowX: 'hidden' }}>
          <div className={`${framed || step === 'entry' || step === 'activity' ? 'ccd-workspace' : 'ccd-focus'}${step === 'structure' ? ' ccd-workspace--fit' : ''}`} style={{ maxWidth: framed || step === 'entry' || step === 'activity' ? 1560 : focusWidth + 64 }}>
            {fixing && framed && (
              <FixBanner
                run={fixing.run} campaign={fixing.campaign} keywords={fixing.keywords} resolved={!fixWhy} position={fixPosition}
                onKeywords={(keywords) => setFixing((f) => (f ? { ...f, keywords } : f))}
              />
            )}
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={step}
                className="ccd-stage"
                initial={{ opacity: 0, x: slide }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -slide / 2 }}
                transition={{ duration: 0.3, ease: [0.22, 0.8, 0.3, 1] }}
                style={{ flex: 1, minWidth: 0 }}
              >
                {step === 'entry' && (
                  <StepEntry
                    key={resetNonce} draft={draft} onChange={update}
                    aside={(
                      <ActivityButton
                        processing={runs.filter((r) => r.status === 'processing').length} failed={runs.filter((r) => r.status === 'failed').length}
                        onClick={() => goTo('activity')}
                      />
                    )}
                  />
                )}
                {step === 'activity' && <CreationActivity runs={runs} onRetry={retryRun} />}
                <RetryDialog
                  run={retrying}
                  state={retrying ? fixStateOf(retrying.id) : { fixed: [], removed: [] }}
                  onState={(next) => retrying && setCampaignFixes((m) => ({ ...m, [retrying.id]: next }))}
                  onClose={() => setRetrying(null)}
                  onFix={(c) => retrying && startFix(retrying, c)}
                  onRetry={(dropped) => retrying && resumeRun(retrying, { dropped })}
                  onReconnect={() => { setRetrying(null); navigate('/settings/accounts'); }}
                />
                {step === 'products' && <StepProducts key={resetNonce} draft={draft} products={products} selectedProducts={selectedProducts} onChange={update} />}
                {step === 'keywords' && <StepKeywords key={activeScopeId} draft={draft} scopes={scopes} activeScope={activeScope ?? undefined} selectedProducts={selectedProducts} onChange={update} />}
                {step === 'objectives' && <StepObjectives key={`${activeScopeId}-${resetNonce}`} draft={viewDraft} selectedProducts={viewProducts} onChange={viewUpdate} issue={issueOpen ? issue : null} />}
                {step === 'targeting' && <StepTargeting key={`${activeScopeId}-${resetNonce}`} draft={viewDraft} selectedProducts={viewProducts} onChange={viewUpdate} />}
                {step === 'structure' && (
                  <StepStructure key={`${activeScopeId}-${resetNonce}`} draft={viewDraft} selectedProducts={viewProducts} campaignLimit={campaignLimit} onChange={viewUpdate} onAskAan={askAanForStructure} />
                )}
                {step === 'preview' && <StepPreview draft={draft} selectedProducts={selectedProducts} scopes={scopes} onChange={update} rulesFocus={rulesFocus} />}
                {step === 'creating' && <Panel pad={40} className="ccd-hero"><StepCreating draft={draft} selectedProducts={selectedProducts} onDone={() => { setDir('fwd'); setStep('result'); toast.success(`${previewCount} campaign${previewCount === 1 ? '' : 's'} created`, { description: 'They go live on the marketplace within a few minutes.', link: { label: 'Open Campaign Manager', to: '/advertising/campaigns' } }); }} /></Panel>}
                {step === 'result' && <Panel pad={40} className="ccd-hero"><StepResult draft={draft} selectedProducts={selectedProducts} /></Panel>}

              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>
      {footer && step !== 'creating' && (
        <footer className="ccd-footer">
          <div>
            {footer.back && <BackButton onClick={footer.back}>{footer.backLabel ?? 'Back'}</BackButton>}
          </div>
          <div>{numberedIndex >= 0 && <StepIndicator current={numberedIndex + 1} total={NUMBERED_STEPS.length} label={NUMBERED_STEPS[numberedIndex].label} />}</div>
          <div className="ccd-footer__end">
            {scopes.length > 0 && ['objectives', 'targeting', 'structure'].includes(step) && (
              <span className={`ccd-footer__groups${completedScopes === scopes.length ? ' is-done' : ''}`}><small>Groups completed</small><strong>{completedScopes} of {scopes.length}</strong></span>
            )}
            {footer.next && (
              <WithReason reason={footer.disabled ? footer.why : null}>
                <PrimaryButton onClick={footer.next} disabled={footer.disabled}><ReasonMark show={Boolean(footer.disabled && footer.why)} />{footer.nextLabel} {step !== 'result' && <ArrowRightIcon size={14} />}</PrimaryButton>
              </WithReason>
            )}
          </div>
        </footer>
      )}
      </div>
        <MarketplaceHeader
          value={draft.marketplace} disabled={!onEntry}
          onMarketplace={(marketplace) => guard(() => {
            setDraft((prev) => (prev.marketplace === marketplace ? prev : { ...EMPTY_DRAFT, ...objectiveDefaults(marketplace), adType: prev.adType, marketplace }));
            if (marketplace !== draft.marketplace) setFurthestIndex(0);
          }, { marketplace }, draft)}
        />
        <CampaignModeDialog
          open={modeOpen} value={draft.campaignMode} onClose={() => setModeOpen(false)}
          onConfirm={(mode) => guard(() => { setDraft((prev) => ({ ...prev, ...applyCampaignMode(prev, mode) })); setModeOpen(false); advance('products'); }, applyCampaignMode(draft, mode), draft)}
        />
        <NoRulesDialog
          open={noRulesOpen && step === 'preview'} campaignCount={previewCount}
          onAttach={() => { setNoRulesOpen(false); setRulesFocus((n) => n + 1); }} onCreate={createCampaigns} onClose={() => setNoRulesOpen(false)}
        />
        <ResetProgressDialog
          open={Boolean(pendingChange)} stepName={currentIdx < 0 ? 'Ad format' : NUMBERED_STEPS[currentIdx]?.label ?? ''} laterSteps={laterSteps}
          onKeep={keepProgress} onChange={redoLaterSteps}
        />
    </div>
    </CampaignSummaryProvider>
    </MotionConfig>
  );
}

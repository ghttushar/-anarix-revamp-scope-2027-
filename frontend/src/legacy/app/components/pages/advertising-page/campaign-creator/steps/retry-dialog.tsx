import { ArrowCounterClockwiseIcon, CaretRightIcon, CheckCircleIcon, LinkBreakIcon, LockSimpleIcon, WarningCircleIcon, XIcon } from '@phosphor-icons/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { createPortal } from '@legacy/shell/legacy-portal';
import useModalLock from '@legacy/app/components/notifications/use-modal-lock';
import { ReasonMark, WithReason } from '@/components/kit/DisabledHint';
import { MARKETPLACE_CAPABILITY, objectivesBlocked, todayIso, type CcDraft } from '../campaign-creator.types';
import { COUNT_ROWS, type CreatedCounts, type CreationRun, type FailedCampaign } from './creation-runs.mock';

// The popup behind Retry, for the two failures the creator flow can't fix on its own:
//   access   — the account could not be authorized: reconnect it.
//   campaign — two or more campaigns failed: pick one to fix in the flow, or take it out of the retry.
// Everything else is fixed in the creator flow itself, which returns to Creation activity on save.

export interface RetrySubmit {
  /** config: the corrected job settings. */
  draft?: CcDraft;
  /** campaign: failed campaigns taken out of the retry. */
  dropped?: FailedCampaign[];
}

/** Which failed campaigns of a job are fixed, and which were taken out of the retry. */
export interface CampaignFixState { fixed: string[]; removed: string[] }

const MARKETPLACE_NAME = { amazon: 'Amazon', walmart: 'Walmart' } as const;

/** The same checks the Objectives step runs before Continue. */
export function objectivesValid(d: CcDraft): boolean {
  if (objectivesBlocked(d, d.marketplace)) return false;
  if (d.startDate && d.startDate < todayIso()) return false;
  const max = MARKETPLACE_CAPABILITY[d.marketplace ?? 'amazon']?.maxTargetAcos ?? 90;
  if (d.targetAcos !== null && (d.targetAcos < 1 || d.targetAcos > max)) return false;
  if (d.dailyBudget < MARKETPLACE_CAPABILITY[d.marketplace ?? 'amazon'].minDailyBudget) return false;
  return !Object.values(d.placementAdjust ?? {}).some((v) => v !== null && (v < 0 || v > 900));
}

function Banner({ tone = 'danger', title, children }: { tone?: 'danger' | 'warning'; title?: string; children: React.ReactNode }) {
  const danger = tone === 'danger';
  return (
    <div
      role="alert"
      className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-[13.2px] leading-relaxed ${danger ? 'border-destructive/25 bg-destructive-tint' : 'border-warning/30 bg-warning-tint'}`}
    >
      <WarningCircleIcon size={18} weight="fill" className={`mt-px shrink-0 ${danger ? 'text-destructive' : 'text-warning'}`} />
      <div className="text-foreground">
        {title && <p className="m-0 font-semibold">{title}</p>}
        <div className={title ? 'mt-0.5 text-muted-foreground' : ''}>{children}</div>
      </div>
    </div>
  );
}

const createdLine = (c: CreatedCounts) =>
  COUNT_ROWS.filter((r) => r.key === 'campaigns' || r.key === 'targets').map((r) => `${c[r.key][0]}/${c[r.key][1]} ${r.label}`).join(' · ');

function AccessBody({ run }: { run: CreationRun }) {
  return (
    <>
      <Banner title="Account not authorized">
        We could not create these campaigns because your advertising account could not be authorized. Reconnect the account and run the job again.
      </Banner>
      <div className="mt-4 flex items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3.5">
        <span className="grid size-9 place-items-center rounded-lg bg-destructive-tint text-destructive"><LinkBreakIcon size={18} /></span>
        <div className="min-w-0 flex-1">
          <p className="m-0 text-[13.2px] font-semibold text-foreground">{MARKETPLACE_NAME[run.marketplace]} Advertising · Anarix Nutrition</p>
          <p className="m-0 text-[12.1px] text-muted-foreground">Connection expired. Your job settings are saved and run again once the account is back.</p>
        </div>
      </div>
    </>
  );
}

function FailedList({ run, state, onFix, onRemove, onUndo }: {
  run: CreationRun; state: CampaignFixState;
  onFix: (c: FailedCampaign) => void; onRemove: (id: string) => void; onUndo: (id: string) => void;
}) {
  const failed = run.failedCampaigns ?? [];
  const [made, planned] = run.created.campaigns;
  const left = failed.filter((f) => !state.fixed.includes(f.id) && !state.removed.includes(f.id)).length;
  return (
    <>
      <Banner tone="warning" title={left ? `${left} of ${failed.length} campaigns still need a fix` : 'Every failed campaign is handled'}>
        {made} of {planned} were created and are unaffected. Fix opens the campaign in the creator; you come back here once it's saved.
      </Banner>
      <ul className="m-0 mt-4 flex list-none flex-col gap-2 p-0">
        {failed.map((f) => {
          const isFixed = state.fixed.includes(f.id);
          if (state.removed.includes(f.id)) {
            return (
              <li key={f.id} className="flex items-center gap-3 rounded-xl border border-dashed border-border px-4 py-3 text-[13.2px] text-muted-foreground">
                <span className="min-w-0 flex-1 truncate"><s>{f.name}</s> won't be retried.</span>
                <button type="button" className="ccd-link font-semibold text-primary" onClick={() => onUndo(f.id)}>Undo</button>
              </li>
            );
          }
          return (
            <li key={f.id} className="group relative">
              <button
                type="button"
                onClick={() => onFix(f)}
                className="ccd-rd-row flex w-full items-center gap-3 rounded-xl border border-border bg-surface py-3 pl-4 pr-12 text-left"
              >
                <span className={`size-2 shrink-0 rounded-full ${isFixed ? 'bg-success' : 'bg-destructive'}`} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.2px] font-semibold text-foreground">{f.name}</span>
                  <span className="mt-0.5 block text-[12.1px] text-muted-foreground">
                    {isFixed ? <>Was: {f.error}</> : <span className="text-destructive-text">{f.error}</span>}
                    <span className="mx-1.5 text-faint">·</span>{createdLine(f.created)} created
                  </span>
                </span>
                {isFixed
                  ? <span className="inline-flex items-center gap-1 rounded-full bg-success-tint px-2 py-0.5 text-[11px] font-semibold text-success"><CheckCircleIcon size={12} weight="fill" />Fixed</span>
                  : <span className="text-[12.1px] font-semibold text-primary">Fix</span>}
                <CaretRightIcon size={14} className="text-muted-foreground" />
              </button>
              <button
                type="button"
                aria-label={`Remove ${f.name} from this retry`}
                title="Remove from this retry"
                onClick={() => onRemove(f.id)}
                className="absolute right-2.5 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground hover:bg-hover hover:text-foreground"
              >
                <XIcon size={14} />
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

interface DialogProps {
  run: CreationRun;
  state: CampaignFixState;
  onClose: () => void;
  onReconnect: () => void;
  /** Opens one failed campaign in the creator flow. */
  onFix: (c: FailedCampaign) => void;
  onState: (next: CampaignFixState) => void;
  /** Retries the job once every remaining campaign is fixed. */
  onRetry: (dropped: FailedCampaign[]) => void;
}

function Dialog({ run, state, onClose, onReconnect, onFix, onState, onRetry }: DialogProps) {
  const reduce = useReducedMotion();
  const panelRef = useRef<HTMLDivElement>(null);
  useModalLock(true);
  useEffect(() => { panelRef.current?.focus(); }, []);

  const access = run.category === 'access';
  const failed = run.failedCampaigns ?? [];
  const remaining = failed.filter((f) => !state.removed.includes(f.id));
  const unfixed = remaining.filter((f) => !state.fixed.includes(f.id));

  const primary = access
    ? { label: 'Reconnect account', onClick: onReconnect, why: null as string | null }
    : {
      label: remaining.length ? `Retry failed (${remaining.length})` : 'Retry failed',
      onClick: () => onRetry(failed.filter((f) => state.removed.includes(f.id))),
      why: remaining.length === 0 ? 'Every failed campaign was removed. Undo one to retry it.'
        : unfixed.length ? `Fix or remove ${unfixed.length === 1 ? '1 more campaign' : `${unfixed.length} more campaigns`} to retry.` : null,
    };

  return (
    <motion.div
      className="ccd-cm-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 0.16 }}
    >
      <motion.div
        ref={panelRef} tabIndex={-1}
        className={`ccd-cm ccd-rd${access ? ' ccd-rd--narrow' : ''}`} role="dialog" aria-modal="true" aria-labelledby="ccd-rd-title"
        onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}
        initial={reduce ? false : { opacity: 0, y: 14, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={reduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.99 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      >
        <header className="flex items-start gap-3 border-b border-border px-6 pb-4 pt-5">
          <div className="min-w-0 flex-1">
            <p className="m-0 text-[12.1px] text-muted-foreground">{run.entityType} · <span className="font-medium text-foreground">{run.entity}</span></p>
            <h2 id="ccd-rd-title" className="m-0 mt-0.5 truncate text-[17.6px] font-semibold tracking-tight text-foreground">
              {access ? 'Reconnect to retry' : 'Fix failed campaigns'}
            </h2>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 pt-0.5" aria-label="Fixed for this job">
            {[MARKETPLACE_NAME[run.marketplace], 'Sponsored Products'].map((t) => (
              <span key={t} title="Can't be changed on a retry" className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                <LockSimpleIcon size={11} />{t}
              </span>
            ))}
          </div>
          <button type="button" className="ccd-cm-x -mr-2 -mt-1" onClick={onClose} aria-label="Close"><XIcon size={16} /></button>
        </header>

        <div className="ccd-rd-body">
          {access
            ? <AccessBody run={run} />
            : (
              <FailedList
                run={run} state={state} onFix={onFix}
                onRemove={(id) => onState({ ...state, removed: [...state.removed, id] })}
                onUndo={(id) => onState({ ...state, removed: state.removed.filter((x) => x !== id) })}
              />
            )}
        </div>

        <footer className="flex items-center gap-3 border-t border-border px-6 py-4">
          <p className="m-0 flex min-w-0 flex-1 items-center gap-1.5 text-[12.1px] text-muted-foreground">
            {!access && <><ArrowCounterClockwiseIcon size={13} />Only what's missing is created.</>}
          </p>
          <button type="button" className="ccd-tm-btn" onClick={onClose}>Cancel</button>
          <WithReason reason={primary.why}>
            <button type="button" className="ccd-tm-btn ccd-tm-btn--primary" onClick={primary.onClick} disabled={Boolean(primary.why)}>
              <ReasonMark show={Boolean(primary.why)} />{primary.label}
            </button>
          </WithReason>
        </footer>
      </motion.div>
    </motion.div>
  );
}

export default function RetryDialog({ run, ...rest }: Omit<DialogProps, 'run'> & { run: CreationRun | null }) {
  return createPortal(
    <AnimatePresence>{run && <Dialog key={run.id} run={run} {...rest} />}</AnimatePresence>,
    document.body,
  );
}

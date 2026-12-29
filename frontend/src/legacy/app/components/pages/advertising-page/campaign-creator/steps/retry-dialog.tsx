import { LinkBreakIcon, LockSimpleIcon, WarningCircleIcon, XIcon } from '@phosphor-icons/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { createPortal } from '@legacy/shell/legacy-portal';
import useModalLock from '@legacy/app/components/notifications/use-modal-lock';
import { MARKETPLACE_CAPABILITY, objectivesBlocked, todayIso, type CcDraft } from '../campaign-creator.types';
import type { CreationRun } from './creation-runs.mock';
import { useSpecimen } from '@/components/design-system/specimen-context';

// The popup behind Reconnect: the account could not be authorized, so it has to be reconnected before the job runs
// again. Rejected settings and failed campaigns have no popup: Edit opens the job on the creator's Preview step.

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

function Banner({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-destructive/25 bg-destructive-tint px-3.5 py-3 text-[13.2px] leading-relaxed">
      <WarningCircleIcon size={18} weight="fill" className="mt-px shrink-0 text-destructive" />
      <div className="text-foreground">
        {title && <p className="m-0 font-semibold">{title}</p>}
        <div className={title ? 'mt-0.5 text-muted-foreground' : ''}>{children}</div>
      </div>
    </div>
  );
}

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

interface DialogProps {
  run: CreationRun;
  onClose: () => void;
  onReconnect: () => void;
}

function Dialog({ run, onClose, onReconnect }: DialogProps) {
  const reduce = useReducedMotion();
  const panelRef = useRef<HTMLDivElement>(null);
  useModalLock(!useSpecimen()); // the design system page shows it in place, so nothing behind it is frozen
  useEffect(() => { panelRef.current?.focus(); }, []);

  return (
    <motion.div
      className="ccd-cm-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 0.16 }}
    >
      <motion.div
        ref={panelRef} tabIndex={-1}
        className="ccd-cm ccd-rd ccd-rd--narrow" role="dialog" aria-modal="true" aria-labelledby="ccd-rd-title"
        onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}
        initial={reduce ? false : { opacity: 0, y: 14, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={reduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.99 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      >
        <header className="flex items-start gap-3 border-b border-border px-6 pb-4 pt-5">
          <div className="min-w-0 flex-1">
            <p className="m-0 text-[12.1px] text-muted-foreground">{run.entityType} · <span className="font-medium text-foreground">{run.entity}</span></p>
            <h2 id="ccd-rd-title" className="m-0 mt-0.5 truncate text-[17.6px] font-semibold tracking-tight text-foreground">
              Reconnect to retry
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

        <div className="ccd-rd-body"><AccessBody run={run} /></div>

        <footer className="flex items-center justify-end gap-3 border-t border-border px-6 py-4">
          <button type="button" className="ccd-tm-btn" onClick={onClose}>Cancel</button>
          <button type="button" className="ccd-tm-btn ccd-tm-btn--primary" onClick={onReconnect}>Reconnect account</button>
        </footer>
      </motion.div>
    </motion.div>
  );
}

export default function RetryDialog({ run, ...rest }: Omit<DialogProps, 'run'> & { run: CreationRun | null }) {
  const specimen = useSpecimen();
  return createPortal(
    <AnimatePresence>{run && <Dialog key={run.id} run={run} {...rest} />}</AnimatePresence>,
    specimen?.host ?? document.body,
  );
}

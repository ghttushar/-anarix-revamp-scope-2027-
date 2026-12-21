import { useEffect, useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { BackButton } from "./BackButton";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MorphButton } from "@/components/motion/MorphButton";
import { ReasonMark, WithReason } from "./DisabledHint";
import { StepIndicator } from "./StepIndicator";
import { HoldButton } from "@/components/motion/HoldButton";

interface StepFooterProps {
  /** Left: go back a step (or out of the flow). Omit to leave the left side empty. */
  onBack?: () => void;
  backLabel?: string;
  /** Right: the primary next step. */
  onNext?: () => void;
  nextLabel: ReactNode;
  nextDisabled?: boolean;
  /** Morph the next button through working → done before onNext runs (e.g. Activate → Activating → Activated ✓). */
  nextMorph?: { working: string; done: string };
  /** The real work behind the morph (save, activate). Its promise decides done ✓ vs "Try again"; onNext runs after done. */
  nextAction?: () => unknown | Promise<unknown>;
  /** Why Next is disabled, shown beside it ("Pick at least one campaign to continue"). */
  reason?: string | null;
  /** Click on the reason to point at the missing requirement. */
  onPointReason?: () => void;
  /** Extra status on the right, before the primary button (e.g. "2 of 4 done"). */
  status?: ReactNode;
  /** Where you are in the flow. Every flow shows it here, centred in the footer, so it never moves between steps. */
  step?: { current: number; total: number; label?: string };
  /** Save as draft: a quiet hold-to-save button before Next (a draft isn't a final action, so it's never primary). */
  draft?: { onSave: () => unknown; disabled?: boolean; reason?: string; /** false: a plain click saves (no hold). */ hold?: boolean };
  /** Hold to confirm the next step (e.g. Apply Rule): a primary hold button that runs nextAction, then onNext. */
  nextHold?: boolean;
  className?: string;
}

/**
 * The flow footer shared with the Campaign Creator: a full-width bar stuck to the bottom of the page, Back on the
 * left (ghost), the primary next step on the right. Translucent with a blur and a soft line on top.
 * Place it as the last child of a page inside AppLayout, in a `flex min-h-full flex-col` page (it takes `mt-auto`, so a short
 * page still has it at the bottom): it bleeds over the main area's side padding and its 64px bottom
 * padding (sticky offsets count from the scroll container's padding edge), so it sits flush at the bottom, 64px tall: its
 * top line meets the line above the profile in the left nav.
 * Middle: the step counter (`step`). Right: Save draft (`draft`, quiet), then Next.
 */
/** Save draft as a plain click: an outline button that reads "Saving…" while the save runs. */
function DraftButton({ onSave, disabled }: { onSave: () => unknown; disabled?: boolean }) {
  const [saving, setSaving] = useState(false);
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={disabled || saving}
      onClick={async () => {
        setSaving(true);
        try {
          await onSave();
        } finally {
          setSaving(false);
        }
      }}
    >
      {saving ? "Saving…" : "Save draft"}
    </Button>
  );
}

export function StepFooter({ onBack, backLabel = "Back", onNext, nextLabel, nextDisabled, nextMorph, nextAction, reason, onPointReason, status, step, draft, nextHold, className }: StepFooterProps) {
  const why = nextDisabled ? reason : null;
  // lift the floating action island above this footer while it's on screen
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--island-bottom", "80px");
    return () => {
      root.style.removeProperty("--island-bottom");
    };
  }, []);
  return (
    <footer
      data-step-footer
      className={cn(
        // The page bar's twin at the foot of the page: the same boxed card, edges and height. It rests 24px above the
        // page's end and, over a long page, stays pinned 8px off the bottom on a ring of page background (index.css
        // [data-step-footer]) so the content scrolling under it never shows around it.
        "sticky -bottom-[56px] z-20 -mb-[40px] mt-auto grid min-h-12 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center rounded-lg border border-border bg-card px-2 py-2",
        className,
      )}
    >
      <div>
        {onBack && (
          <BackButton onClick={onBack}>{backLabel}</BackButton>
        )}
      </div>
      <div className="flex justify-center">{step && <StepIndicator current={step.current} total={step.total} label={step.label} />}</div>
      <div className="flex items-center justify-end gap-3">
        {status}
        {draft && draft.hold === false && <DraftButton onSave={draft.onSave} disabled={draft.disabled} />}
        {draft && draft.hold !== false && (
          <HoldButton tone="quiet" size="sm" disabled={draft.disabled} doneLabel="Draft saved" onConfirm={draft.onSave}>
            Save draft
          </HoldButton>
        )}
        {onNext && (
          <WithReason reason={why} onPoint={onPointReason}>
        {nextHold && (
          <HoldButton
            tone="primary"
            size="sm"
            disabled={nextDisabled}
            workingLabel={nextMorph?.working}
            doneLabel={nextMorph?.done ?? "Done"}
            onConfirm={() => Promise.resolve(nextAction?.()).then(() => { window.setTimeout(onNext, 700); })}
          >
            <ReasonMark show={Boolean(why)} />{nextLabel}
          </HoldButton>
        )}
        {!nextHold && nextMorph && (
          <MorphButton size="sm" className="gap-1.5" label={<><ReasonMark show={Boolean(why)} />{nextLabel}<ArrowRight className="h-3.5 w-3.5" /></>} workingLabel={nextMorph.working} doneLabel={nextMorph.done} doneMs={900} disabled={nextDisabled} onAction={nextAction ?? (() => undefined)} onDone={onNext} />
        )}
        {!nextHold && !nextMorph && (
          <Button size="sm" onClick={onNext} disabled={nextDisabled} className="gap-1.5">
            <ReasonMark show={Boolean(why)} />{nextLabel}
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        )}
          </WithReason>
        )}
      </div>
    </footer>
  );
}

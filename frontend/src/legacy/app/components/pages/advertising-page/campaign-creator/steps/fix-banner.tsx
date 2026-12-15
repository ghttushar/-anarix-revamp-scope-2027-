import { ArrowCounterClockwiseIcon, CheckCircleIcon, WarningCircleIcon, XIcon } from '@phosphor-icons/react';
import type { CreationRun, FailedCampaign } from './creation-runs.mock';

/**
 * Sits above the creator steps while a failed job (or one of its campaigns) is being fixed: what is being fixed, what
 * the marketplace rejected, and — for a duplicate target — the campaign's keywords to take it out of.
 */
export default function FixBanner({ run, campaign, keywords, resolved, position, onKeywords }: {
  run: CreationRun;
  campaign?: FailedCampaign;
  keywords?: string[];
  resolved: boolean;
  /** "1 of 2" when the job has more than one failed campaign. */
  position?: string;
  onKeywords: (next: string[]) => void;
}) {
  const message = campaign ? (campaign.issue?.message ?? campaign.reason) : (run.issue?.message ?? run.reason);
  const dup = campaign?.duplicate;
  const dupStill = Boolean(dup && keywords?.includes(dup));

  return (
    <section
      className={`ccd-fix mb-5 rounded-2xl border px-5 py-4 ${resolved ? 'border-success/35 bg-success-tint' : 'border-destructive/25 bg-destructive-tint'}`}
      aria-label="Fixing a failed job"
    >
      <div className="flex items-start gap-3">
        {resolved
          ? <CheckCircleIcon size={20} weight="fill" className="mt-px shrink-0 text-success" />
          : <WarningCircleIcon size={20} weight="fill" className="mt-px shrink-0 text-destructive" />}
        <div className="min-w-0 flex-1">
          <p className="m-0 text-[12.1px] text-muted-foreground">
            <ArrowCounterClockwiseIcon size={12} className="mr-1 inline align-[-1px]" />
            Fixing for retry · {campaign ? <>Campaign{position ? ` ${position}` : ''} · <span className="font-medium text-foreground">{run.entity}</span></> : <span className="font-medium text-foreground">{run.entity}</span>}
          </p>
          <p className="m-0 mt-0.5 text-[15.4px] font-semibold text-foreground">{campaign ? campaign.name : 'Job settings'}</p>
          <p role="status" className={`m-0 mt-1 text-[13.2px] ${resolved ? 'text-foreground' : 'text-destructive-text'}`}>
            {resolved ? 'Fixed. Save to send it back to the retry.' : message}
          </p>
        </div>
      </div>

      {dup && keywords && (
        <div className="mt-3 pl-8">
          <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0" aria-label="Keyword targets">
            {keywords.map((k) => {
              const isDup = k === dup;
              return (
                <li
                  key={k}
                  className={`inline-flex items-center gap-1.5 rounded-full border py-1 pl-3 pr-1.5 text-[12.1px] ${isDup ? 'border-destructive/50 bg-surface text-destructive-text' : 'border-border bg-surface text-foreground'}`}
                >
                  {k}
                  <button
                    type="button" aria-label={`Remove ${k}`}
                    onClick={() => onKeywords(keywords.filter((x) => x !== k))}
                    className="grid size-5 place-items-center rounded-full text-muted-foreground hover:bg-hover hover:text-foreground"
                  >
                    <XIcon size={11} />
                  </button>
                </li>
              );
            })}
          </ul>
          {!dupStill && (
            <p className="m-0 mt-2 text-[12.1px] text-muted-foreground">
              Removed "{dup}".{' '}
              <button type="button" className="ccd-link font-semibold text-primary" onClick={() => onKeywords([dup, ...keywords])}>Undo</button>
            </p>
          )}
        </div>
      )}
    </section>
  );
}

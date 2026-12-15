import { ClockCounterClockwiseIcon, LinkBreakIcon, ArrowClockwiseIcon, HourglassMediumIcon, PencilSimpleIcon } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import { CATEGORY_LABEL, COUNT_ROWS, mmss, stageOf, type CreationRun } from './creation-runs.mock';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { TableEmpty } from '@/components/kit/EmptyState';
import { UnderlineTabs } from '@/components/advertising/UnderlineTabs';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

/** Opens Creation activity. A purple dot on the corner says something is running or needs a look. */
export function ActivityButton({ processing, failed, onClick }: { processing: number; failed: number; onClick: () => void }) {
  const pending = processing + failed;
  const label = pending > 0 ? `Creation activity: ${processing} in process, ${failed} failed` : 'Creation activity';
  return (
    <button type="button" className="ccd-act-btn" onClick={onClick} aria-label={label}>
      <ClockCounterClockwiseIcon size={17} />
      <span>Creation activity</span>
    </button>
  );
}

const MARKETPLACE_NAME = { amazon: 'Amazon', walmart: 'Walmart' } as const;

/** "1/2 campaigns" per entity type, each with a thin bar. Short counts are red on a failed run and purple while running. */
function Created({ run }: { run: CreationRun }) {
  const running = run.status === 'processing';
  return (
    <ul className="m-0 flex w-[170px] list-none flex-col gap-1.5 p-0">
      {COUNT_ROWS.map(({ key, label }) => {
        const [done, of] = run.created[key];
        const short = done < of;
        const tone = !short ? 'text-muted-foreground' : running ? 'text-primary' : 'text-destructive-text';
        const bar = !short ? 'bg-muted-foreground/35' : running ? 'bg-primary' : 'bg-destructive';
        return (
          <li key={key} className="grid grid-cols-[1fr_44px] items-center gap-2.5 text-[12.1px] leading-none">
            <span className="truncate text-muted-foreground">
              <b className={`font-semibold tabular-nums ${tone}`}>{done}/{of}</b> {label}
            </span>
            <span className="h-1 overflow-hidden rounded-full bg-muted" aria-hidden>
              <span className={`block h-full rounded-full transition-[width] duration-300 ${bar}`} style={{ width: `${of ? (done / of) * 100 : 100}%` }} />
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function Status({ run }: { run: CreationRun }) {
  if (run.status === 'processing') {
    return (
      <span className="inline-flex flex-col gap-1">
        <span className="ccd-act-live text-[13.2px] font-semibold text-primary">In process</span>
        {Boolean(run.retries) && <span className="text-[12.1px] text-muted-foreground">Retry {run.retries}</span>}
      </span>
    );
  }
  const skip = run.category === 'skip';
  return (
    <span className="inline-flex flex-col gap-1">
      <span className={`inline-flex items-center gap-2 text-[13.2px] font-semibold ${skip ? 'text-foreground' : 'text-destructive-text'}`}>
        <span className={`size-1.5 shrink-0 rounded-full ${skip ? 'bg-muted-foreground/60' : 'bg-destructive'}`} aria-hidden />
        {run.error}
      </span>
      <span className="pl-3.5 text-[12.1px] text-muted-foreground">{CATEGORY_LABEL[run.category]}</span>
    </span>
  );
}

const actionBtn = 'inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-surface px-2.5 text-[12.1px] font-semibold text-foreground transition-colors hover:bg-hover active:scale-[0.97] disabled:cursor-not-allowed disabled:text-muted-foreground disabled:hover:bg-surface';

function Action({ run, now, onRetry }: { run: CreationRun; now: number; onRetry: (run: CreationRun) => void }) {
  if (run.status === 'processing' || run.category === 'skip') return <span className="text-faint">—</span>;
  if (run.category === 'access') {
    return (
      <button type="button" className={actionBtn} onClick={() => onRetry(run)}>
        <LinkBreakIcon size={13} />Reconnect
      </button>
    );
  }
  // Settings or campaigns the marketplace rejected are fixed in the creator: Edit opens the job on its Preview step.
  if (run.category === 'config' || run.category === 'campaign') {
    return (
      <button type="button" className={actionBtn} onClick={() => onRetry(run)}>
        <PencilSimpleIcon size={13} />Edit
      </button>
    );
  }
  // Retry is for quick actions only: a marketplace hiccup goes straight back in the queue.
  const wait = run.retryAfter ? run.retryAfter - now : 0;
  if (wait > 0) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          {/* A disabled button gets no hover, so the wrapper carries the tooltip. */}
          <span tabIndex={0} className="inline-flex rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
            <button type="button" className={actionBtn} disabled aria-label={`Retry available in ${mmss(wait)}`}>
              <HourglassMediumIcon size={13} /><span className="tabular-nums">{mmss(wait)}</span>
            </button>
          </span>
        </TooltipTrigger>
        <TooltipContent side="left" className="max-w-[240px]">
          The marketplace has asked us to wait. Retry will be available in {mmss(wait)}.
        </TooltipContent>
      </Tooltip>
    );
  }
  return (
    <button type="button" className={actionBtn} onClick={() => onRetry(run)}>
      <ArrowClockwiseIcon size={13} />Retry
    </button>
  );
}

type Filter = 'all' | 'processing' | 'failed';

/**
 * Campaign creation jobs still running or that did not finish, in one table: what each one is, what went wrong and why,
 * what to do next, and what it created so far. Status shows here only; there is no email.
 */
export default function CreationActivity({ runs, onRetry }: {
  runs: CreationRun[];
  onRetry: (run: CreationRun) => void;
}) {
  const [filter, setFilter] = useState<Filter>('all');
  // A clock for the rate-limit countdowns; it only ticks while one is counting down.
  const [now, setNow] = useState(() => Date.now());
  const counting = runs.some((r) => r.status === 'failed' && r.retryAfter && r.retryAfter > now);
  useEffect(() => {
    if (!counting) return undefined;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [counting]);

  const processing = runs.filter((r) => r.status === 'processing');
  const failed = runs.filter((r) => r.status === 'failed');
  // What is still running first, then what failed.
  const rows = filter === 'processing' ? processing : filter === 'failed' ? failed : [...processing, ...failed];

  return (
    <div>
      <header className="mb-3">
        <h1 className="m-0 text-[22px] font-semibold tracking-tight text-foreground">Creation activity</h1>
        <p className="m-0 mt-1 text-[13.2px] text-muted-foreground">
          Jobs still being created and the ones that did not finish. Each retry creates only what is missing.
        </p>
      </header>
      <div className="mb-4">
        <UnderlineTabs
          value={filter}
          onChange={(v) => setFilter(v as Filter)}
          tabs={[
            { value: 'all', label: 'All', count: processing.length + failed.length },
            { value: 'processing', label: 'In process', count: processing.length },
            { value: 'failed', label: 'Failed', count: failed.length },
          ]}
        />
      </div>

      <div className="ccd-act-panel overflow-hidden rounded-2xl border border-border bg-surface">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-[25%]">Entity</TableHead>
              <TableHead className="w-[15%]">Error</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead className="w-[18%]">Next step</TableHead>
              <TableHead className="w-[200px]">What was created</TableHead>
              <TableHead className="w-[120px] text-right"><span className="sr-only">Action</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody empty={<TableEmpty colSpan={6} title={filter === 'all' ? 'Nothing is being created and nothing has failed.' : filter === 'processing' ? 'Nothing is being created right now.' : 'Nothing has failed.'} />}>
            {rows.map((run) => {
              const running = run.status === 'processing';
              return (
                <TableRow key={run.id} className="ccd-act-row align-top">
                  <TableCell className="py-3.5 align-top">
                    <span className="block text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                      {run.entityType} · {MARKETPLACE_NAME[run.marketplace]}
                    </span>
                    <span className="mt-1 block break-words text-[13.2px] font-semibold text-foreground">{run.entity}</span>
                  </TableCell>
                  <TableCell className="py-3.5 align-top"><Status run={run} /></TableCell>
                  <TableCell className="whitespace-normal py-3.5 align-top text-[13.2px] text-muted-foreground">{running ? stageOf(run.created) : run.reason}</TableCell>
                  <TableCell className="whitespace-normal py-3.5 align-top text-[13.2px] text-muted-foreground">{running ? "Nothing to do. We'll let you know when it finishes." : run.nextStep}</TableCell>
                  <TableCell className="py-3.5 align-top"><Created run={run} /></TableCell>
                  <TableCell className="py-3.5 text-right align-top"><Action run={run} now={now} onRetry={onRetry} /></TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

import { CheckCircleIcon, ClockCounterClockwiseIcon } from '@phosphor-icons/react';
import { BAD, BRAND, GOOD, StepHeading, TEXT_FAINT, TEXT_MUTED, TextButton } from '../campaign-creator-ui';
import { COUNT_ROWS, stageOf, type CreationRun } from './creation-runs.mock';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { TableEmpty } from '@/components/kit/EmptyState';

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

/** "1/2 campaigns" per entity type. Short counts are red on a failed run and purple while it is still running. */
function Created({ run }: { run: CreationRun }) {
  return (
    <ul className="ccd-act-made">
      {COUNT_ROWS.map(({ key, label }) => {
        const [done, of] = run.created[key];
        const short = done < of;
        const tone = !short ? TEXT_MUTED : run.status === 'processing' ? BRAND : BAD;
        return (
          <li key={key}>
            <b className="ccd-num" style={{ color: tone }}>{done}/{of}</b> {label}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Campaign creations still running or that did not finish, in one table with the same columns as the result's
 * "What needs attention", plus what each one created so far.
 */
export default function CreationActivity({ runs, finished, onRetry }: {
  runs: CreationRun[];
  /** The run that just finished after a retry, for a short confirmation. */
  finished: CreationRun | null;
  onRetry: (run: CreationRun) => void;
}) {
  // One table: what is still running first, then what failed.
  const rows = [...runs.filter((r) => r.status === 'processing'), ...runs.filter((r) => r.status === 'failed')];

  return (
    <div>
      <StepHeading title="Creation activity" />

      {finished && (
        <p role="status" className="ccd-act-done">
          <CheckCircleIcon size={16} weight="fill" color={GOOD} />
          <span><strong>{finished.entity.replace(/^Campaign — /, '')}</strong> finished. {COUNT_ROWS.map(({ key, label }) => `${finished.created[key][1]} ${label}`).join(', ')} created.</span>
        </p>
      )}

      <div className="ccd-act-panel" data-table-frame>
        <Table variant="primary">
          <TableHeader>
            <TableRow className="bg-card hover:bg-card">
              <TableHead>Entity</TableHead>
              <TableHead>Error</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead>Next step</TableHead>
              <TableHead>What was created</TableHead>
              <TableHead style={{ width: 70 }} aria-label="Action" />
            </TableRow>
          </TableHeader>
          <TableBody empty={<TableEmpty colSpan={6} title="Nothing is being created and nothing has failed." />}>
            {rows.map((run) => {
              const running = run.status === 'processing';
              return (
                <TableRow key={run.id}>
                  <TableCell className="whitespace-normal align-top font-medium text-foreground">{run.entity}</TableCell>
                  <TableCell className="align-top" style={{ color: running ? BRAND : BAD, fontWeight: running ? 600 : 400 }}>
                    {running ? <span className="ccd-act-live">In process</span> : run.error}
                  </TableCell>
                  <TableCell className="whitespace-normal align-top text-muted-foreground">{running ? stageOf(run.created) : run.reason}</TableCell>
                  <TableCell className="whitespace-normal align-top text-muted-foreground">{running ? "Nothing to do. We'll let you know when it finishes." : run.nextStep}</TableCell>
                  <TableCell className="align-top"><Created run={run} /></TableCell>
                  <TableCell className="text-right align-top">
                    {!running && run.kind !== 'info'
                      ? <TextButton onClick={() => onRetry(run)}>Retry</TextButton>
                      : <span style={{ color: TEXT_FAINT }}>—</span>}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

    </div>
  );
}

import { withAlpha } from '@legacy/lib/with-alpha';
import { useEffect, useState } from 'react';
import { MOM_RECORDS, type MomTaskItem } from '@legacy/constants/signals/prototype-data';
import { AssignDropdownList, DEFAULT_ASSIGNEES } from '../alerts/assign-menu';
import { AssignIcon, ShareIcon, EnvelopeSmallIcon, WorkspaceSmallIcon, ChevronDownIcon, CheckIcon, CloseIcon, ThumbUpIcon, ThumbDownIcon } from '../alerts/icons';
import { STATUS_COLOR, STATUS_LABEL, StatusCircleIcon } from '../work-station/work-station-icons';
import { EmptyAlertGraphic } from '../alerts/empty-alert-graphic';
import { DetailFooterBar } from '../alerts/detail-footer-bar';
import scrollStyles from '../alerts/alerts-scroll.module.scss';
import motion from '../alerts/motion.module.scss';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

interface Props {
  meetingId: string | null;
  onGoWorkstation: () => void;
  /** Deselects the current meeting, returning to the empty state — the panel's "Back" button. */
  onBack?: () => void;
  /** Forces the footer's Share popover open on mount — for the design-handoff preview, not used by the real app. */
  initialShareOpen?: boolean;
  /** Forces the thumbs-down feedback popover open on mount — for the design-handoff preview, not used by the real app. */
  initialFeedbackOpen?: boolean;
  /** Forces a task row's Status dropdown open on mount (by row index) — for the design-handoff preview, not used by the real app. */
  initialStatusOpenIdx?: number | null;
  /** Forces the "Sent to client" footer state on mount — for the design-handoff preview, not used by the real app. */
  initialSent?: boolean;
}

export function MeetingMOM({ meetingId, onGoWorkstation, onBack, initialShareOpen = false, initialFeedbackOpen = false, initialStatusOpenIdx = null, initialSent = false }: Props) {
  const record = meetingId ? MOM_RECORDS[meetingId] : undefined;
  const [sent, setSent] = useState(initialSent);
  const [editMode, setEditMode] = useState(false);
  const [summaryText, setSummaryText] = useState(record?.summary ?? '');
  const [decisions, setDecisions] = useState<string[]>(record?.decisions ?? []);
  const [decisionEditIdx, setDecisionEditIdx] = useState<number | null>(null);
  const [tasks, setTasks] = useState<MomTaskItem[]>(record?.tasks ?? []);
  const [taskEditCell, setTaskEditCell] = useState<{ idx: number; field: 'task' | 'due' } | null>(null);
  const [assignOpenIdx, setAssignOpenIdx] = useState<number | null>(null);
  const [statusOpenIdx, setStatusOpenIdx] = useState<number | null>(initialStatusOpenIdx);
  const [shareOpen, setShareOpen] = useState(initialShareOpen);
  const [thumb, setThumb] = useState<'up' | 'down' | null>(null);
  const [feedbackOpen, setFeedbackOpen] = useState(initialFeedbackOpen);

  useEffect(() => {
    setSent(initialSent);
    setEditMode(false);
    setSummaryText(record?.summary ?? '');
    setDecisions(record?.decisions ?? []);
    setDecisionEditIdx(null);
    setTasks(record?.tasks ?? []);
    setTaskEditCell(null);
    setAssignOpenIdx(null);
    setStatusOpenIdx(initialStatusOpenIdx);
    setShareOpen(initialShareOpen);
    setThumb(null);
    setFeedbackOpen(initialFeedbackOpen);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meetingId, record]);

  if (!record) {
    return (
      <div style={{ flex: 1, minWidth: 0, minHeight: 0, height: '100%', background: 'radial-gradient(circle at 18% 8%, hsl(var(--primary) / .06), transparent 45%), hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 18, overflow: 'hidden' }}>
        <div style={{ height: '100%', overflowY: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '32px 24px' }}>
          <EmptyAlertGraphic />
          <div style={{ font: '700 19px/1.4 Noto Sans,sans-serif', color: 'hsl(var(--foreground))', marginTop: 22 }}>No minutes to show</div>
          <div style={{ font: '400 13px/1.6 Noto Sans,sans-serif', color: 'hsl(var(--muted-foreground))', marginTop: 7, maxWidth: 320, textAlign: 'center' }}>Select a completed meeting from the list.</div>
        </div>
      </div>
    );
  }

  const isSent = record.sent || sent;
  const doneCount = tasks.filter((t) => t.status === 'done').length;

  const updateDecision = (i: number, text: string) => setDecisions((prev) => prev.map((d, idx) => (idx === i ? text : d)));
  const addDecision = () => { setDecisions((prev) => [...prev, '']); setDecisionEditIdx(decisions.length); };

  const updateTask = (i: number, patch: Partial<MomTaskItem>) => setTasks((prev) => prev.map((t, idx) => (idx === i ? { ...t, ...patch } : t)));
  const addTask = () => {
    setTasks((prev) => [...prev, { task: '', assignee: 'Unassigned', due: 'Set date', channel: 'Work-station', status: 'open' }]);
    setTaskEditCell({ idx: tasks.length, field: 'task' });
  };

  return (
    <div style={{ flex: 1, minWidth: 0, minHeight: 0, height: '100%', background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 18, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
    <div key={meetingId} className={`${scrollStyles.sleekScroll} ${motion.contentFadeIn}`} style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
      <div style={{ padding: '20px 24px', borderBottom: '1px solid hsl(var(--muted))' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 24 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <span style={{ padding: '2px 7px', borderRadius: 4, background: 'hsl(var(--success) / 0.12)', font: '600 10px/1.5 Noto Sans,sans-serif', color: 'hsl(var(--success))' }}>{record.completedLabel}</span>
            </div>
            <div style={{ font: '600 18px/1.4 Noto Sans,sans-serif', color: 'hsl(var(--foreground))', marginTop: 11 }}>{record.title}</div>
            <div style={{ font: '400 12px/1.6 Noto Sans,sans-serif', color: 'hsl(var(--muted-foreground))', marginTop: 5 }}>{record.dateLabel}</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, flex: 'none' }}>
            <div style={{ textAlign: 'right' as const }}>
              <div style={{ font: '600 13px/1 Noto Sans,sans-serif', color: tasks.length > 0 && doneCount === tasks.length ? 'hsl(var(--success))' : 'hsl(var(--warning))' }}>
                {doneCount}/{tasks.length} task{tasks.length === 1 ? '' : 's'} completed
              </div>
            </div>
            <span onClick={onBack} className={motion.pressable} style={{ display: 'flex', cursor: 'pointer', padding: 3, borderRadius: 6 }}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'hsl(var(--tint))')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
            >
              <CloseIcon size={15} color="hsl(var(--muted-foreground))" />
            </span>
          </div>
        </div>
      </div>

      <div style={{ padding: '18px 24px', display: 'flex', flexDirection: 'column', gap: 18 }}>
        {/* Discussion summary */}
        <div>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <span style={{ font: '600 10px/1 Noto Sans,sans-serif', letterSpacing: '0.09em', textTransform: 'uppercase' as const, color: 'hsl(var(--muted-foreground))' }}>Discussion summary</span>
            {!isSent && (
              <span onClick={() => setEditMode((v) => !v)} className={motion.pressable} style={{ font: '600 11px/1 Noto Sans,sans-serif', color: 'hsl(var(--primary-ink, var(--primary)))', cursor: 'pointer' }}>{editMode ? 'Done editing' : 'Edit'}</span>
            )}
          </div>
          {editMode ? (
            <textarea
              autoFocus
              value={summaryText}
              onChange={(e) => setSummaryText(e.target.value)}
              className={motion.focusRing}
              style={{ width: '100%', minHeight: 110, marginTop: 9, padding: 12, border: '1px solid hsl(var(--primary))', borderRadius: 7, font: '400 12px/1.6 Noto Sans,sans-serif', color: 'hsl(var(--text-body))', outline: 'none', resize: 'vertical' as const }}
            />
          ) : (
            <div style={{ font: '400 12px/1.6 Noto Sans,sans-serif', color: 'hsl(var(--text-body))', marginTop: 9 }}>{summaryText}</div>
          )}
        </div>

        {/* Decisions */}
        <div>
          <div style={{ font: '600 10px/1 Noto Sans,sans-serif', letterSpacing: '0.09em', textTransform: 'uppercase' as const, color: 'hsl(var(--muted-foreground))' }}>Decisions</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9, marginTop: 11 }}>
            {decisions.map((d, i) => (
              <div key={i} style={{ display: 'flex', gap: 11, padding: '12px 14px', border: '1px solid hsl(var(--border))', borderRadius: 8 }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'hsl(var(--success))', marginTop: 6, flex: 'none' }} />
                {decisionEditIdx === i ? (
                  <input
                    autoFocus
                    value={d}
                    onChange={(e) => updateDecision(i, e.target.value)}
                    onBlur={() => setDecisionEditIdx(null)}
                    onKeyDown={(e) => { if (e.key === 'Enter') setDecisionEditIdx(null); }}
                    className={motion.focusRing}
                    style={{ flex: 1, minWidth: 0, font: '400 12px/1.6 Noto Sans,sans-serif', color: 'hsl(var(--text-body))', border: '1px solid hsl(var(--primary))', borderRadius: 6, padding: '4px 8px', outline: 'none' }}
                  />
                ) : (
                  <span onClick={() => setDecisionEditIdx(i)} className={motion.rowHover} style={{ flex: 1, font: '400 12px/1.6 Noto Sans,sans-serif', color: 'hsl(var(--text-body))', cursor: 'text', padding: '3px 6px', margin: '-3px -6px', borderRadius: 5 }}>{d}</span>
                )}
              </div>
            ))}
            <div onClick={addDecision} className={`${motion.pressable} ${motion.btnSecondary}`} style={{ padding: '11px 14px', border: '1px dashed hsl(var(--input))', borderRadius: 8, font: '400 12px/1 Noto Sans,sans-serif', color: 'hsl(var(--muted-foreground))', cursor: 'pointer' }}>+ Add a decision</div>
          </div>
        </div>

        {/* Task items */}
        <div>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <span style={{ font: '600 10px/1 Noto Sans,sans-serif', letterSpacing: '0.09em', textTransform: 'uppercase' as const, color: 'hsl(var(--muted-foreground))' }}>Task items</span>
          </div>
          <div style={{ border: '1px solid hsl(var(--border))', borderRadius: 8, overflow: 'hidden', marginTop: 11 }}>
            <Table variant="secondary">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="first:pl-[15px]">Task</TableHead>
                  <TableHead className="w-[170px]">Assign</TableHead>
                  <TableHead className="w-[100px]">Due</TableHead>
                  <TableHead className="w-[110px] text-right last:pr-[15px]">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody empty={null}>
            {tasks.map((t, i) => (
              <TableRow key={i}>
                <TableCell className="whitespace-normal first:pl-[15px]">
                {taskEditCell?.idx === i && taskEditCell.field === 'task' ? (
                  <input
                    autoFocus
                    value={t.task}
                    onChange={(e) => updateTask(i, { task: e.target.value })}
                    onBlur={() => setTaskEditCell(null)}
                    onKeyDown={(e) => { if (e.key === 'Enter') setTaskEditCell(null); }}
                    className={motion.focusRing}
                    style={{ width: '100%', minWidth: 0, font: '400 calc(12px + var(--table-bump, 0px))/1.4 Noto Sans,sans-serif', color: 'hsl(var(--text-body))', border: '1px solid hsl(var(--primary))', borderRadius: 6, padding: '4px 7px', outline: 'none' }}
                  />
                ) : (
                  <span onClick={() => setTaskEditCell({ idx: i, field: 'task' })} className={motion.rowHover} style={{ color: t.task ? 'hsl(var(--text-body))' : 'hsl(var(--text-faint))', cursor: 'text', padding: '3px 6px', margin: '-3px -6px', borderRadius: 5 }}>{t.task || 'Untitled task'}</span>
                )}
                </TableCell>
                <TableCell className="max-w-[170px]">
                <span style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span
                    onClick={() => setAssignOpenIdx(assignOpenIdx === i ? null : i)}
                    className={motion.pressable}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 22, height: 22, borderRadius: 6, color: 'hsl(var(--muted-foreground))', cursor: 'pointer', flex: 'none' }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'hsl(var(--tint))')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    <AssignIcon size={12} />
                  </span>
                  <span style={{ color: 'hsl(var(--muted-foreground))', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' as const }}>{t.assignee}</span>
                  {assignOpenIdx === i && (
                    <div className={motion.popIn} style={{ position: 'absolute', left: 0, top: 26, width: 200, background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 9, boxShadow: '0 12px 28px rgba(20, 22, 33, .18)', padding: 6, zIndex: 50 }}>
                      <AssignDropdownList assignees={DEFAULT_ASSIGNEES} onSelect={(a) => { updateTask(i, { assignee: a.name }); setAssignOpenIdx(null); }} />
                    </div>
                  )}
                </span>
                </TableCell>
                <TableCell>
                {taskEditCell?.idx === i && taskEditCell.field === 'due' ? (
                  <input
                    autoFocus
                    value={t.due}
                    onChange={(e) => updateTask(i, { due: e.target.value })}
                    onBlur={() => setTaskEditCell(null)}
                    onKeyDown={(e) => { if (e.key === 'Enter') setTaskEditCell(null); }}
                    className={motion.focusRing}
                    style={{ width: '100%', minWidth: 0, font: '400 calc(12px + var(--table-bump, 0px))/1.4 Noto Sans,sans-serif', color: 'hsl(var(--text-body))', border: '1px solid hsl(var(--primary))', borderRadius: 6, padding: '4px 7px', outline: 'none' }}
                  />
                ) : (
                  <span onClick={() => setTaskEditCell({ idx: i, field: 'due' })} className={motion.rowHover} style={{ color: 'hsl(var(--muted-foreground))', cursor: 'pointer', textDecoration: 'underline', textDecorationStyle: 'dotted' as const, textUnderlineOffset: 2, padding: '3px 6px', margin: '-3px -6px', borderRadius: 5 }}>{t.due}</span>
                )}
                </TableCell>
                <TableCell className="last:pr-[15px]">
                <div style={{ position: 'relative', textAlign: 'right' }}>
                  <span
                    onClick={(e) => { e.stopPropagation(); setStatusOpenIdx(statusOpenIdx === i ? null : i); }}
                    className={motion.pressable}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '4px 7px 4px 8px', borderRadius: 999, background: withAlpha(STATUS_COLOR[t.status], '14'), cursor: 'pointer' }}
                  >
                    <StatusCircleIcon status={t.status} size={12} />
                    <span style={{ font: '600 calc(11px + var(--table-bump, 0px))/1 Noto Sans,sans-serif', color: STATUS_COLOR[t.status], whiteSpace: 'nowrap' as const }}>{STATUS_LABEL[t.status]}</span>
                    <ChevronDownIcon size={8} color={STATUS_COLOR[t.status]} />
                  </span>
                  {statusOpenIdx === i && (
                    <div className={motion.popIn} style={{ position: 'absolute', right: 0, top: 26, width: 148, background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 9, boxShadow: '0 12px 28px rgba(20, 22, 33, .18)', padding: 6, zIndex: 60, textAlign: 'left' as const }} onClick={(e) => e.stopPropagation()}>
                      {(['open', 'in_progress', 'done'] as const).map((s) => (
                        <div
                          key={s}
                          onClick={() => { updateTask(i, { status: s }); setStatusOpenIdx(null); }}
                          className={motion.rowHover}
                          style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 8px', borderRadius: 6, cursor: 'pointer' }}
                        >
                          <StatusCircleIcon status={s} size={12} />
                          <span style={{ font: '500 calc(12px + var(--table-bump, 0px))/1 Noto Sans,sans-serif', color: 'hsl(var(--text-body))', flex: 1 }}>{STATUS_LABEL[s]}</span>
                          {t.status === s && <CheckIcon size={10} color="hsl(var(--primary))" />}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                </TableCell>
              </TableRow>
            ))}
              </TableBody>
            </Table>
            <div onClick={addTask} className={`${motion.pressable} ${motion.rowHover}`} style={{ padding: '11px 15px', borderTop: tasks.length > 0 ? '1px solid hsl(var(--muted))' : 'none', font: '400 12px/1 Noto Sans,sans-serif', color: 'hsl(var(--muted-foreground))', cursor: 'pointer' }}>+ Add a task</div>
          </div>
        </div>
      </div>
    </div>

    <DetailFooterBar>
      {isSent ? (
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '10px 16px', borderRadius: 7, background: 'hsl(var(--success) / 0.12)', color: 'hsl(var(--success))', font: '600 12px/1 Noto Sans,sans-serif' }}>
          Sent to client
        </span>
      ) : (
        <span style={{ position: 'relative' }}>
          <span
            onClick={() => setShareOpen((v) => !v)}
            className={motion.btnSecondary}
            style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '9px 12px', border: '1px solid hsl(var(--border))', borderRadius: 7, font: '500 11px/1 Noto Sans,sans-serif', color: 'hsl(var(--text-body))', cursor: 'pointer' }}
          >
            <ShareIcon size={13} />
            Share
          </span>
          {shareOpen && (
            <div className={motion.popInBottomLeft} style={{ position: 'absolute', left: 0, bottom: 38, width: 210, background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 9, boxShadow: '0 12px 28px rgba(20, 22, 33, .18)', padding: 6, zIndex: 50 }} onClick={(e) => e.stopPropagation()}>
              <div style={{ padding: '6px 10px 8px', font: '600 10px/1 Noto Sans,sans-serif', letterSpacing: '0.08em', textTransform: 'uppercase' as const, color: 'hsl(var(--text-faint))' }}>Share via</div>
              <div onClick={() => { setSent(true); setShareOpen(false); }} className={motion.rowHover} style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '9px 10px', borderRadius: 6, cursor: 'pointer', font: '500 12px/1 Noto Sans,sans-serif', color: 'hsl(var(--text-body))' }}>
                <EnvelopeSmallIcon size={12} /> Email
              </div>
              <div onClick={() => { setSent(true); setShareOpen(false); }} className={motion.rowHover} style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '9px 10px', borderRadius: 6, cursor: 'pointer', font: '500 12px/1 Noto Sans,sans-serif', color: 'hsl(var(--text-body))' }}>
                <WorkspaceSmallIcon size={12} /> Workspace
              </div>
            </div>
          )}
        </span>
      )}

      <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 9, position: 'relative' }}>
        <span style={{ font: '400 10px/1 Noto Sans,sans-serif', color: 'hsl(var(--text-faint))' }}>Rate these results</span>
        <span onClick={() => { setThumb('up'); setFeedbackOpen(false); }} className={motion.pressable} style={{ display: 'flex', cursor: 'pointer' }}>
          <ThumbUpIcon size={15} color={thumb === 'up' ? 'hsl(var(--success))' : 'hsl(var(--text-faint))'} />
        </span>
        <span onClick={() => { setThumb('down'); setFeedbackOpen(true); }} className={motion.pressable} style={{ display: 'flex', cursor: 'pointer' }}>
          <ThumbDownIcon size={15} color={thumb === 'down' ? 'hsl(var(--destructive))' : 'hsl(var(--text-faint))'} />
        </span>
        {feedbackOpen && (
          <div className={motion.popInBottomRight} style={{ position: 'absolute', right: 0, bottom: 38, width: 280, background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 10, boxShadow: '0 12px 28px rgba(20, 22, 33, .18)', padding: 16, zIndex: 75, textAlign: 'left' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ font: '600 13px/1.4 Noto Sans,sans-serif', color: 'hsl(var(--foreground))' }}>Help us make it better for you</div>
            <textarea placeholder="What was off about these minutes?" className={motion.focusRing} style={{ width: '100%', marginTop: 11, padding: '9px 11px', border: '1px solid hsl(var(--border))', borderRadius: 7, font: '400 12px/1.5 Noto Sans,sans-serif', color: 'hsl(var(--text-body))', resize: 'vertical' as const, minHeight: 64, outline: 'none' }} />
            <div style={{ display: 'flex', gap: 8, marginTop: 11 }}>
              <span onClick={() => setFeedbackOpen(false)} className={motion.btnPrimary} style={{ padding: '9px 15px', borderRadius: 7, background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', font: '600 12px/1 Noto Sans,sans-serif', cursor: 'pointer' }}>Send</span>
              <Button variant="text" size="sm" onClick={() => setFeedbackOpen(false)}>Cancel</Button>
            </div>
          </div>
        )}
      </span>
    </DetailFooterBar>
    </div>
  );
}

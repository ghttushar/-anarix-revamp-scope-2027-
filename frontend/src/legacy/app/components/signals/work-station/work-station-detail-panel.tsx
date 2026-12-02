import { withAlpha } from '@legacy/lib/with-alpha';
import { useState } from 'react';
import {
  PROTOTYPE_ALERTS, MEETING_DETAILS, MEETING_LIST,
  type WorkstationTask, type TaskStatus, type TaskPriority, type AssigneeOption, type WorkstationLogEntry,
} from '@legacy/constants/signals/prototype-data';
import { DEFAULT_ASSIGNEES, AssignDropdownList, Avatar } from '../alerts/assign-menu';
import { CloseIcon, ChevronDownIcon, BellIcon, ShareIcon, EnvelopeSmallIcon, WorkspaceSmallIcon, SparkleIcon, AiDraftBadge, PencilIcon } from '../alerts/icons';
import { SourceBadge } from '../alerts/source-icon';
import { formatAlertValue, explainAlertValue } from '../alerts/format-money';
import { getDisplayItems } from '../alerts/items-util';
import { ValueInfoIcon } from '../alerts/value-info-icon';
import { ItemsModal } from '../alerts/items-modal';
import { DueDatePopover } from '../common/due-date-popover';
import DiamondMascot from '@legacy/app/components/common/diamond-mascot/diamond-mascot';
import { StatusCircleIcon, STATUS_LABEL, PRIORITY_COLOR, OriginGlyph } from './work-station-icons';
import { StatusTag } from '../common/status-tag';
import { isDelegated } from './work-station-list-view';
import scrollStyles from '../alerts/alerts-scroll.module.scss';
import motion from '../alerts/motion.module.scss';

const STATUS_ORDER: TaskStatus[] = ['open', 'in_progress', 'done'];
const PRIORITY_ORDER: TaskPriority[] = ['High', 'Medium', 'Low'];

/** The time-range tail of a meeting's "Today, 1 November · 10:30 – 11:15 AM" label — a compact timestamp for the small context card. */
function extractMeetingTime(dateTimeLabel: string | undefined): string {
  if (!dateTimeLabel) return '';
  const parts = dateTimeLabel.split('·');
  return parts[parts.length - 1].trim();
}

function slug(s: string): string {
  return s.trim().toLowerCase().replace(/[^a-z0-9]+/g, '');
}

/** The account this task's context traces back to — from its linked alert or meeting — used to synthesize a plausible email domain / Slack channel for the mock email and Slack cards. */
function accountFor(task: WorkstationTask, linkedAlert?: { account: string }): string | undefined {
  if (linkedAlert) return linkedAlert.account;
  if (task.meetingId) return MEETING_LIST.find((m) => m.id === task.meetingId)?.account;
  return undefined;
}

function emailAddressFor(name: string, account?: string): string {
  const [first, ...rest] = name.trim().toLowerCase().split(/\s+/);
  const local = rest.length ? `${first}.${rest[rest.length - 1]}` : first;
  return `${local}@${account ? slug(account) : 'company'}.com`;
}

interface Props {
  task: WorkstationTask;
  onClose: () => void;
  onReassign: (a: AssigneeOption) => void;
  onSetStatus: (s: TaskStatus) => void;
  onSetPriority: (p: TaskPriority) => void;
  onSetDue: (due: string) => void;
  onSetText: (text: string) => void;
  onSetDescription: (description: string) => void;
  onOpenAlert?: (id: string) => void;
  onOpenMeeting?: (id: string) => void;
  onOpenJiva: () => void;
  jivaOpen: boolean;
  /** Pings the assignee on a delegated task — the footer's "Remind" button. Only rendered when the task is delegated. */
  onRemind?: () => void;
  /** Forces the Context section expanded on mount — for the design-handoff preview, not used by the real app. */
  initialContextOpen?: boolean;
  /** Forces the Activity section expanded on mount — for the design-handoff preview, not used by the real app. */
  initialActivityOpen?: boolean;
  /** Forces the Assignee dropdown open on mount — for the design-handoff preview, not used by the real app. */
  initialAssignMenuOpen?: boolean;
  /** Forces the Status dropdown open on mount — for the design-handoff preview, not used by the real app. */
  initialStatusMenuOpen?: boolean;
  /** Forces the Priority dropdown open on mount — for the design-handoff preview, not used by the real app. */
  initialPriorityMenuOpen?: boolean;
  /** Forces the Due date popover open on mount — for the design-handoff preview, not used by the real app. */
  initialDueMenuOpen?: boolean;
  /** Forces the Activity comment composer open on mount — for the design-handoff preview, not used by the real app. */
  initialCommentComposerOpen?: boolean;
  /** Forces the footer Share popover open on mount — for the design-handoff preview, not used by the real app. */
  initialShareOpen?: boolean;
  /** Forces the title or description into its edit field on mount — for the design-handoff preview, not used by the real app. */
  initialEditing?: 'title' | 'description';
  /** Starts the alert card already executed or dismissed — for the design-handoff preview, not used by the real app. */
  initialAlertState?: 'executed' | 'dismissed';
  /** Shows the alert toast on mount (without the auto-hide timer) — for the design-handoff preview, not used by the real app. */
  initialAlertToast?: string;
  /** Opens the "Show all" affected-items modal on mount — for the design-handoff preview, not used by the real app. */
  initialItemsModalOpen?: boolean;
  /** Opens the comment composer with this text typed — for the design-handoff preview, not used by the real app. */
  initialCommentDraft?: string;
}

export function WorkStationDetailPanel({
  task, onClose, onReassign, onSetStatus, onSetPriority, onSetDue, onSetText, onSetDescription, onOpenAlert, onOpenMeeting, onOpenJiva, jivaOpen, onRemind,
  initialContextOpen = false, initialActivityOpen = false, initialAssignMenuOpen = false, initialStatusMenuOpen = false,
  initialPriorityMenuOpen = false, initialDueMenuOpen = false, initialCommentComposerOpen = false,
  initialShareOpen = false, initialEditing, initialAlertState, initialAlertToast, initialItemsModalOpen = false, initialCommentDraft,
}: Props) {
  const [assignMenuOpen, setAssignMenuOpen] = useState(initialAssignMenuOpen);
  const [statusMenuOpen, setStatusMenuOpen] = useState(initialStatusMenuOpen);
  const [priorityMenuOpen, setPriorityMenuOpen] = useState(initialPriorityMenuOpen);
  const [contextOpen, setContextOpen] = useState(initialContextOpen);
  const [activityOpen, setActivityOpen] = useState(initialActivityOpen);
  const [dueMenuOpen, setDueMenuOpen] = useState(initialDueMenuOpen);
  const [editingTitle, setEditingTitle] = useState(initialEditing === 'title');
  const [titleDraft, setTitleDraft] = useState(task.text);
  const [editingDescription, setEditingDescription] = useState(initialEditing === 'description');
  const [descriptionDraft, setDescriptionDraft] = useState(task.description);

  function saveTitle() {
    const next = titleDraft.trim();
    if (next && next !== task.text) onSetText(next);
    else setTitleDraft(task.text);
    setEditingTitle(false);
  }

  function saveDescription() {
    const next = descriptionDraft.trim();
    if (next !== task.description) onSetDescription(next);
    setEditingDescription(false);
  }
  const [comments, setComments] = useState<WorkstationLogEntry[]>([]);
  const [commentComposerOpen, setCommentComposerOpen] = useState(initialCommentComposerOpen || !!initialCommentDraft);
  const [shareOpen, setShareOpen] = useState(initialShareOpen);
  const [commentDraft, setCommentDraft] = useState(initialCommentDraft ?? '');
  const linkedAlert = task.origin === 'alert' && task.alertId ? PROTOTYPE_ALERTS.find((a) => a.id === task.alertId) : undefined;
  const linkedMeeting = task.origin === 'meeting' && task.meetingId ? MEETING_DETAILS[task.meetingId] : undefined;
  const activityEntries = [...task.logs, ...comments];
  const [optId, setOptId] = useState<string | undefined>(() => linkedAlert?.options.find((o) => o.recommended)?.id ?? linkedAlert?.options[0]?.id);
  const [alertExecuted, setAlertExecuted] = useState(initialAlertState === 'executed');
  const [alertDismissed, setAlertDismissed] = useState(initialAlertState === 'dismissed');
  const [itemsModalOpen, setItemsModalOpen] = useState(initialItemsModalOpen);
  const [alertToast, setAlertToast] = useState<string | null>(initialAlertToast ?? null);

  function postComment() {
    const text = commentDraft.trim();
    if (!text) return;
    setComments((prev) => [...prev, { time: 'Just now', text, by: 'You' }]);
    setCommentDraft('');
    setCommentComposerOpen(false);
  }

  function flashAlertToast(label: string) {
    setAlertToast(label);
    window.setTimeout(() => setAlertToast(null), 3200);
  }

  function handleExecuteAlert() {
    if (alertExecuted) return;
    setAlertExecuted(true);
    flashAlertToast(`Logged: ${linkedAlert?.options.find((o) => o.id === optId)?.label ?? 'action'}`);
  }

  function handleDismissAlert() {
    if (alertDismissed) return;
    setAlertDismissed(true);
    flashAlertToast('Dismissed');
  }

  return (
    <div className={motion.slideInRight} style={{ flex: 1, minWidth: 0, height: '100%', background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 10, overflow: 'hidden', position: 'relative', display: 'flex', flexDirection: 'column' }}>
      <div style={{ padding: '20px 24px', borderBottom: '1px solid hsl(var(--muted))', flex: 'none', background: 'radial-gradient(circle at 88% -20%, hsl(var(--primary) / .06), transparent 55%)' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
          {editingTitle ? (
            <input
              autoFocus
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={saveTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') saveTitle();
                if (e.key === 'Escape') { setTitleDraft(task.text); setEditingTitle(false); }
              }}
              className={motion.focusRing}
              style={{ flex: 1, minWidth: 0, font: '600 15px/1.4 Inter,sans-serif', color: 'hsl(var(--foreground))', border: '1px solid hsl(var(--border))', borderRadius: 6, padding: '4px 7px', outline: 'none', fontFamily: 'inherit' }}
            />
          ) : (
            <div
              onClick={() => setEditingTitle(true)}
              className={motion.rowHover}
              style={{ display: 'flex', alignItems: 'flex-start', gap: 7, flex: 1, minWidth: 0, cursor: 'pointer', padding: '4px 7px', margin: '-4px -7px', borderRadius: 6 }}
            >
              <span style={{ font: '600 15px/1.4 Inter,sans-serif', color: 'hsl(var(--foreground))' }}>
                {linkedAlert && !linkedAlert.hideValue && (
                  <span style={{ color: linkedAlert.valueNum < 0 ? 'hsl(var(--destructive))' : '#0c9a2d' }}>{formatAlertValue(linkedAlert.valueNum)}{' '}</span>
                )}
                {task.text}
              </span>
              <span style={{ flex: 'none', marginTop: 4, opacity: 0.5 }}><PencilIcon size={11} /></span>
            </div>
          )}
          <span onClick={onClose} className={motion.pressable} style={{ display: 'flex', flex: 'none', cursor: 'pointer', padding: 3, borderRadius: 6, marginTop: -2, marginRight: -3 }}
            onMouseEnter={(e) => (e.currentTarget.style.background = 'hsl(var(--tint))')}
            onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
          >
            <CloseIcon size={15} color="hsl(var(--muted-foreground))" />
          </span>
        </div>
      </div>

      <div className={scrollStyles.sleekScroll} style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '18px 20px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 14, rowGap: 16, padding: '14px 16px', border: '1px solid hsl(var(--line-2))', borderRadius: 10 }}>
          <div>
            <div style={{ font: '600 9.5px/1 Inter,sans-serif', letterSpacing: '0.07em', textTransform: 'uppercase' as const, color: 'hsl(var(--text-faint))', marginBottom: 8 }}>Assignee</div>
            <span onClick={() => setAssignMenuOpen((v) => !v)} className={`${motion.pressable} ${motion.btnSecondary}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 7, cursor: 'pointer', position: 'relative', border: '1px solid hsl(var(--border))', borderRadius: 7, padding: '5px 9px 5px 7px', background: 'hsl(var(--card))' }}>
              <Avatar name={task.assignee} size={20} vivid={task.assignee !== 'Unassigned'} />
              <span style={{ font: '600 12.5px/1 Inter,sans-serif', color: task.assignee === 'Unassigned' ? 'hsl(var(--warning))' : 'hsl(var(--text-body))', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' as const }}>{task.assignee}</span>
              <ChevronDownIcon size={8} color="hsl(var(--text-faint))" />
              {assignMenuOpen && (
                <div className={motion.popIn} style={{ position: 'absolute', left: 0, top: 32, width: 220, background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 9, boxShadow: '0 12px 28px rgba(20, 22, 33, .18)', padding: 6, zIndex: 50 }} onClick={(e) => e.stopPropagation()}>
                  <AssignDropdownList assignees={DEFAULT_ASSIGNEES} onSelect={(a) => { onReassign(a); setAssignMenuOpen(false); }} />
                </div>
              )}
            </span>
          </div>

          <div>
            <div style={{ font: '600 9.5px/1 Inter,sans-serif', letterSpacing: '0.07em', textTransform: 'uppercase' as const, color: 'hsl(var(--text-faint))', marginBottom: 8 }}>Status</div>
            <span style={{ display: 'inline-flex', position: 'relative' }}>
              <StatusTag status={task.status} size="md" chevron onClick={() => setStatusMenuOpen((v) => !v)} />
              {statusMenuOpen && (
                <div className={motion.popIn} style={{ position: 'absolute', left: 0, top: 30, width: 160, background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 9, boxShadow: '0 12px 28px rgba(20, 22, 33, .18)', padding: 6, zIndex: 50 }} onClick={(e) => e.stopPropagation()}>
                  {STATUS_ORDER.map((s) => (
                    <div key={s} onClick={() => { onSetStatus(s); setStatusMenuOpen(false); }} className={motion.rowHover} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 8px', borderRadius: 6, cursor: 'pointer' }}>
                      <StatusCircleIcon status={s} />
                      <span style={{ font: '500 12px/1 Inter,sans-serif', color: 'hsl(var(--text-body))' }}>{STATUS_LABEL[s]}</span>
                    </div>
                  ))}
                </div>
              )}
            </span>
          </div>

          <div>
            <div style={{ font: '600 9.5px/1 Inter,sans-serif', letterSpacing: '0.07em', textTransform: 'uppercase' as const, color: 'hsl(var(--text-faint))', marginBottom: 8 }}>Priority</div>
            <span onClick={() => setPriorityMenuOpen((v) => !v)} className={motion.pressable} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px 4px 7px', borderRadius: 999, background: withAlpha(PRIORITY_COLOR[task.priority], '14'), cursor: 'pointer', position: 'relative' }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: PRIORITY_COLOR[task.priority], flex: 'none' }} />
              <span style={{ font: '600 12.5px/1 Inter,sans-serif', color: PRIORITY_COLOR[task.priority] }}>{task.priority}</span>
              <ChevronDownIcon size={8} color={PRIORITY_COLOR[task.priority]} />
              {priorityMenuOpen && (
                <div className={motion.popIn} style={{ position: 'absolute', left: 0, top: 30, width: 140, background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 9, boxShadow: '0 12px 28px rgba(20, 22, 33, .18)', padding: 6, zIndex: 50 }} onClick={(e) => e.stopPropagation()}>
                  {PRIORITY_ORDER.map((p) => (
                    <div key={p} onClick={() => { onSetPriority(p); setPriorityMenuOpen(false); }} className={motion.rowHover} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 8px', borderRadius: 6, cursor: 'pointer' }}>
                      <span style={{ width: 7, height: 7, borderRadius: '50%', background: PRIORITY_COLOR[p], flex: 'none' }} />
                      <span style={{ font: '500 12px/1 Inter,sans-serif', color: 'hsl(var(--text-body))' }}>{p}</span>
                    </div>
                  ))}
                </div>
              )}
            </span>
          </div>

          <div>
            <div style={{ font: '600 9.5px/1 Inter,sans-serif', letterSpacing: '0.07em', textTransform: 'uppercase' as const, color: 'hsl(var(--text-faint))', marginBottom: 8 }}>Due</div>
            <span onClick={() => setDueMenuOpen((v) => !v)} className={`${motion.pressable} ${motion.btnSecondary}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, font: '600 12.5px/1 Inter,sans-serif', color: task.overdue ? 'hsl(var(--destructive))' : (task.dueColor || 'hsl(var(--text-body))'), cursor: 'pointer', padding: '5px 9px', border: '1px solid hsl(var(--border))', borderRadius: 7, background: 'hsl(var(--card))', position: 'relative' }}>
              {task.due}
              <ChevronDownIcon size={8} color="hsl(var(--text-faint))" />
              {dueMenuOpen && (
                <DueDatePopover value={task.due} onSelect={(d) => { onSetDue(d); setDueMenuOpen(false); }} />
              )}
            </span>
          </div>
        </div>

        <div style={{ marginTop: 20, paddingTop: 18, borderTop: '1px solid hsl(var(--muted))' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <span style={{ font: '600 10px/1 Inter,sans-serif', letterSpacing: '0.09em', textTransform: 'uppercase' as const, color: 'hsl(var(--muted-foreground))' }}>Description</span>
            {linkedAlert && !linkedAlert.hideValue && <ValueInfoIcon label={explainAlertValue(linkedAlert)} size={11} />}
          </div>
          {editingDescription ? (
            <textarea
              autoFocus
              value={descriptionDraft}
              onChange={(e) => setDescriptionDraft(e.target.value)}
              onBlur={saveDescription}
              onKeyDown={(e) => {
                if (e.key === 'Escape') { setDescriptionDraft(task.description); setEditingDescription(false); }
              }}
              className={motion.focusRing}
              rows={3}
              style={{ width: '100%', boxSizing: 'border-box' as const, resize: 'vertical' as const, marginTop: 8, font: '400 12.5px/1.65 Inter,sans-serif', color: 'hsl(var(--text-body))', border: '1px solid hsl(var(--border))', borderRadius: 7, padding: '8px 10px', outline: 'none', fontFamily: 'inherit' }}
            />
          ) : (
            <div
              onClick={() => setEditingDescription(true)}
              className={motion.rowHover}
              style={{ display: 'flex', alignItems: 'flex-start', gap: 7, cursor: 'pointer', marginTop: 8, padding: '4px 7px', margin: '8px -7px 0', borderRadius: 6 }}
            >
              <div style={{ flex: 1, font: '400 12.5px/1.65 Inter,sans-serif', color: task.description ? 'hsl(var(--text-body))' : 'hsl(var(--text-faint))' }}>{task.description || 'Add a description…'}</div>
              <span style={{ flex: 'none', marginTop: 3, opacity: 0.5 }}><PencilIcon size={11} /></span>
            </div>
          )}

          {linkedAlert && (
            <div style={{ display: 'flex', gap: 7, marginTop: 12 }}>
              <span style={{ flex: 'none', marginTop: 3 }}><SparkleIcon size={11} /></span>
              <div style={{ font: '400 12.5px/1.65 Inter,sans-serif', color: 'hsl(var(--text-body))' }}>{linkedAlert.why} {linkedAlert.root}</div>
            </div>
          )}
        </div>

        {linkedAlert && (
          <div style={{ marginTop: 20 }}>
            {linkedAlert.options.length > 0 && (
              <div style={{ marginTop: 14, border: '1.5px solid hsl(var(--primary))', borderRadius: 8, overflow: 'hidden', boxShadow: '0 0 0 3px hsl(var(--primary) / 0.07)' }}>
                <div style={{ padding: '12px 14px', borderBottom: '1px solid hsl(var(--primary) / 0.14)', background: 'hsl(var(--tint))' }}>
                  <span style={{ font: '600 12px/1 Inter,sans-serif', color: 'hsl(var(--foreground))' }}>Suggested actions</span>
                </div>
                {linkedAlert.options.map((o) => (
                  <div key={o.id} onClick={() => setOptId(o.id)} className={motion.rowHover} style={{ padding: '13px 14px', borderBottom: '1px solid hsl(var(--muted))', display: 'flex', gap: 11, alignItems: 'flex-start', cursor: 'pointer', background: optId === o.id ? 'hsl(var(--tint))' : 'hsl(var(--card))' }}>
                    <span style={{ width: 14, height: 14, borderRadius: '50%', border: optId === o.id ? '4px solid hsl(var(--primary))' : '1px solid hsl(var(--border))', flex: 'none', marginTop: 2, transition: 'border 140ms ease-out' }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' as const }}>
                        <span style={{ font: '600 12px/1.4 Inter,sans-serif', color: 'hsl(var(--foreground))' }}>{o.isOther ? 'Ask Aan' : o.label}</span>
                        {o.recommended && <AiDraftBadge label="Aan recommends" />}
                      </span>
                      {(o.expected || o.confidence !== undefined) && (
                        <div style={{ font: '400 11px/1.4 Inter,sans-serif', color: 'hsl(var(--text-faint))', marginTop: 3 }}>
                          {o.expected ? `Est. ${o.expected}` : ''}{o.expected && o.confidence !== undefined ? ' · ' : ''}{o.confidence !== undefined ? `${o.confidence}% confidence` : ''}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                <div style={{ padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 9, background: 'hsl(var(--muted) / 0.5)' }}>
                  <span onClick={handleExecuteAlert} className={alertExecuted ? undefined : motion.btnPrimary} style={{ padding: '10px 16px', borderRadius: 7, background: alertExecuted ? 'hsl(var(--line-2))' : 'hsl(var(--primary))', color: alertExecuted ? 'hsl(var(--text-faint))' : 'hsl(var(--card))', font: '600 12px/1 Inter,sans-serif', cursor: alertExecuted ? 'default' : 'pointer', display: 'flex', alignItems: 'center', gap: 7 }}>
                    <svg width="12" height="12" viewBox="0 0 16 16" fill="none"><path d="M3 8l3.5 3.5L13 4.5" stroke={alertExecuted ? 'hsl(var(--text-faint))' : 'hsl(var(--card))'} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    {alertExecuted ? 'Logged' : 'Execute'}
                  </span>
                  <span onClick={handleDismissAlert} className={alertDismissed ? undefined : motion.btnSecondary} style={{ padding: '9px 14px', border: '1px solid hsl(var(--border))', borderRadius: 7, font: '500 12px/1 Inter,sans-serif', color: alertDismissed ? 'hsl(var(--text-faint))' : 'hsl(var(--text-body))', cursor: alertDismissed ? 'default' : 'pointer' }}>
                    {alertDismissed ? 'Dismissed' : 'Dismiss'}
                  </span>
                </div>
              </div>
            )}

            {linkedAlert.items.length > 0 && (
              <div style={{ marginTop: 14, border: '1px solid hsl(var(--border))', borderRadius: 8, overflow: 'hidden' }}>
                <div style={{ padding: '12px 14px', borderBottom: '1px solid hsl(var(--muted))', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ font: '600 12px/1 Inter,sans-serif', color: 'hsl(var(--foreground))' }}>Affected items</span>
                  <span style={{ font: '400 11px/1 Inter,sans-serif', color: 'hsl(var(--muted-foreground))' }}>{linkedAlert.itemsCount} total</span>
                </div>
                {getDisplayItems(linkedAlert).slice(0, 4).map((it, i) => (
                  <div key={i} style={{ padding: '9px 14px', display: 'flex', alignItems: 'center', gap: 11, borderBottom: '1px solid hsl(var(--muted))' }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ font: '400 12px/1.4 Inter,sans-serif', color: 'hsl(var(--text-body))', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' as const }}>{it.name}</div>
                      <div style={{ font: '400 10.5px/1.4 Inter,sans-serif', color: 'hsl(var(--text-faint))', marginTop: 1 }}>ASIN {it.sku}</div>
                    </div>
                    <span style={{ font: '600 12px/1 Inter,sans-serif', color: it.color, flex: 'none' }}>{it.impact}</span>
                  </div>
                ))}
                <div onClick={() => setItemsModalOpen(true)} className={motion.rowHover} style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                  <span style={{ font: '600 11px/1 Inter,sans-serif', color: 'hsl(var(--primary))' }}>Show all {linkedAlert.itemsCount} →</span>
                </div>
              </div>
            )}
          </div>
        )}

        <div style={{ marginTop: 20, paddingTop: 18, borderTop: '1px solid hsl(var(--muted))' }}>
          <div onClick={() => setContextOpen((v) => !v)} className={motion.rowHover} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer', margin: '0 -6px', padding: '2px 6px', borderRadius: 6 }}>
            <span style={{ display: 'flex', transform: contextOpen ? 'none' : 'rotate(-90deg)', transition: 'transform 160ms ease-out' }}>
              <ChevronDownIcon size={9} color="hsl(var(--muted-foreground))" />
            </span>
            <span style={{ font: '600 10px/1 Inter,sans-serif', letterSpacing: '0.09em', textTransform: 'uppercase' as const, color: 'hsl(var(--muted-foreground))' }}>Context</span>
          </div>
          <div className={`${motion.accordionRow} ${contextOpen ? motion.accordionRowOpen : ''}`}>
            <div style={{ paddingTop: 8, display: 'flex', flexDirection: 'column', gap: 9 }}>
              {task.contextSources?.length ? (
                task.contextSources.map((source, i) => {
                  const account = accountFor(task, linkedAlert);
                  if (source === 'meeting') {
                    return (
                      <div
                        key={i}
                        onClick={() => task.meetingId && onOpenMeeting?.(task.meetingId)}
                        className={`${motion.pressable} ${motion.cardHover}`}
                        style={{ padding: '11px 13px', border: '1px solid hsl(var(--line-2))', borderRadius: 8, background: 'hsl(var(--card))', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10 }}
                      >
                        <SourceBadge source="meeting" size={22} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ font: '600 13px/1.4 Inter,sans-serif', color: 'hsl(var(--foreground))', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' as const }}>{task.meetingLabel ?? 'Meeting'}</div>
                          <div style={{ font: '400 11px/1.5 Inter,sans-serif', color: 'hsl(var(--muted-foreground))', marginTop: 2 }}>{linkedMeeting?.attendees?.[0]?.name ?? 'Host TBD'}</div>
                        </div>
                        <span style={{ font: '600 11px/1 Inter,sans-serif', color: 'hsl(var(--muted-foreground))', flex: 'none' }}>{extractMeetingTime(linkedMeeting?.dateTimeLabel)}</span>
                      </div>
                    );
                  }
                  const log = task.logs.find((l) => l.text.toLowerCase().includes(source));
                  const sender = task.createdBy;
                  if (source === 'email') {
                    return (
                      <div
                        key={i}
                        onClick={() => {}}
                        className={`${motion.pressable} ${motion.cardHover}`}
                        style={{ padding: '10px 12px', border: '1px solid hsl(var(--line-2))', borderRadius: 8, background: 'hsl(var(--card))', cursor: 'pointer' }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                          <SourceBadge source="email" size={18} />
                          <span style={{ flex: 1, minWidth: 0, font: '600 11.5px/1.3 Inter,sans-serif', color: 'hsl(var(--foreground))', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' as const }}>Re: {task.text}</span>
                          <span style={{ font: '400 10px/1 Inter,sans-serif', color: 'hsl(var(--text-faint))', flex: 'none' }}>{log?.time ?? ''}</span>
                        </div>
                        <div style={{ font: '400 11.5px/1.4 Inter,sans-serif', color: 'hsl(var(--muted-foreground))', marginTop: 5 }}>{emailAddressFor(sender, account)}</div>
                        <div style={{ font: '400 12px/1.4 Inter,sans-serif', color: 'hsl(var(--text-body))', marginTop: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' as const }}>
                          {log?.text ?? 'Followed up over email.'}
                        </div>
                      </div>
                    );
                  }
                  return (
                    <div
                      key={i}
                      onClick={() => {}}
                      className={`${motion.pressable} ${motion.cardHover}`}
                      style={{ padding: '10px 12px', border: '1px solid hsl(var(--line-2))', borderRadius: 8, background: 'hsl(var(--card))', cursor: 'pointer' }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                        <SourceBadge source="slack" size={18} />
                        <span style={{ flex: 1, minWidth: 0, font: '600 11.5px/1.3 Inter,sans-serif', color: 'hsl(var(--foreground))', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' as const }}>{`#${account ? slug(account) : 'team'}-pod`}</span>
                        <span style={{ font: '400 10px/1 Inter,sans-serif', color: 'hsl(var(--text-faint))', flex: 'none' }}>{log?.time ?? ''}</span>
                      </div>
                      <div style={{ font: '400 12px/1.4 Inter,sans-serif', color: 'hsl(var(--text-body))', marginTop: 5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' as const }}>
                        <span style={{ fontWeight: 600, color: 'hsl(var(--text-body))' }}>{sender}: </span>
                        {log?.text ?? 'Discussed in Slack.'}
                      </div>
                    </div>
                  );
                })
              ) : task.contextNotes?.length ? (
                task.contextNotes.map((note, i) => (
                  <div key={i} style={{ padding: '10px 12px', border: '1px solid hsl(var(--line-2))', borderRadius: 8, background: 'hsl(var(--card))', font: '400 12px/1.5 Inter,sans-serif', color: 'hsl(var(--text-body))' }}>
                    {note}
                  </div>
                ))
              ) : task.origin === 'alert' ? (
                <div
                  onClick={() => onOpenAlert?.(task.alertId!)}
                  className={`${motion.pressable} ${motion.cardHover}`}
                  style={{ padding: '10px 12px', border: '1px solid hsl(var(--line-2))', borderRadius: 8, background: 'hsl(var(--card))', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 7 }}
                >
                  <OriginGlyph origin="alert" size={18} />
                  <span style={{ flex: 1, minWidth: 0, font: '600 11.5px/1.3 Inter,sans-serif', color: 'hsl(var(--foreground))', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' as const }}>{linkedAlert?.account ?? 'Alert'} · {linkedAlert?.title ?? task.alertId}</span>
                  <span style={{ font: '600 11px/1 Inter,sans-serif', color: 'hsl(var(--primary))', flex: 'none' }}>Open alert →</span>
                </div>
              ) : task.origin === 'meeting' ? (
                <div
                  onClick={() => onOpenMeeting?.(task.meetingId!)}
                  className={`${motion.pressable} ${motion.cardHover}`}
                  style={{ padding: '11px 13px', border: '1px solid hsl(var(--line-2))', borderRadius: 8, background: 'hsl(var(--card))', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10 }}
                >
                  <SourceBadge source="meeting" size={22} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ font: '600 13px/1.4 Inter,sans-serif', color: 'hsl(var(--foreground))', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' as const }}>{task.meetingLabel}</div>
                    <div style={{ font: '400 11px/1.5 Inter,sans-serif', color: 'hsl(var(--muted-foreground))', marginTop: 2 }}>{linkedMeeting?.attendees?.[0]?.name ?? 'Host TBD'}</div>
                  </div>
                  <span style={{ font: '600 11px/1 Inter,sans-serif', color: 'hsl(var(--muted-foreground))', flex: 'none' }}>{extractMeetingTime(linkedMeeting?.dateTimeLabel)}</span>
                </div>
              ) : null}
              {task.origin === 'generative' && (
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 9, font: '400 12px/1.6 Inter,sans-serif', color: 'hsl(var(--text-body))' }}>
                  <span style={{ flex: 'none', marginTop: 1 }}><OriginGlyph origin="generative" size={18} /></span>
                  <span>Synthesized from patterns across recent alerts and meetings on this account, rather than tied to any one of them.</span>
                </div>
              )}
              {task.origin === 'direct' && (
                <div style={{ font: '400 12px/1.6 Inter,sans-serif', color: 'hsl(var(--text-faint))' }}>
                  Created directly by {task.createdBy === 'You' ? 'you' : task.createdBy} — no linked alert or meeting.
                </div>
              )}
            </div>
          </div>
        </div>

        <div style={{ marginTop: 20, paddingTop: 18, borderTop: '1px solid hsl(var(--muted))' }}>
          <div onClick={() => setActivityOpen((v) => !v)} className={motion.rowHover} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer', margin: '0 -6px', padding: '2px 6px', borderRadius: 6 }}>
            <span style={{ display: 'flex', transform: activityOpen ? 'none' : 'rotate(-90deg)', transition: 'transform 160ms ease-out' }}>
              <ChevronDownIcon size={9} color="hsl(var(--muted-foreground))" />
            </span>
            <span style={{ font: '600 10px/1 Inter,sans-serif', letterSpacing: '0.09em', textTransform: 'uppercase' as const, color: 'hsl(var(--muted-foreground))' }}>Activity</span>
          </div>
          <div className={`${motion.accordionRow} ${activityOpen ? motion.accordionRowOpen : ''}`}>
            {/* No padding-top on this outer, clipped element — the accordion's collapsed height is
               `min-height:0` plus whatever this element's own box contributes, so any padding here
               becomes a guaranteed-visible residual sliver even while "closed". DiamondMascot is a
               square rotated 45° into a diamond, so its visual bounding box extends further above its
               nominal top than a plain circle/dot would — with a residual sliver present, that rotated
               tip was the thing poking through. Moving the gap to a margin one level deeper still
               collapses cleanly, because then there's no residual space for anything to peek into. */}
            <div style={{ position: 'relative', overflow: 'hidden' }}>
              {activityOpen && <span style={{ position: 'absolute', left: 10.5, top: 6, bottom: 6, width: 1, background: 'hsl(var(--border))' }} />}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 10 }}>
                {activityEntries.map((l, i) => {
                  const byJiva = l.by === 'Aan';
                  return (
                    <div key={i} style={{ display: 'flex', gap: 10, position: 'relative' }}>
                      <span style={{ width: 22, height: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none', zIndex: 1 }}>
                        {byJiva ? <DiamondMascot size={22} /> : <Avatar name={l.by} size={22} vivid />}
                      </span>
                      <div>
                        <div style={{ font: '500 13px/1.5 Inter,sans-serif', color: 'hsl(var(--text-body))' }}>{l.text}</div>
                        <div style={{ font: '400 11.5px/1 Inter,sans-serif', color: 'hsl(var(--text-faint))', marginTop: 4 }}>{l.time}</div>
                      </div>
                    </div>
                  );
                })}

                {commentComposerOpen ? (
                  <div style={{ display: 'flex', gap: 10, position: 'relative', alignItems: 'flex-start' }}>
                    <span style={{ width: 22, height: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none', zIndex: 1 }}>
                      <Avatar name="You" size={22} vivid />
                    </span>
                    <div style={{ flex: 1, minWidth: 0, display: 'flex', gap: 8 }}>
                      <input
                        autoFocus
                        value={commentDraft}
                        onChange={(e) => setCommentDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') postComment();
                          if (e.key === 'Escape') { setCommentDraft(''); setCommentComposerOpen(false); }
                        }}
                        placeholder="Add a comment…"
                        className={motion.focusRing}
                        style={{ flex: 1, minWidth: 0, boxSizing: 'border-box' as const, padding: '7px 10px', border: '1px solid hsl(var(--border))', borderRadius: 7, font: '500 13px/1.4 Inter,sans-serif', color: 'hsl(var(--text-body))', outline: 'none' }}
                      />
                      <span onClick={postComment} className={`${motion.pressable} ${motion.btnPrimary}`} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 14px', borderRadius: 7, background: 'hsl(var(--primary))', color: '#ffffff', font: '600 12px/1 Inter,sans-serif', cursor: 'pointer', flex: 'none' }}>
                        Post
                      </span>
                    </div>
                  </div>
                ) : (
                  <div onClick={() => setCommentComposerOpen(true)} className={`${motion.pressable} ${motion.rowHover}`} style={{ display: 'flex', alignItems: 'center', gap: 10, position: 'relative', cursor: 'pointer', padding: '4px 0', borderRadius: 6 }}>
                    <span style={{ width: 22, height: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none', zIndex: 1 }}>
                      <span style={{ width: 18, height: 18, borderRadius: '50%', border: '1px dashed hsl(var(--primary) / 0.32)', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'hsl(var(--card))' }}>
                        <span style={{ font: '700 12px/1 Inter,sans-serif', color: 'hsl(var(--primary) / 0.7)' }}>+</span>
                      </span>
                    </span>
                    <span style={{ font: '500 13px/1 Inter,sans-serif', color: 'hsl(var(--text-faint))' }}>Add a comment…</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

      </div>

      <div style={{ padding: '13px 20px', borderTop: '1px solid hsl(var(--muted))', display: 'flex', alignItems: 'center', gap: 8, flex: 'none' }}>
        {isDelegated(task) ? (
          <span onClick={onRemind} className={`${motion.pressable} ${motion.btnPrimary}`} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7, padding: '9px 12px', borderRadius: 7, font: '600 11px/1 Inter,sans-serif', color: '#ffffff', background: 'hsl(var(--primary))', cursor: 'pointer', flex: 'none' }}>
            <BellIcon size={13} color="#ffffff" /> Remind {task.assignee}
          </span>
        ) : (
          <span onClick={onOpenJiva} className={`${motion.pressable} ${motion.btnPrimary}`} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '10px 14px', borderRadius: 7, font: '600 12px/1 Inter,sans-serif', color: '#ffffff', background: jivaOpen ? 'hsl(var(--primary))' : 'hsl(var(--primary))', cursor: 'pointer', flex: 'none' }}>
            <DiamondMascot size={13} /> Complete with Aan
          </span>
        )}
        <div style={{ display: 'flex', gap: 8, marginLeft: 'auto' }}>
          <span style={{ position: 'relative' }}>
            <span onClick={() => setShareOpen((v) => !v)} className={`${motion.pressable} ${motion.btnSecondary}`} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '9px 12px', border: '1px solid hsl(var(--border))', borderRadius: 7, font: '500 11px/1 Inter,sans-serif', color: 'hsl(var(--text-body))', cursor: 'pointer' }}>
              <ShareIcon size={13} /> Share
            </span>
            {shareOpen && (
              <div className={motion.popInBottomRight} style={{ position: 'absolute', right: 0, bottom: 38, width: 190, background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 9, boxShadow: '0 12px 28px rgba(20, 22, 33, .18)', padding: 6, zIndex: 50 }} onClick={(e) => e.stopPropagation()}>
                <div style={{ padding: '6px 10px 8px', font: '600 10px/1 Inter,sans-serif', letterSpacing: '0.08em', textTransform: 'uppercase' as const, color: 'hsl(var(--text-faint))' }}>Share via</div>
                <div onClick={() => setShareOpen(false)} className={motion.rowHover} style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '9px 10px', borderRadius: 6, cursor: 'pointer', font: '500 12px/1 Inter,sans-serif', color: 'hsl(var(--text-body))' }}>
                  <EnvelopeSmallIcon size={12} /> Email
                </div>
                <div onClick={() => setShareOpen(false)} className={motion.rowHover} style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '9px 10px', borderRadius: 6, cursor: 'pointer', font: '500 12px/1 Inter,sans-serif', color: 'hsl(var(--text-body))' }}>
                  <WorkspaceSmallIcon size={12} /> Workspace
                </div>
              </div>
            )}
          </span>
        </div>
      </div>

      {itemsModalOpen && linkedAlert && (
        <ItemsModal items={getDisplayItems(linkedAlert)} itemCount={linkedAlert.itemsCount} breakdown={linkedAlert.itemsBreakdown} onClose={() => setItemsModalOpen(false)} />
      )}

      {alertToast && (
        <div className={motion.toastIn} style={{ position: 'absolute', right: 20, bottom: 70, padding: '12px 16px', borderRadius: 9, background: '#23232d', color: '#ffffff', font: '500 12px/1.4 Inter,sans-serif', boxShadow: '0 12px 28px rgba(20, 22, 33, .28)', zIndex: 250, display: 'flex', alignItems: 'center', gap: 9 }}>
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="M3 8l3.5 3.5L13 4.5" stroke="hsl(var(--success) / 0.4)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          {alertToast}
        </div>
      )}
    </div>
  );
}

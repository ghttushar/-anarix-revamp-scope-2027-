import { MEETING_LIST, COMPLETED_MEETINGS, MEETING_DETAILS, PREP_RECORDS, type PrototypeAlert, type WorkstationTask, type TaskStatus } from '@legacy/constants/signals/prototype-data';
import { formatAlertValue } from './alerts/format-money';

/**
 * How Aan answers about one alert, meeting or task. Signals registers these with useAanResponder while that thing is
 * the side panel's context, so questions typed in the Aan side panel get answers about it.
 */

export function alertReply(alert: PrototypeAlert, question: string): string {
  const q = question.toLowerCase();
  if (q.includes('why')) return alert.why;
  if (q.includes('root') || q.includes('cause')) return alert.root;
  if (q.includes('impact') || q.includes('value') || q.includes('worth')) {
    return `Estimated impact is ${formatAlertValue(alert.valueNum)} — ${alert.revLabel.toLowerCase()} at ${alert.confidence}% confidence.`;
  }
  if (q.includes('do') || q.includes('recommend') || q.includes('strategy') || q.includes('should')) {
    const top = alert.options.find((o) => o.recommended) ?? alert.options[0];
    return top ? `I'd go with "${top.label}" — ${top.desc}` : `Open "Choose your strategy" on the alert to see the options I've ranked for this one.`;
  }
  return `Here's what I know: ${alert.aiSummary}`;
}

export function meetingTitle(meetingId: string): string {
  return MEETING_LIST.find((m) => m.id === meetingId)?.title ?? COMPLETED_MEETINGS.find((m) => m.id === meetingId)?.title ?? 'Meeting';
}

export function meetingReply(meetingId: string, question: string): string {
  const q = question.toLowerCase();
  const detail = MEETING_DETAILS[meetingId];
  const record = PREP_RECORDS[meetingId];
  const agenda = detail?.agenda ?? 'No agenda has been shared for this meeting yet.';
  if (!record) return `Here's the agenda: ${agenda}`;
  if (q.includes('presentation') || q.includes('deck') || q.includes('build')) {
    return [
      `Here's the presentation for "${meetingTitle(meetingId)}":`,
      '',
      '**1. What went well**',
      ...record.positives.map((p) => `• ${p}`),
      '',
      '**2. What to raise carefully**',
      ...record.negatives.map((n) => `• ${n}`),
      '',
      '**3. What we are asking for**',
      ...record.discussion.map((d) => `• ${d}`),
      '',
      'Tell me what to tighten, cut or add, and I will rework the slides.',
    ].join('\n');
  }
  if (q.includes('positive') || q.includes('good')) return record.positives.join(' ');
  if (q.includes('negative') || q.includes('risk') || q.includes('watch')) return record.negatives.join(' ');
  if (q.includes('ask') || q.includes('discuss') || q.includes('raise')) return `Here's what I'd raise: ${record.discussion.join('; ')}`;
  return `Here's the agenda: ${agenda}`;
}

const STATUS_LABEL: Record<TaskStatus, string> = {
  open: 'Open',
  in_progress: 'In progress',
  done: 'Done',
};

export function taskReply(task: WorkstationTask, question: string): string {
  const q = question.toLowerCase();
  if (q.includes('draft') || q.includes('complete')) {
    return `Here's a first pass: "${task.text}" — ${task.description} Tell me what to change, or paste this straight into the task.`;
  }
  if (q.includes('status') || q.includes('progress')) {
    return `It's currently ${STATUS_LABEL[task.status].toLowerCase()}${task.overdue ? ', and overdue' : ''}. ${task.due}, assigned to ${task.assignee}.`;
  }
  if (q.includes('who') || q.includes('assign')) {
    return `${task.assignee === 'Unassigned' ? "It isn't assigned to anyone yet." : `It's assigned to ${task.assignee}.`} You can reassign it from the task panel.`;
  }
  if (q.includes('do') || q.includes('next') || q.includes('recommend') || q.includes('should')) {
    return `Here's what I'd do first: ${task.description} I can draft a first pass if that helps — just say the word.`;
  }
  return `Here's the context I have: ${task.description}`;
}

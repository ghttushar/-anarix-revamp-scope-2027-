import { useEffect, useRef, useState } from 'react';
import DiamondMascot from '@legacy/app/components/common/diamond-mascot/diamond-mascot';
import type { WorkstationTask, TaskStatus } from '@legacy/constants/signals/prototype-data';
import { CloseIcon } from '../alerts/icons';
import scrollStyles from '../alerts/alerts-scroll.module.scss';
import motion from '../alerts/motion.module.scss';

interface ChatMessage {
  id: string;
  from: 'jiva' | 'user';
  text: string;
}

interface Props {
  task: WorkstationTask;
  onClose: () => void;
  /** Splits this column evenly with its siblings instead of the usual fixed ~35% — used only when list, detail and Ask Aan are all showing at once. */
  /** Explicit pixel width from the drag-resize handle — supersedes the default fixed ~35%. */
  width?: number;
  /** Starts with this text typed in the input — for the design-handoff preview, not used by the real app. */
  initialDraft?: string;
  /** Starts with one question and Aan's answer already in the thread — for the design-handoff preview, not used by the real app. */
  initialConversation?: boolean;
  /** Starts with Aan's typing indicator showing — for the design-handoff preview, not used by the real app. */
  initialTyping?: boolean;
}

const STATUS_LABEL: Record<TaskStatus, string> = {
  open: 'Open',
  in_progress: 'In progress',
  done: 'Done',
};

/** Same chat-panel treatment as Alerts'/Meetings' Ask Aan — occupies the list/board column it replaces, detail panel stays put alongside it. */
export function WorkStationAskJivaPanel({ task, onClose, width, initialDraft = '', initialConversation = false, initialTyping = false }: Props) {
  const reply = (question: string): string => {
    const q = question.toLowerCase();
    if (q.includes('draft')) {
      return `Here's a first pass: "${task.text}" — ${task.description} Tell me what to change, or paste this straight into the task.`;
    }
    if (q.includes('status') || q.includes('progress')) {
      return `It's currently ${STATUS_LABEL[task.status].toLowerCase()}${task.overdue ? ', and overdue' : ''}. ${task.due}, assigned to ${task.assignee}.`;
    }
    if (q.includes('who') || q.includes('assign')) {
      return `${task.assignee === 'Unassigned' ? "It isn't assigned to anyone yet." : `It's assigned to ${task.assignee}.`} You can reassign it from the panel on the right.`;
    }
    if (q.includes('do') || q.includes('next') || q.includes('recommend') || q.includes('should')) {
      return `Here's what I'd do first: ${task.description} I can draft a first pass if that helps — just say the word.`;
    }
    return `Here's the context I have: ${task.description}`;
  };

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'm0',
      from: 'jiva',
      text: `Hi, I'm Aan. I've read "${task.text}" — ask me anything about the context, what's blocking it, or how to move it forward.`,
    },
    ...(initialConversation ? [
      { id: 'u1', from: 'user' as const, text: 'What should I do next?' },
      { id: 'j1', from: 'jiva' as const, text: reply('What should I do next?') },
    ] : []),
  ]);
  const [draft, setDraft] = useState(initialDraft);
  const [typing, setTyping] = useState(initialTyping);
  const [thinkingStep, setThinkingStep] = useState('Reading the task…');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, typing]);

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    const userMsg: ChatMessage = { id: `u${Date.now()}`, from: 'user', text };
    setMessages((prev) => [...prev, userMsg]);
    setDraft('');
    setTyping(true);
    setThinkingStep('Reading the task…');
    window.setTimeout(() => setThinkingStep('Checking the context…'), 450);
    window.setTimeout(() => {
      setTyping(false);
      setMessages((prev) => [...prev, { id: `j${Date.now()}`, from: 'jiva', text: reply(text) }]);
    }, 900);
  };

  const suggestions = ["What's this about?", 'What should I do next?', "What's the status?", 'Draft it'];

  return (
    <div className={motion.contentFadeIn} style={{ flex: width ? `0 0 ${width}px` : '0 0 35%', maxWidth: width ? 'none' : '35%', minWidth: 0, minHeight: 0, height: '100%', display: 'flex', flexDirection: 'column', background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 10, overflow: 'hidden' }}>
      <div style={{ padding: '14px 16px', borderBottom: '1px solid hsl(var(--border))', display: 'flex', alignItems: 'center', gap: 10, flex: 'none', background: 'linear-gradient(180deg, hsl(var(--primary) / .05), transparent)' }}>
        <DiamondMascot size={26} />
        <div style={{ minWidth: 0 }}>
          <div style={{ font: '700 13px/1.2 Inter,sans-serif', color: 'hsl(var(--foreground))' }}>Ask Aan</div>
          <div style={{ font: '400 10.5px/1.3 Inter,sans-serif', color: 'hsl(var(--text-faint))', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' as const }}>About: {task.text}</div>
        </div>
        <span onClick={onClose} className={motion.pressable} style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, borderRadius: 7, cursor: 'pointer', flex: 'none' }}
          onMouseEnter={(e) => (e.currentTarget.style.background = 'hsl(var(--tint))')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
        >
          <CloseIcon size={14} />
        </span>
      </div>

      <div ref={scrollRef} className={scrollStyles.sleekScroll} style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {messages.map((m) => (
          <div key={m.id} className={motion.contentFadeIn} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', flexDirection: m.from === 'user' ? 'row-reverse' : 'row' }}>
            {m.from === 'jiva' && <span style={{ flex: 'none', marginTop: 2 }}><DiamondMascot size={20} /></span>}
            <div
              style={{
                maxWidth: '82%', padding: '9px 12px', borderRadius: 12,
                borderTopLeftRadius: m.from === 'jiva' ? 4 : 12,
                borderTopRightRadius: m.from === 'user' ? 4 : 12,
                background: m.from === 'user' ? 'hsl(var(--primary))' : 'hsl(var(--tint))',
                color: m.from === 'user' ? 'hsl(var(--card))' : 'hsl(var(--primary))',
                font: '400 12.5px/1.55 Inter,sans-serif',
              }}
            >
              {m.text}
            </div>
          </div>
        ))}
        {typing && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
            <span style={{ flex: 'none', marginTop: 2 }}><DiamondMascot size={20} /></span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '11px 14px', borderRadius: 12, borderTopLeftRadius: 4, background: 'hsl(var(--tint))' }}>
              <span style={{ display: 'flex', gap: 4 }}>
                {[0, 1, 2].map((i) => (
                  <span key={i} style={{ width: 5, height: 5, borderRadius: '50%', background: 'hsl(var(--primary) / 0.7)', animation: `workstationJivaTypingDot 1.1s ${i * 0.15}s ease-in-out infinite` }} />
                ))}
              </span>
              <span style={{ font: '500 11px/1 Inter,sans-serif', color: 'hsl(var(--primary) / 0.7)' }}>{thinkingStep}</span>
            </div>
          </div>
        )}
      </div>

      {messages.length < 2 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, padding: '0 16px 10px', flex: 'none' }}>
          {suggestions.map((s) => (
            <span
              key={s}
              onClick={() => setDraft(s)}
              className={`${motion.pressable} ${motion.btnSecondary}`}
              style={{ padding: '6px 11px', borderRadius: 999, border: '1px solid hsl(var(--primary) / 0.14)', font: '500 11px/1 Inter,sans-serif', color: 'hsl(var(--primary))', cursor: 'pointer', background: 'hsl(var(--tint))' }}
            >
              {s}
            </span>
          ))}
        </div>
      )}

      <div style={{ padding: '12px 14px', borderTop: '1px solid hsl(var(--muted))', display: 'flex', alignItems: 'center', gap: 8, flex: 'none' }}>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') send(); }}
          placeholder="Ask about this task…"
          className={motion.focusRing}
          style={{ flex: 1, minWidth: 0, padding: '10px 12px', border: '1px solid hsl(var(--border))', borderRadius: 8, font: '400 12.5px/1 Inter,sans-serif', color: 'hsl(var(--text-body))', outline: 'none' }}
        />
        <span
          onClick={send}
          className={draft.trim() ? `${motion.pressable} ${motion.btnPrimary}` : motion.pressable}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 36, height: 36, borderRadius: 8, background: draft.trim() ? 'hsl(var(--primary))' : 'hsl(var(--primary) / 0.14)', flex: 'none', cursor: draft.trim() ? 'pointer' : 'default' }}
        >
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none"><path d="M1.5 8h13M9.5 3l5 5-5 5" stroke={draft.trim() ? 'hsl(var(--card))' : 'hsl(var(--primary) / 0.32)'} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </span>
      </div>
      <style>{`@keyframes workstationJivaTypingDot { 0%, 60%, 100% { opacity: .35; transform: translateY(0); } 30% { opacity: 1; transform: translateY(-2px); } }`}</style>
    </div>
  );
}

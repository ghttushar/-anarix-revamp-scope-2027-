import { useState } from 'react';
import type { PrototypeAlert } from '@legacy/constants/signals/prototype-data';
import type { ActionType } from '@legacy/constants/signals/action-types.constants';
import { BackArrowIcon, CloseIcon, AiDraftBadge } from './icons';
import scrollStyles from './alerts-scroll.module.scss';
import motion from './motion.module.scss';
import { Button } from '@/components/ui/button';

interface Props {
  alert: PrototypeAlert;
  actionType: ActionType;
  /** 'inline' fills its parent with no backdrop (used in the Normal detail panel — no popups there).
   *  'overlay' is a centered floating box confined to its positioned ancestor (used in Speed Mode's arena). */
  variant?: 'inline' | 'overlay';
  onClose: () => void;
  onSend: (payload: { to: string[]; cc: string[]; bcc: string[]; subject: string; body: string }) => void;
}

function contactFor(account: string): string {
  const handle = account.toLowerCase().replace(/[^a-z0-9]+/g, '.');
  return `${account} team <contact@${handle.replace(/\.+$/, '')}.com>`;
}

function draftSubject(alert: PrototypeAlert, actionType: ActionType): string {
  if (actionType.id === 'resend-followup-email') return `Following up: ${alert.title}`;
  if (actionType.id === 'deliver-creative-assets') return `Creative assets — ${alert.title}`;
  if (actionType.id === 'prepare-presentation-deck') return `Deck for your review — ${alert.title}`;
  return `${alert.account}: ${alert.title}`;
}

function draftBody(alert: PrototypeAlert, actionType: ActionType): string {
  return `Hi ${alert.account} team,\n\n${alert.subheader}\n\n${alert.why}\n\n${alert.root ? `To prevent this recurring: ${alert.root}\n\n` : ''}Recommended next step: ${actionType.label.toLowerCase()}.\n\nHappy to walk through this on a call if useful.\n\nBest,\nJiva (on behalf of the Anarix team)`;
}

function TagInput({ label, values, onChange, placeholder }: { label: string; values: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  const [draft, setDraft] = useState('');
  const commit = () => {
    const v = draft.trim();
    if (v) onChange([...values, v]);
    setDraft('');
  };
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '9px 20px', borderBottom: '1px solid hsl(var(--muted))' }}>
      <span style={{ flex: 'none', width: 40, marginTop: 4, font: '500 12px/1 Noto Sans,sans-serif', color: 'hsl(var(--text-faint))' }}>{label}</span>
      <div style={{ flex: 1, display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
        {values.map((v, i) => (
          <span key={i} style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '4px 8px', borderRadius: 5, background: 'hsl(var(--muted))', font: '500 11px/1.4 Noto Sans,sans-serif', color: 'hsl(var(--text-body))' }}>
            {v}
            <span onClick={() => onChange(values.filter((_, idx) => idx !== i))} className={motion.pressable} style={{ display: 'flex', cursor: 'pointer' }}><CloseIcon size={9} color="hsl(var(--text-faint))" /></span>
          </span>
        ))}
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); commit(); } }}
          onBlur={commit}
          placeholder={values.length ? '' : placeholder}
          style={{ flex: 1, minWidth: 120, border: 'none', outline: 'none', font: '400 12px/1 Noto Sans,sans-serif', color: 'hsl(var(--text-body))', padding: '4px 0' }}
        />
      </div>
    </div>
  );
}

export function ComposeMail({ alert, actionType, variant = 'overlay', onClose, onSend }: Props) {
  const [to, setTo] = useState<string[]>([contactFor(alert.account)]);
  const [cc, setCc] = useState<string[]>([]);
  const [bcc, setBcc] = useState<string[]>([]);
  const [showCc, setShowCc] = useState(false);
  const [showBcc, setShowBcc] = useState(false);
  const [subject, setSubject] = useState(draftSubject(alert, actionType));
  const [body, setBody] = useState(draftBody(alert, actionType));
  const [sent, setSent] = useState(false);

  const send = () => {
    onSend({ to, cc, bcc, subject, body });
    setSent(true);
    window.setTimeout(onClose, 900);
  };

  const panel = (
    <div
      className={variant === 'overlay' ? motion.overlayIn : undefined}
      style={variant === 'inline'
      ? { flex: 1, minWidth: 0, minHeight: 0, height: '100%', background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 18, display: 'flex', flexDirection: 'column', overflow: 'hidden' }
      : { width: 640, maxHeight: 'calc(86vh / var(--ui-scale, 1))', background: 'hsl(var(--card))', borderRadius: 12, overflow: 'hidden', display: 'flex', flexDirection: 'column', boxShadow: '0 24px 60px rgba(20, 22, 33, .28)' }}
    >
      <div style={{ padding: '14px 20px', borderBottom: '1px solid hsl(var(--border))', display: 'flex', alignItems: 'center', gap: 10, flex: 'none' }}>
        {variant === 'inline' && <span onClick={onClose} className={motion.pressable} style={{ display: 'flex', cursor: 'pointer' }}><BackArrowIcon size={14} /></span>}
        <span style={{ font: '700 14px/1 Noto Sans,sans-serif', color: 'hsl(var(--foreground))' }}>New message</span>
        <AiDraftBadge label="DRAFTED BY Ann" />
        {variant === 'overlay' && <span onClick={onClose} className={motion.pressable} style={{ display: 'flex', marginLeft: 'auto', cursor: 'pointer', padding: '0 4px' }}><CloseIcon size={13} /></span>}
      </div>

      <div className={scrollStyles.sleekScroll} style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
        <TagInput label="To" values={to} onChange={setTo} placeholder="Add recipient and press Enter" />
        {(showCc || cc.length > 0) && <TagInput label="Cc" values={cc} onChange={setCc} placeholder="Add Cc and press Enter" />}
        {(showBcc || bcc.length > 0) && <TagInput label="Bcc" values={bcc} onChange={setBcc} placeholder="Add Bcc and press Enter" />}
        {(!showCc && cc.length === 0) || (!showBcc && bcc.length === 0) ? (
          <div style={{ display: 'flex', gap: 12, padding: '2px 20px 9px 70px' }}>
            {!showCc && cc.length === 0 && <span onClick={() => setShowCc(true)} className={motion.pressable} style={{ font: '600 11px/1 Noto Sans,sans-serif', color: 'hsl(var(--primary-ink, var(--primary)))', cursor: 'pointer' }} onMouseEnter={(e) => (e.currentTarget.style.textDecoration = 'underline')} onMouseLeave={(e) => (e.currentTarget.style.textDecoration = 'none')}>Add Cc</span>}
            {!showBcc && bcc.length === 0 && <span onClick={() => setShowBcc(true)} className={motion.pressable} style={{ font: '600 11px/1 Noto Sans,sans-serif', color: 'hsl(var(--primary-ink, var(--primary)))', cursor: 'pointer' }} onMouseEnter={(e) => (e.currentTarget.style.textDecoration = 'underline')} onMouseLeave={(e) => (e.currentTarget.style.textDecoration = 'none')}>Add Bcc</span>}
          </div>
        ) : null}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 20px', borderBottom: '1px solid hsl(var(--muted))' }}>
          <span style={{ flex: 'none', width: 40, font: '500 12px/1 Noto Sans,sans-serif', color: 'hsl(var(--text-faint))' }}>Subject</span>
          <input value={subject} onChange={(e) => setSubject(e.target.value)} className={motion.focusRing} style={{ flex: 1, border: 'none', outline: 'none', font: '500 12px/1.4 Noto Sans,sans-serif', color: 'hsl(var(--foreground))' }} />
        </div>
        <div style={{ padding: '14px 20px' }}>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className={motion.focusRing}
            style={{ width: '100%', minHeight: 260, border: '1px solid hsl(var(--border))', borderRadius: 8, padding: 14, font: '400 12px/1.7 Noto Sans,sans-serif', color: 'hsl(var(--text-body))', outline: 'none', resize: 'vertical' as const }}
          />
        </div>
      </div>

      <div style={{ padding: '12px 20px', borderTop: '1px solid hsl(var(--border))', display: 'flex', alignItems: 'center', gap: 9, flex: 'none' }}>
        <span
          onClick={to.length > 0 && !sent ? send : undefined}
          className={to.length && !sent ? `${motion.pressable} ${motion.btnPrimary}` : undefined}
          style={{ padding: '10px 18px', borderRadius: 7, background: sent ? 'hsl(var(--success))' : to.length ? 'hsl(var(--primary))' : 'hsl(var(--input))', color: 'hsl(var(--primary-foreground))', font: '600 12px/1 Noto Sans,sans-serif', cursor: to.length && !sent ? 'pointer' : 'default', display: 'flex', alignItems: 'center', gap: 7 }}
        >
          {sent ? (<><svg width="12" height="12" viewBox="0 0 16 16" fill="none"><path d="M3 8l3.5 3.5L13 4.5" stroke="hsl(var(--primary-foreground))" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>Sent</>) : 'Send'}
        </span>
        <Button variant="text" size="sm" onClick={onClose}>Discard</Button>
        <span style={{ marginLeft: 'auto', font: '400 10px/1 Noto Sans,sans-serif', color: 'hsl(var(--text-faint))' }}>Prototype — no message is actually delivered.</span>
      </div>
    </div>
  );

  if (variant === 'inline') return panel;

  return (
    <div className={motion.backdropIn} style={{ position: 'absolute', inset: 0, background: 'rgba(20, 22, 33, .44)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 230 }}>
      {panel}
    </div>
  );
}

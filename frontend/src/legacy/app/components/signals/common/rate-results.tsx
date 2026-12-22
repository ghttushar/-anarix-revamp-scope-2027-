import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ThumbDownIcon, ThumbUpIcon } from '../alerts/icons';
import motion from '../alerts/motion.module.scss';

/** "Rate these results" with thumbs: thumbs-down asks what was off. Sits at the right end of a detail footer. */
export function RateResults({ label = 'Rate these results', prompt = 'What was off about this recommendation?' }: { label?: string; prompt?: string }) {
  const [thumb, setThumb] = useState<'up' | 'down' | null>(null);
  const [open, setOpen] = useState(false);
  return (
    <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 9, position: 'relative' }}>
      <span style={{ font: '400 10px/1 Noto Sans,sans-serif', color: 'hsl(var(--text-faint))', whiteSpace: 'nowrap' }}>{label}</span>
      <span role="button" tabIndex={0} aria-label="Helpful" aria-pressed={thumb === 'up'} onClick={() => { setThumb('up'); setOpen(false); }} className={motion.pressable} style={{ display: 'flex', cursor: 'pointer' }}>
        <ThumbUpIcon size={15} color={thumb === 'up' ? 'hsl(var(--success))' : 'hsl(var(--text-faint))'} />
      </span>
      <span role="button" tabIndex={0} aria-label="Not helpful" aria-pressed={thumb === 'down'} onClick={() => { setThumb('down'); setOpen(true); }} className={motion.pressable} style={{ display: 'flex', cursor: 'pointer' }}>
        <ThumbDownIcon size={15} color={thumb === 'down' ? 'hsl(var(--destructive))' : 'hsl(var(--text-faint))'} />
      </span>
      {open && (
        <div className={motion.popInBottomRight} style={{ position: 'absolute', right: 0, bottom: 38, width: 280, background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 10, boxShadow: '0 12px 28px rgba(20, 22, 33, .18)', padding: 16, zIndex: 75, textAlign: 'left' }}>
          <div style={{ font: '600 13px/1.4 Noto Sans,sans-serif', color: 'hsl(var(--foreground))' }}>Help us make it better for you</div>
          <textarea placeholder={prompt} className={motion.focusRing} style={{ width: '100%', marginTop: 11, padding: '9px 11px', border: '1px solid hsl(var(--border))', borderRadius: 7, font: '400 12px/1.5 Noto Sans,sans-serif', color: 'hsl(var(--text-body))', resize: 'vertical' as const, minHeight: 64, outline: 'none' }} />
          <div style={{ display: 'flex', gap: 8, marginTop: 11 }}>
            <span onClick={() => setOpen(false)} className={motion.btnPrimary} style={{ padding: '9px 15px', borderRadius: 7, background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', font: '600 12px/1 Noto Sans,sans-serif', cursor: 'pointer' }}>Send</span>
            <Button variant="text" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </div>
      )}
    </span>
  );
}

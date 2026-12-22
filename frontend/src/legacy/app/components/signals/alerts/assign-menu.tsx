import { useMemo, useState } from 'react';
import type { AssigneeOption } from '@legacy/constants/signals/prototype-data';
import { SparkleIcon, BackArrowIcon, CloseIcon } from './icons';
import scrollStyles from './alerts-scroll.module.scss';
import motion from './motion.module.scss';
import { SearchField } from '@/components/bars';

export const DEFAULT_ASSIGNEES: AssigneeOption[] = [
  { id: 'jiva', name: 'Ann', role: 'AI' },
  { id: 'mike', name: 'Mike Torres', role: 'Ops' },
  { id: 'sarah', name: 'Sarah Kim', role: 'Marketing' },
  { id: 'self', name: 'Myself', role: 'You' },
];

export const ASSIGN_POPUP_THRESHOLD = 15;

export function initials(name: string): string {
  const clean = name.replace(/[^\p{L}\s]/gu, '').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return (parts[0][0] + (parts[1]?.[0] || '')).toUpperCase();
}

/** `vivid` is the saturated-blue treatment used for the "currently assigned" avatar on the Alerts row; the default muted tone stays for the assign lists/popups. */
export function Avatar({ name, size = 24, vivid = false }: { name: string; size?: number; vivid?: boolean }) {
  const isJiva = name.includes('Ann');
  const bg = isJiva ? 'hsl(var(--tint))' : vivid ? 'hsl(var(--primary))' : 'hsl(var(--line-2))';
  const fg = isJiva ? 'hsl(var(--primary))' : vivid ? 'hsl(var(--card))' : 'hsl(var(--muted-foreground))';
  return (
    <span
      style={{
        width: size, height: size, borderRadius: '50%', flex: 'none',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: bg,
        color: fg,
        font: `700 ${Math.round(size * 0.42)}px/1 Noto Sans,sans-serif`,
        boxShadow: vivid ? '0 0 0 1.5px hsl(var(--card))' : undefined,
      }}
    >
      {isJiva ? <SparkleIcon size={Math.round(size * 0.5)} color="hsl(var(--primary))" /> : initials(name)}
    </span>
  );
}

/** Inline searchable list — used inside an existing small dropdown panel (≤ ASSIGN_POPUP_THRESHOLD assignees). */
export function AssignDropdownList({ assignees, onSelect }: { assignees: AssigneeOption[]; onSelect: (a: AssigneeOption) => void }) {
  const [q, setQ] = useState('');
  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return assignees;
    return assignees.filter((a) => a.name.toLowerCase().includes(query) || a.role.toLowerCase().includes(query));
  }, [assignees, q]);

  return (
    <>
      <div style={{ padding: '4px 4px 8px' }} onClick={(e) => e.stopPropagation()}>
        <SearchField size="fill" autoFocus value={q} onChange={setQ} placeholder="Search people…" />
      </div>
      <div style={{ maxHeight: 200, overflowY: 'auto' }}>
        {filtered.map((a) => (
          <div
            key={a.id}
            onClick={(e) => { e.stopPropagation(); onSelect(a); }}
            style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '8px 10px', borderRadius: 6, cursor: 'pointer', transition: 'background 120ms ease-out' }}
            onMouseEnter={(e) => (e.currentTarget.style.background = 'hsl(var(--tint))')}
            onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
          >
            <Avatar name={a.name} size={20} />
            <span style={{ font: '500 12px/1 Noto Sans,sans-serif', color: 'hsl(var(--text-body))' }}>{a.name}</span>
            <span style={{ marginLeft: 'auto', font: '400 10px/1 Noto Sans,sans-serif', color: 'hsl(var(--text-faint))' }}>{a.role}</span>
          </div>
        ))}
        {filtered.length === 0 && (
          <div style={{ padding: '10px', textAlign: 'center', font: '400 11px/1.5 Noto Sans,sans-serif', color: 'hsl(var(--text-faint))' }}>No matches</div>
        )}
      </div>
    </>
  );
}

/**
 * List for large assignee counts (> ASSIGN_POPUP_THRESHOLD).
 * 'inline' fills its parent with no backdrop (Normal detail panel — no popups there).
 * 'overlay' is a centered floating box confined to its positioned ancestor (list-panel row menu, Speed Mode).
 */
export function AssignPopupModal({ assignees, variant = 'overlay', onSelect, onClose }: { assignees: AssigneeOption[]; variant?: 'inline' | 'overlay'; onSelect: (a: AssigneeOption) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return assignees;
    return assignees.filter((a) => a.name.toLowerCase().includes(query) || a.role.toLowerCase().includes(query));
  }, [assignees, q]);

  const panel = (
    <div
      className={variant === 'overlay' ? motion.overlayIn : undefined}
      style={variant === 'inline'
        ? { flex: 1, minWidth: 0, minHeight: 0, height: '100%', background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 18, display: 'flex', flexDirection: 'column', overflow: 'hidden' }
        : { width: 480, maxHeight: 'calc(78vh / var(--ui-scale, 1))', background: 'hsl(var(--card))', borderRadius: 12, overflow: 'hidden', display: 'flex', flexDirection: 'column', boxShadow: '0 24px 60px rgba(20, 22, 33, .28)' }}
      onClick={(e) => e.stopPropagation()}
    >
      <div style={{ padding: '16px 20px', borderBottom: '1px solid hsl(var(--border))', flex: 'none' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {variant === 'inline' && <span onClick={onClose} className={motion.pressable} style={{ display: 'flex', cursor: 'pointer' }}><BackArrowIcon size={14} /></span>}
          <span style={{ font: '700 15px/1 Noto Sans,sans-serif', color: 'hsl(var(--foreground))' }}>Assign to</span>
          <span style={{ font: '400 12px/1 Noto Sans,sans-serif', color: 'hsl(var(--muted-foreground))' }}>{assignees.length} people</span>
          {variant === 'overlay' && <span onClick={onClose} className={motion.pressable} style={{ display: 'flex', marginLeft: 'auto', cursor: 'pointer', padding: '0 4px' }}><CloseIcon size={13} /></span>}
        </div>
        <SearchField size="fill" className="mt-3" autoFocus value={q} onChange={setQ} placeholder="Search people or role…" />
      </div>
      <div className={scrollStyles.sleekScroll} style={{ overflowY: 'auto', flex: 1, minHeight: 0, padding: '8px' }}>
        {filtered.map((a) => (
          <div
            key={a.id}
            onClick={() => onSelect(a)}
            style={{ display: 'flex', alignItems: 'center', gap: 11, padding: '10px 12px', borderRadius: 8, cursor: 'pointer', transition: 'background 120ms ease-out' }}
            onMouseEnter={(e) => (e.currentTarget.style.background = 'hsl(var(--tint))')}
            onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
          >
            <Avatar name={a.name} size={30} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ font: '600 12.5px/1.3 Noto Sans,sans-serif', color: 'hsl(var(--foreground))' }}>{a.name}</div>
              <div style={{ font: '400 11px/1.4 Noto Sans,sans-serif', color: 'hsl(var(--muted-foreground))' }}>{a.role}</div>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <div style={{ padding: '30px 20px', textAlign: 'center', font: '400 12px/1.6 Noto Sans,sans-serif', color: 'hsl(var(--muted-foreground))' }}>No one matches “{q}”.</div>
        )}
      </div>
    </div>
  );

  if (variant === 'inline') return panel;

  return (
    <div className={motion.backdropIn} style={{ position: 'absolute', inset: 0, background: 'rgba(20, 22, 33, .44)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 240 }} onClick={onClose}>
      {panel}
    </div>
  );
}

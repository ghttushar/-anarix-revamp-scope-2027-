import { ChevronDownIcon } from '../alerts/icons';
import motion from '../alerts/motion.module.scss';

/**
 * A group header in a Signals-style list (Alerts' Today / Yesterday, Creative Lab's stages): an uppercase label and a
 * count. With `onToggle` it collapses the rows under it, wrapped in `ListGroupBody`.
 */
export function ListGroupHeader({ label, count, noun, collapsed, onToggle }: {
  label: string;
  count: number;
  /** Singular noun for the count ("alert" → "3 alerts"). */
  noun: string;
  collapsed?: boolean;
  onToggle?: () => void;
}) {
  const toggles = Boolean(onToggle);
  return (
    <div
      onClick={onToggle}
      role={toggles ? 'button' : undefined}
      tabIndex={toggles ? 0 : undefined}
      aria-expanded={toggles ? !collapsed : undefined}
      onKeyDown={toggles ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggle?.(); } } : undefined}
      className={toggles ? motion.rowHover : undefined}
      style={{ padding: '9px 16px', background: 'hsl(var(--muted) / 0.5)', borderBottom: '1px solid hsl(var(--muted))', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: toggles ? 'pointer' : undefined }}
    >
      <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        {toggles && (
          <span style={{ display: 'flex', transform: collapsed ? 'rotate(-90deg)' : 'none', transition: 'transform 160ms ease-out' }}>
            <ChevronDownIcon size={9} />
          </span>
        )}
        <span style={{ font: '600 10px/1 Noto Sans,sans-serif', letterSpacing: '0.1em', textTransform: 'uppercase' as const, color: 'hsl(var(--muted-foreground))' }}>{label}</span>
      </span>
      <span style={{ font: '400 10px/1 Noto Sans,sans-serif', color: 'hsl(var(--muted-foreground))' }}>{count} {noun}{count === 1 ? '' : 's'}</span>
    </div>
  );
}

/** The rows under a collapsible `ListGroupHeader`, folding with the same accordion motion as Alerts. */
export function ListGroupBody({ collapsed, children }: { collapsed?: boolean; children: React.ReactNode }) {
  return (
    <div className={`${motion.accordionRow} ${!collapsed ? motion.accordionRowOpen : ''}`}>
      <div>{children}</div>
    </div>
  );
}

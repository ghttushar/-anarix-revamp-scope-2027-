import type { ReactNode } from 'react';
import styles from '../../pages/signals-page/signals-page.module.scss';

/**
 * The Signals page frame for a list + detail page outside Signals (Creative Lab): the same padding, the page level
 * metric bar with the same gap under it, then full-height columns 16px apart, so list and detail cards line up with
 * Alerts exactly. Mount it the way Signals does: AppLayout fullBleed → relative h-full → absolute inset-0 →
 * LegacyPage fill themed.
 */
export function SplitPage({ bar, tabs, children }: { bar?: ReactNode; /** A tab row under the bar (COGS). */ tabs?: ReactNode; children: ReactNode }) {
  return (
    <div className={styles.signalsPage}>
      {bar && <div className={`np-app ${styles.bar}`}>{bar}</div>}
      {tabs && <div className="np-app" style={{ flexShrink: 0, marginBottom: 16, marginTop: -8 }}>{tabs}</div>}
      <div style={{ display: 'flex', gap: 16, flex: 1, minHeight: 0 }}>{children}</div>
    </div>
  );
}

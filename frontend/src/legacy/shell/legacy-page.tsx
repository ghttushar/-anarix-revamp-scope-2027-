import type { ReactNode } from 'react';
import { Provider } from 'react-redux';
import '@legacy/scope.css';
import { LegacyToastBridge } from './legacy-toast-bridge';
import { legacyStore } from '@legacy/redux/store';
import { LegacyMuiTheme } from './legacy-mui-theme';
import { LegacySubHeader, LegacySubHeaderProvider } from './legacy-sub-header';

/**
 * The frame a page ported from anarix-ui renders in: anarix-ui's page header strip (when the page had one) above the
 * page, inside the `.np-scope` that recreates anarix-ui's global type and sizing. Mirrors anarix-ui's desktop view,
 * where the toast queue, the header strip and the page sit stacked in the main column. Pages that use anarix-ui's
 * Redux state (Logs) get the small local store in legacy/redux.
 */
export function LegacyPage({
  children,
  subHeader = true,
  fill = false,
  themed = false,
}: {
  children: ReactNode;
  subHeader?: boolean;
  /** Exactly fill the parent's height (for pages sized with height: 100%). */
  fill?: boolean;
  /** The page's colours are theme tokens (Glance, Signals), so its frame follows light/dark too. Pages still on
   *  anarix-ui's fixed light colours leave this off and stay light. */
  themed?: boolean;
}) {
  return (
    <Provider store={legacyStore}>
      <LegacyMuiTheme themed={themed}>
        <LegacySubHeaderProvider>
          <div className={themed ? "np-scope np-page np-themed" : "np-scope np-page"} style={fill ? { height: '100%' } : undefined}>
            <LegacyToastBridge />
            {subHeader && <LegacySubHeader />}
            <div style={{ width: '100%', display: 'block', ...(fill ? { height: '100%' } : null) }}>{children}</div>
          </div>
        </LegacySubHeaderProvider>
      </LegacyMuiTheme>
    </Provider>
  );
}

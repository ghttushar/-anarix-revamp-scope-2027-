import { useEffect, useRef, useSyncExternalStore } from 'react';
import { Provider } from 'react-redux';
import '@legacy/scope.css';
import NotificationDrawer from '@legacy/app/components/notifications/notification-drawer';
import useModalLock from '@legacy/app/components/notifications/use-modal-lock';
import { INCOMING_INTERVAL_MS } from '@legacy/constants/notifications/notifications.constants';
import { SIMULATED_NOTIFICATIONS } from '@legacy/constants/notifications/notifications-mock';
import { legacyStore } from '@legacy/redux/store';
import { addNotification, seedNotification, setNotificationPreview } from '@legacy/redux/slices/notifications/notification-center.slice';
import type { INotificationItem } from '@legacy/interfaces/notifications/notification.interface';
import { WHATS_NEW, type WhatsNewItem } from '@/components/whats-new/WhatsNew';
import { LegacyMuiTheme } from './legacy-mui-theme';
import { useSpecimen } from '@/components/design-system/specimen-context';

/**
 * anarix-ui's notification centre (its drawer and notifications), opened from this app's action island instead of
 * anarix-ui's header bell. The drawer keeps its anarix-ui design and renders in the scoped portal root.
 */

const selectItems = () => legacyStore.getState().notificationCenter.items;
const selectPreview = () => legacyStore.getState().notificationCenter.preview;

/** Unread notifications, for the island's badge. Like the bell, the Empty preview shows none. */
export function useLegacyUnreadNotifications(): number {
  const items = useSyncExternalStore(legacyStore.subscribe, selectItems);
  const preview = useSyncExternalStore(legacyStore.subscribe, selectPreview);
  return preview === 'empty' ? 0 : items.filter((n) => !n.read).length;
}

/**
 * While the drawer's Incoming preview is on, a new notification arrives every few seconds (anarix-ui ran this from its
 * header bell).
 */
function useIncomingArrivals(on: boolean) {
  const preview = useSyncExternalStore(legacyStore.subscribe, selectPreview);
  const next = useRef(0);
  useEffect(() => {
    if (preview !== 'incoming' || !on) return undefined;
    const push = () => {
      const template = SIMULATED_NOTIFICATIONS[next.current % SIMULATED_NOTIFICATIONS.length];
      next.current += 1;
      const createdAt = Date.now();
      legacyStore.dispatch(addNotification({ ...template, id: `live-${createdAt}`, createdAt, read: false }));
    };
    push();
    const interval = window.setInterval(push, INCOMING_INTERVAL_MS);
    return () => window.clearInterval(interval);
  }, [preview, on]);
}

/** The notification drawer. While it is open the page behind it can't scroll or be clicked, as in anarix-ui. */
export function LegacyNotificationsDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const sample = !!useSpecimen(); // shown in place on the design system page: nothing behind it is frozen
  useModalLock(open && !sample);
  useIncomingArrivals(!sample);
  return (
    <Provider store={legacyStore}>
      <LegacyMuiTheme>
        <NotificationDrawer open={open} onClose={onClose} />
      </LegacyMuiTheme>
    </Provider>
  );
}

const selectArrival = () => legacyStore.getState().notificationCenter.lastArrival;

/** The newest arrival (id + time) and its notification, for the island's incoming-notification toast. */
export function useLegacyNotificationArrival() {
  const arrival = useSyncExternalStore(legacyStore.subscribe, selectArrival);
  const items = useSyncExternalStore(legacyStore.subscribe, selectItems);
  const item = arrival ? items.find((n) => n.id === arrival.id) ?? null : null;
  return { arrival, item };
}

/**
 * So the arrival can be seen without the drawer's Incoming preview: one sample notification lands a few seconds after
 * the app first opens in a session.
 */
export function useDemoNotificationArrival(delayMs = 8000) {
  const sample = !!useSpecimen();
  useEffect(() => {
    if (sample) return undefined;
    try {
      if (sessionStorage.getItem("anx-demo-arrival")) return undefined;
    } catch {
      /* storage blocked: still show it once per load */
    }
    const t = window.setTimeout(() => {
      try {
        sessionStorage.setItem("anx-demo-arrival", "1");
      } catch {
        /* ignore */
      }
      const template = SIMULATED_NOTIFICATIONS[0];
      const createdAt = Date.now();
      legacyStore.dispatch(addNotification({ ...template, id: `live-${createdAt}`, createdAt, read: false }));
    }, delayMs);
    return () => window.clearTimeout(t);
  }, [delayMs, sample]);
}

const whatsNewNotification = (w: WhatsNewItem, createdAt: number): INotificationItem => ({
  id: `wn-${w.key}`,
  category: 'whatsnew',
  tone: 'info',
  title: w.title,
  preview: w.body,
  cta: { label: w.cta, path: w.path },
  whatsNew: w.key,
  createdAt,
  read: false,
});

/**
 * What's new announcements arrive as push notifications: the first time the app opens in a session each one lands a
 * few seconds apart (toast out of the bell, unread badge). Later page loads in the session put them back quietly, so
 * they stay in the list without popping up again.
 */
let whatsNewStarted = false;
export function useWhatsNewArrivals(firstDelayMs = 3000, gapMs = 9000) {
  const sample = !!useSpecimen();
  useEffect(() => {
    if (sample) return;
    // Once per page load: the island remounts on page changes, and a removed announcement mustn't come back.
    if (whatsNewStarted) return;
    whatsNewStarted = true;
    let pushed = false;
    try {
      pushed = Boolean(sessionStorage.getItem('anx-whats-new-pushed'));
      sessionStorage.setItem('anx-whats-new-pushed', '1');
    } catch {
      /* storage blocked: push them */
    }
    if (pushed) {
      const now = Date.now();
      WHATS_NEW.forEach((w, i) => legacyStore.dispatch(seedNotification(whatsNewNotification(w, now - (i + 1) * 60_000))));
      return;
    }
    WHATS_NEW.forEach((w, i) =>
      window.setTimeout(() => legacyStore.dispatch(addNotification(whatsNewNotification(w, Date.now()))), firstDelayMs + i * gapMs)
    );
  }, [firstDelayMs, gapMs, sample]);
}

/* ---- Developer mock controls (Preferences › Developer) ---- */

export type NotificationPreview = 'empty' | 'normal' | 'incoming';

/** What the notification centre shows: nothing, the real list, or notifications that keep arriving. */
export function useNotificationPreview(): NotificationPreview {
  return useSyncExternalStore(legacyStore.subscribe, selectPreview) as NotificationPreview;
}
export function setNotificationPreviewMode(mode: NotificationPreview) {
  legacyStore.dispatch(setNotificationPreview(mode));
}
let pushed = 0;
/** One sample notification arrives now (it comes out of the bell as a notification toast). */
export function pushMockNotification() {
  const template = SIMULATED_NOTIFICATIONS[pushed % SIMULATED_NOTIFICATIONS.length];
  pushed += 1;
  const createdAt = Date.now();
  if (legacyStore.getState().notificationCenter.preview === 'empty') legacyStore.dispatch(setNotificationPreview('normal'));
  legacyStore.dispatch(addNotification({ ...template, id: `live-${createdAt}`, createdAt, read: false }));
}

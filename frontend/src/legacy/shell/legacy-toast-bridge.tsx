import { useEffect } from 'react';
import { toast } from '@/lib/toast';
import { useAppDispatch, useAppSelector } from '@legacy/redux/hooks';
import { resetToastMessage, selectToastMessages } from '@legacy/redux/slices/notifications/toast-message.slice';
import { TOAST_MESSAGE_TYPES } from '@legacy/enums/toast.enums';

/**
 * Pages ported from anarix-ui still dispatch their Redux toast messages; instead of anarix-ui's own toast queue
 * (a second look in a second place), each message is handed to the app's one toast system and cleared from the store.
 */
export function LegacyToastBridge() {
  const messages = useAppSelector(selectToastMessages);
  const dispatch = useAppDispatch();
  useEffect(() => {
    if (!messages.length) return;
    messages.forEach((m) => {
      const opts = {
        description: m.description || undefined,
        duration: m.autoClear === false ? Infinity : undefined,
        icon: m.customIcon,
      };
      if (m.type === TOAST_MESSAGE_TYPES.SUCCESS) toast.success(m.title, opts);
      else if (m.type === TOAST_MESSAGE_TYPES.ERROR) toast.error(m.title, opts);
      else if (m.type === TOAST_MESSAGE_TYPES.WARNING) toast.warning(m.title, opts);
      else toast.info(m.title, opts);
    });
    dispatch(resetToastMessage());
  }, [messages, dispatch]);
  return null;
}

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AnxBell } from "@/components/icons";
import { RollingNumber } from "@/components/motion/RollingNumber";
import { cn } from "@/lib/utils";
import { NOTIFICATION_PEEK_MS } from "@legacy/constants/notifications/notifications.constants";
import { useDemoNotificationArrival, useLegacyNotificationArrival, useWhatsNewArrivals } from "@legacy/shell/notifications-bridge";
import { toast } from "@/lib/toast";
import { WhatsNewStage } from "@/components/whats-new/WhatsNew";
import { useSpecimen } from "@/components/design-system/specimen-context";

interface Props {
  unread: number;
  open: boolean;
  onToggle: () => void;
  onOpen: () => void;
  showLabel?: boolean;
}

/**
 * The action island's notification button, with anarix-ui's incoming-notification animation: when one arrives the bell
 * shakes and sends out a glow and two ripples, the badge pops (with a ring) and its count rolls, and the notification
 * comes out of the bell as a liquid toast (the app's one toast system). Clicking it opens the drawer; opening the
 * drawer closes it.
 */
export function IslandBell({ unread, open, onToggle, onOpen, showLabel }: Props) {
  const reduce = useReducedMotion();
  const sample = !!useSpecimen();
  const { arrival, item } = useLegacyNotificationArrival();
  useDemoNotificationArrival();
  useWhatsNewArrivals();
  const btnRef = useRef<HTMLButtonElement>(null);
  const [ring, setRing] = useState(0);
  const [announce, setAnnounce] = useState("");
  const toastId = useRef<string | null>(null);

  // Only a fresh arrival counts, so remounting on another page doesn't replay it.
  useEffect(() => {
    if (sample || !arrival || Date.now() - arrival.at > 2500) return;
    setRing((r) => r + 1);
    if (item && !open) {
      setAnnounce(`New notification: ${item.title}`);
      toastId.current = `notif-${item.id}`;
      // A What's new announcement comes out of the bell with its graphic, and stays up a little longer to be seen.
      toast.notify(item.title, {
        id: toastId.current,
        description: item.preview,
        media: item.whatsNew ? <WhatsNewStage item={item.whatsNew} badge className="h-[76px]" /> : undefined,
        duration: NOTIFICATION_PEEK_MS + (item.whatsNew ? 3200 : 1200),
        onClick: onOpen,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrival?.at]);
  // opening the drawer takes the notification toast back into the island
  useEffect(() => {
    if (open && toastId.current) {
      toast.dismiss(toastId.current);
      toastId.current = null;
    }
  }, [open]);


  const animated = ring > 0 && !reduce;
  const badge = unread > 9 ? "9+" : unread;

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={onToggle}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        className={cn(
          "relative inline-flex h-8 items-center justify-center gap-1.5 rounded-full text-foreground transition-colors hover:bg-hover",
          showLabel ? "px-2.5" : "px-1.5"
        )}
        data-island-bell
        data-glide-tip="Notifications"
      >
        {animated && (
          <motion.span
            key={`glow-${ring}`}
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-full bg-primary/15"
            initial={{ opacity: 1 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 1.4, ease: "easeOut" }}
          />
        )}
        {animated &&
          [0, 0.2].map((delay) => (
            <motion.span
              key={`ripple-${ring}-${delay}`}
              aria-hidden
              className="pointer-events-none absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border border-primary/50"
              initial={{ opacity: 0.55, scale: 1 }}
              animate={{ opacity: 0, scale: 2.6 }}
              transition={{ duration: 1.1, delay, ease: "easeOut" }}
            />
          ))}
        <motion.span
          key={`bell-${ring}`}
          className="relative inline-flex"
          initial={{ rotate: 0, scale: 1 }}
          animate={animated ? { rotate: [0, -24, 20, -16, 12, -8, 4, 0], scale: [1, 1.22, 1.22, 1.14, 1.08, 1.04, 1] } : { rotate: 0, scale: 1 }}
          transition={{ duration: 1, ease: "easeOut" }}
          style={{ transformOrigin: "50% 10%" }}
        >
          <AnxBell className="h-[22px] w-[22px]" />
        </motion.span>
        {showLabel && <span className="text-xs whitespace-nowrap">Notifications</span>}
        <AnimatePresence>
          {unread > 0 && (
            <motion.span
              key="badge"
              aria-hidden
              className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-2xs font-bold leading-none text-destructive-foreground"
              initial={reduce ? false : { scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={reduce ? { opacity: 0 } : { scale: 0.4, opacity: 0 }}
              transition={{ type: "spring", stiffness: 520, damping: 22 }}
            >
              {animated && (
                <motion.span
                  key={`badge-ring-${ring}`}
                  className="absolute inset-0 rounded-full border-2 border-destructive"
                  initial={{ opacity: 0.7, scale: 1 }}
                  animate={{ opacity: 0, scale: 2.2 }}
                  transition={{ duration: 0.9, ease: "easeOut" }}
                />
              )}
              <motion.span
                key={`n-${ring}`}
                className="inline-block"
                initial={animated ? { scale: 1.8 } : false}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 460, damping: 12 }}
              >
                <RollingNumber value={badge} />
              </motion.span>
            </motion.span>
          )}
        </AnimatePresence>
      </button>


      <span className="sr-only" role="status" aria-live="polite">
        {announce}
      </span>
    </>
  );
}

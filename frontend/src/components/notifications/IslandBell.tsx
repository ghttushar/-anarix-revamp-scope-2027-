import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AnxBell } from "@/components/icons";
import { RollingNumber } from "@/components/motion/RollingNumber";
import { cn } from "@/lib/utils";
import { NOTIFICATION_PEEK_MS } from "@legacy/constants/notifications/notifications.constants";
import { useDemoNotificationArrival, useLegacyNotificationArrival } from "@legacy/shell/notifications-bridge";

const TOAST_W = 300;
/** The toast's left edge: centred on the bell, but never off-screen. */
const toastLeft = (x: number) => Math.min(Math.max(8, x - TOAST_W / 2), window.innerWidth - TOAST_W - 8);

interface Props {
  unread: number;
  open: boolean;
  onToggle: () => void;
  onOpen: () => void;
  showLabel?: boolean;
}

/**
 * The action island's notification button, with anarix-ui's incoming-notification animation: when one arrives the bell
 * shakes and sends out a glow and two ripples, the badge pops (with a ring) and its count rolls, and a toast springs up
 * right above the bell naming the notification. Clicking the toast opens the drawer; opening the drawer hides it.
 */
export function IslandBell({ unread, open, onToggle, onOpen, showLabel }: Props) {
  const reduce = useReducedMotion();
  const { arrival, item } = useLegacyNotificationArrival();
  useDemoNotificationArrival();
  const btnRef = useRef<HTMLButtonElement>(null);
  const [ring, setRing] = useState(0);
  const [peek, setPeek] = useState<{ id: string; title: string; preview: string } | null>(null);
  const [announce, setAnnounce] = useState("");
  const [anchor, setAnchor] = useState<{ x: number; y: number } | null>(null);
  const timer = useRef<number>();

  // Only a fresh arrival counts, so remounting on another page doesn't replay it.
  useEffect(() => {
    if (!arrival || Date.now() - arrival.at > 2500) return;
    setRing((r) => r + 1);
    if (item) {
      setPeek({ id: item.id, title: item.title, preview: item.preview });
      setAnnounce(`New notification: ${item.title}`);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setPeek(null), NOTIFICATION_PEEK_MS + 1200);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrival?.at]);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (open) setPeek(null);
  }, [open]);

  // The toast sits right above the bell, and follows it when the island is dragged.
  useEffect(() => {
    if (!peek) return;
    let raf = 0;
    const track = () => {
      const r = btnRef.current?.getBoundingClientRect();
      // sit above the island's outline, centred on the bell
      const top = btnRef.current?.closest("[data-island]")?.getBoundingClientRect().top ?? r?.top;
      if (r && top !== undefined) {
        const x = r.left + r.width / 2;
        setAnchor((a) => (a && Math.abs(a.x - x) < 0.5 && Math.abs(a.y - top) < 0.5 ? a : { x, y: top }));
      }
      raf = requestAnimationFrame(track);
    };
    track();
    return () => cancelAnimationFrame(raf);
  }, [peek]);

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
          showLabel ? "px-3" : "px-2"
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
              className="pointer-events-none absolute left-1/2 top-1/2 h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border border-primary/50"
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
          <AnxBell className="h-3.5 w-3.5" />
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

      {createPortal(
        <AnimatePresence>
          {peek && !open && anchor && (
            <motion.button
              key={peek.id}
              type="button"
              onClick={() => {
                setPeek(null);
                onOpen();
              }}
              aria-label={`Open notifications: ${peek.title}`}
              className="fixed z-[60] w-[300px] rounded-xl border border-border bg-card px-3.5 py-2.5 text-left shadow-[0_18px_40px_-18px_rgb(16_20_40/0.45)]"
              // positioned by left/bottom (not transforms, which the spring owns), kept inside the window
              style={{ left: toastLeft(anchor.x), bottom: window.innerHeight - anchor.y + 12, transformOrigin: `${anchor.x - toastLeft(anchor.x)}px 100%` }}
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 420, damping: 26 }}
              data-island-toast
            >
              <span className="flex items-center gap-2">
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="absolute inset-0 animate-ping rounded-full bg-primary/50" />
                  <span className="relative h-2 w-2 rounded-full bg-primary" />
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{peek.title}</span>
                <span className="shrink-0 text-2xs text-muted-foreground">just now</span>
              </span>
              <span className="mt-0.5 block truncate pl-4 text-xs text-muted-foreground">{peek.preview}</span>
              {/* caret pointing at the bell */}
              <span aria-hidden className="absolute -bottom-[6px] h-3 w-3 -translate-x-1/2 rotate-45 border-b border-r border-border bg-card" style={{ left: anchor.x - toastLeft(anchor.x) }} />
            </motion.button>
          )}
        </AnimatePresence>,
        document.body
      )}

      <span className="sr-only" role="status" aria-live="polite">
        {announce}
      </span>
    </>
  );
}

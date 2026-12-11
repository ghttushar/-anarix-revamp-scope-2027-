import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "framer-motion";
import { Check, Gamepad2, Loader2, Timer, Wrench } from "lucide-react";
import { AanMascot } from "@/components/aan/AanMascot";
import { EASE } from "@/lib/motion";
import { AanSays } from "./AanSays";
import { Ink, StatePill, StateStage } from "./parts";
import { TicTacToe, TALK } from "./TicTacToe";

const INVITE = "Psst. While the bolts tighten… wanna hang out before we get busy? I'm suspiciously good at tic-tac-toe.";

/** A mock countdown: starts at 12 minutes and ticks down, then just says "any second now". */
function useCountdown(from = 12 * 60) {
  const [left, setLeft] = useState(from);
  useEffect(() => {
    const id = window.setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(id);
  }, []);
  if (left === 0) return "Any second now";
  return `Back in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
}

function Sparks() {
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <>
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          aria-hidden
          className="absolute right-0 top-1 h-1 w-1 rounded-full bg-highlight"
          animate={{ x: [0, 8 + i * 6, 14 + i * 8], y: [0, -10 - i * 4, -2 + i * 6], opacity: [0, 1, 0], scale: [0.6, 1.2, 0.4] }}
          transition={{ duration: 0.9, repeat: Infinity, repeatDelay: 1.2, delay: i * 0.12, ease: "easeOut" }}
        />
      ))}
    </>
  );
}

/** Aan's invite: a message first, the game only if you say yes. */
function HangOut() {
  const [phase, setPhase] = useState<"wait" | "invite" | "later" | "play">("wait");
  const [line, setLine] = useState(TALK.start[0]);
  const onLine = useCallback((l: string) => setLine(l), []);
  useEffect(() => {
    if (phase !== "wait") return;
    const t = window.setTimeout(() => setPhase("invite"), 1200);
    return () => window.clearTimeout(t);
  }, [phase]);

  return (
    <LayoutGroup>
      <motion.div layout className="flex min-h-[96px] w-full max-w-sm flex-col items-center gap-4">
        <AnimatePresence mode="popLayout" initial={false}>
          {phase === "invite" && (
            <motion.div key="invite" layout exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: 0.2 }} className="w-full">
              <AanSays
                text={INVITE}
                actions={
                  <>
                    <button
                      type="button"
                      onClick={() => setPhase("play")}
                      className="inline-flex h-7 items-center gap-1.5 rounded-full bg-primary px-3 text-2xs font-medium text-primary-foreground hover:bg-primary/90"
                    >
                      <Gamepad2 className="h-3.5 w-3.5" /> Let's play
                    </button>
                    <button
                      type="button"
                      onClick={() => setPhase("later")}
                      className="inline-flex h-7 items-center rounded-full px-3 text-2xs font-medium text-muted-foreground hover:bg-hover hover:text-foreground"
                    >
                      Maybe later
                    </button>
                  </>
                }
              />
            </motion.div>
          )}
          {phase === "later" && (
            <motion.button
              key="later"
              layout
              type="button"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25, ease: EASE }}
              onClick={() => setPhase("play")}
              className="inline-flex h-8 items-center gap-2 rounded-full border border-border bg-card/90 pl-1.5 pr-3 text-2xs text-muted-foreground shadow-sm backdrop-blur hover:border-primary/40 hover:text-foreground"
            >
              <AanMascot state="idle" size={20} />
              Changed your mind? <span className="font-medium text-primary-text">Play</span>
            </motion.button>
          )}
          {phase === "play" && (
            <motion.div
              key="play"
              layout
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: EASE }}
              className="flex w-full flex-col items-center gap-3"
            >
              <AanSays text={line} size="sm" className="w-full max-w-[300px]" />
              <TicTacToe onLine={onLine} />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </LayoutGroup>
  );
}

/**
 * Maintenance: every page is reachable, none of it is usable. Each page shows this instead: a light apology, a status
 * line, and an invite from Aan to hang out (tic-tac-toe) while the work finishes.
 */
export function MaintenanceStage({ variant = "takeover" }: { variant?: "card" | "takeover" }) {
  const reduce = useReducedMotion();
  const countdown = useCountdown();
  return (
    <StateStage
      variant={variant}
      dots="coral"
      field="hazard"
      pill={<StatePill tone="coral">Tune-up in progress</StatePill>}
      hero={
        <div className="relative">
          <AanMascot state="idle" size={60} />
          <motion.span
            aria-hidden
            className="absolute -right-5 -top-1 flex h-8 w-8 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-sm"
            animate={reduce ? undefined : { rotate: [-16, 16, -16] }}
            transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
          >
            <Wrench className="h-4 w-4" />
            <Sparks />
          </motion.span>
        </div>
      }
      title={<>Sorry — we're tightening a few <Ink>bolts</Ink>.</>}
      body="Totally our fault, totally temporary. Your data is safe and sound, and everything's right where you left it."
      footnote="Pages are paused for a moment. Nothing you've saved is going anywhere."
    >
      <div className="flex flex-wrap items-center justify-center gap-1.5 text-2xs">
        <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-primary-text">
          <Check className="h-3 w-3" /> Database
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2 py-0.5 text-foreground">
          <Loader2 className="h-3 w-3 animate-spin text-highlight" /> Search tuning
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2 py-0.5 tabular-nums text-muted-foreground">
          <Timer className="h-3 w-3" /> {countdown}
        </span>
      </div>
      <div className="mt-6 flex w-full justify-center">
        <HangOut />
      </div>
    </StateStage>
  );
}

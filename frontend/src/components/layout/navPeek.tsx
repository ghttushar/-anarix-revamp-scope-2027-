import { useCallback, useEffect, useRef, useState } from "react";
import { AnxPin, AnxPinSolid } from "@/components/icons";
import { cn } from "@/lib/utils";

/**
 * How a left nav folds (the app's nav and Ann's): unpinned it is an icon rail, and hovering it opens the whole nav over
 * the page ("peek"); leaving folds it back. `resetKey` changing (a new page, another chat) folds it too.
 */
export function useNavPeek(collapsed: boolean, resetKey: unknown) {
  const [peek, setPeek] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);
  const inside = useRef(false);
  const clear = () => { if (timer.current) { clearTimeout(timer.current); timer.current = null; } };
  const onMouseEnter = useCallback(() => {
    inside.current = true;
    if (!collapsed) return;
    clear();
    timer.current = setTimeout(() => setPeek(true), 120);
  }, [collapsed]);
  const fold = () => {
    clear();
    if (held.current) return;
    timer.current = setTimeout(() => setPeek(false), 200);
  };
  const onMouseLeave = useCallback(() => { inside.current = false; fold(); }, []);
  /** Keep the nav open while something in it is in use (a menu, which portals outside the rail, or a search field). */
  const hold = useCallback((on: boolean) => {
    held.current = on;
    if (!on && !inside.current) fold();
  }, []);
  useEffect(() => clear, []);
  useEffect(() => { if (!collapsed) setPeek(false); }, [collapsed]);
  useEffect(() => { setPeek(false); }, [resetKey]);
  return { peek, setPeek, compact: collapsed && !peek, hold, rail: { onMouseEnter, onMouseLeave } };
}

/** The pin at the top of an open nav: outline while it only peeks (click to keep it open), solid primary once pinned. */
export function NavPin({ peek, onToggle }: { peek: boolean; onToggle: () => void }) {
  // The press-in plays only when the user pins, not every time the nav mounts on a page change.
  const [justPinned, setJustPinned] = useState(false);
  const label = peek ? "Pin sidebar open" : "Unpin sidebar";
  return (
    <button
      type="button"
      onClick={() => { if (peek) setJustPinned(true); onToggle(); }}
      aria-label={label}
      aria-pressed={!peek}
      title={label}
      className={cn(
        "flex h-8 w-8 items-center justify-center rounded-md transition-colors hover:bg-sidebar-accent",
        peek ? "text-muted-foreground hover:text-foreground" : "text-primary-text",
      )}
    >
      {peek ? <AnxPin key="pin-out" className="h-4 w-4" /> : <AnxPinSolid key="pin-in" className={cn("h-4 w-4", justPinned && "nav-pin-in")} onAnimationEnd={() => setJustPinned(false)} />}
    </button>
  );
}

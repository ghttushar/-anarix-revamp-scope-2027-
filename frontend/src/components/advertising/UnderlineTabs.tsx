import { useEffect, useId, useRef } from "react";
import { motion } from "framer-motion";
import { ui } from "@/lib/motion";
import { RollingNumber } from "@/components/motion/RollingNumber";
import { cn } from "@/lib/utils";

interface Tab {
  value: string;
  label: string;
  count?: number;
}

interface UnderlineTabsProps {
  tabs: Tab[];
  value: string;
  onChange: (value: string) => void;
  /** A page's own view tabs: they pin under the page bar on scroll, like the bar itself (index.css [data-sticky-tabs]). */
  sticky?: boolean;
}

/*
  Number keys switch tabs. Only one tab bar listens at a time — the first one on the page (the page's own views); a
  second bar mounted later (inside a panel, say) waits its turn. Keys are ignored while typing in a field, while a
  dialog or menu is open, or with a modifier held, so they never fight other shortcuts. Top row and numpad both work.
*/
const listeners: string[] = [];

function isTyping(el: EventTarget | null) {
  const t = el as HTMLElement | null;
  if (!t || !t.tagName) return false;
  return t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.getAttribute?.("role") === "textbox";
}

/** 1–9 from the top row or the numpad (with or without Num Lock), else null. */
function digitOf(e: KeyboardEvent): number | null {
  const m = (e.code || "").match(/^(?:Digit|Numpad)([1-9])$/);
  return m ? Number(m[1]) : null;
}

/** The same width whether bold or not, so selecting a tab never shifts the others. */
function Steady({ text, active }: { text: string; active: boolean }) {
  return (
    <span className="inline-grid">
      <span aria-hidden className="invisible col-start-1 row-start-1 font-semibold">{text}</span>
      <span className={cn("col-start-1 row-start-1", active ? "font-semibold" : "font-normal")}>{text}</span>
    </span>
  );
}

/**
 * The app's tabs: a quiet underline row. Press 1–9 (top row or numpad) to jump
 * straight to a tab. The current tab is primary with a primary underline that glides between tabs; the others use the left
 * nav's unselected colours (text and hover wash). Labels keep their width when bold, so nothing shifts on switch.
 */
export function UnderlineTabs({ tabs, value, onChange, sticky }: UnderlineTabsProps) {
  const id = useId();
  const latest = useRef({ tabs, onChange });
  latest.current = { tabs, onChange };

  useEffect(() => {
    listeners.push(id);
    const onKey = (e: KeyboardEvent) => {
      if (listeners[0] !== id) return;
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (isTyping(e.target) || isTyping(document.activeElement)) return;
      if (document.querySelector('[role="dialog"], [role="menu"], [role="listbox"], [role="alertdialog"]')) return;
      const n = digitOf(e);
      if (!n) return;
      const tab = latest.current.tabs[n - 1];
      if (!tab) return;
      e.preventDefault();
      latest.current.onChange(tab.value);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      const i = listeners.indexOf(id);
      if (i >= 0) listeners.splice(i, 1);
    };
  }, [id]);

  return (
    // The grey baseline is the wrapper's ::after; the active tab's line sits on it (same 2px, same place) instead of
    // on the strip's border, which a sideways-scrolling strip would clip.
    <div className="relative after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:z-0 after:h-[2px] after:bg-border" data-sticky-tabs={sticky || undefined}>
    <div role="tablist" className="relative flex items-center gap-1 overflow-x-auto [scrollbar-width:none]" data-tabs>
      {tabs.map((tab, i) => {
        const active = value === tab.value;
        const key = i < 9 ? i + 1 : null;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={active}
            aria-keyshortcuts={key ? String(key) : undefined}
            title={key ? `${tab.label} · press ${key}` : tab.label}
            onClick={() => onChange(tab.value)}
            className={cn(
              "group relative flex h-10 shrink-0 cursor-pointer items-center whitespace-nowrap px-1 text-[13px] outline-none",
              active ? "text-primary-text" : "text-sidebar-foreground hover:text-sidebar-accent-foreground",
            )}
          >
            {/* The hover wash sits inside the tab, so the underline below stays crisp. */}
            <span
              className={cn(
                "flex items-center gap-2 rounded-md px-2.5 py-1 transition-colors duration-press",
                !active && "group-hover:bg-sidebar-accent",
                "group-focus-visible:ring-2 group-focus-visible:ring-ring",
              )}
            >
              <Steady text={tab.label} active={active} />
              {tab.count !== undefined && (
                <span
                  className={cn(
                    "rounded-full px-1.5 text-2xs leading-4 tabular-nums transition-colors",
                    active ? "bg-primary/10 text-primary-text" : "bg-muted text-muted-foreground",
                  )}
                >
                  <RollingNumber value={tab.count} />
                </span>
              )}
            </span>
            {active && (
              <motion.span
                layoutId={`tab-line-${id}`}
                transition={ui(0.25)}
                className="absolute inset-x-0 bottom-0 z-[1] h-[2px] bg-primary" // the grey baseline itself, turned primary under the active tab
              />
            )}
          </button>
        );
      })}
    </div>
    </div>
  );
}

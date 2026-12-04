import { useEffect, useId, useRef } from "react";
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
 * The app's tabs: browser-style tabs, each led by its number. The numbers are for power users — press 1–9 (top row or
 * numpad) to jump straight to a tab. Quiet by default: the tabs you're not on are flat and muted, the current one is a
 * raised card-coloured tab. Nothing moves or resizes on hover or when switching.
 */
export function UnderlineTabs({ tabs, value, onChange }: UnderlineTabsProps) {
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
    <div role="tablist" className="flex items-end gap-0.5 overflow-x-auto border-b border-primary px-1 [scrollbar-width:none]" data-tabs>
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
              "relative -mb-px flex shrink-0 cursor-pointer items-baseline gap-2 whitespace-nowrap rounded-t-[20px] border border-b-0 px-3.5 py-1.5 text-[13px] transition-colors duration-150 [corner-shape:squircle]",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
              active
                ? "z-10 border-primary bg-card text-foreground"
                : "border-transparent text-muted-foreground/75 hover:bg-card/60 hover:text-foreground",
            )}
          >
            {key && <span className={cn("text-[11px] font-semibold tabular-nums", active ? "text-primary" : "text-foreground/40")}>{key}</span>}
            <Steady text={tab.label} active={active} />
            {tab.count !== undefined && (
              <span className={cn("text-2xs tabular-nums", active ? "text-muted-foreground" : "text-muted-foreground/60")}>
                <RollingNumber value={tab.count} />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

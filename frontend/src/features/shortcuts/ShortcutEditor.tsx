import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, RotateCcw, Search, X } from "lucide-react";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import {
  defaultShortcuts,
  formatKeyCombo,
  loadCustomShortcuts,
  saveCustomShortcuts,
  type ShortcutDef,
} from "./shortcutRegistry";

const MODIFIERS = ["Meta", "Control", "Shift", "Alt"];
const comboId = (keys: string[]) => keys.join("+").toLowerCase();

function Keys({ keys, tone = "default" }: { keys: string[]; tone?: "default" | "edited" | "live" }) {
  return (
    <span className="flex items-center gap-1">
      {keys.map((k, i) => (
        <kbd
          key={i}
          className={cn(
            "inline-flex h-6 min-w-6 items-center justify-center rounded border px-1.5 font-mono text-2xs font-medium leading-none shadow-[0_1px_0_hsl(var(--border))]",
            tone === "default" && "border-border bg-surface text-foreground",
            tone === "edited" && "border-peri-150 bg-peri-50 text-primary-text",
            tone === "live" && "border-primary/40 bg-primary/10 text-primary-text",
          )}
        >
          {k}
        </kbd>
      ))}
    </span>
  );
}

/**
 * The key combination is itself the control: hover outlines it, click (or Enter) starts recording, the next combo
 * saves, Esc or clicking away cancels. No per-row edit buttons.
 */
function KeyRecorder({
  label,
  keys,
  edited,
  recording,
  onStart,
  onCancel,
  onCapture,
}: {
  label: string;
  keys: string[];
  edited: boolean;
  recording: boolean;
  onStart: () => void;
  onCancel: () => void;
  onCapture: (keys: string[]) => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const [live, setLive] = useState<string[]>([]);
  const cb = useRef({ onCancel, onCapture });
  cb.current = { onCancel, onCapture };

  useEffect(() => {
    if (!recording) return;
    setLive([]);
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape" && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) return cb.current.onCancel();
      if (MODIFIERS.includes(e.key)) {
        setLive(formatKeyCombo(e)); // show held modifiers while the combo is being built
        return;
      }
      const parts = formatKeyCombo(e);
      if (parts.length) cb.current.onCapture(parts);
    };
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) cb.current.onCancel();
    };
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onDown, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onDown, true);
    };
  }, [recording]);

  return (
    <button
      ref={ref}
      type="button"
      onClick={() => (recording ? onCancel() : onStart())}
      aria-label={recording ? `Recording a new shortcut for ${label}. Press Escape to cancel.` : `Change shortcut for ${label}`}
      title={recording ? undefined : "Click to change"}
      className={cn(
        "flex h-8 min-w-[88px] shrink-0 items-center justify-end rounded-md border px-1.5 transition-[border-color,box-shadow,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        recording ? "border-primary bg-surface ring-2 ring-primary/20" : "border-transparent hover:border-peri-150 hover:bg-hover",
      )}
    >
      {recording ? (
        live.length ? (
          <Keys keys={live} tone="live" />
        ) : (
          <span className="flex items-center gap-1.5 px-1 text-2xs text-primary-text">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
            Press keys
            <span className="text-muted-foreground">· Esc to cancel</span>
          </span>
        )
      ) : (
        <Keys keys={keys} tone={edited ? "edited" : "default"} />
      )}
    </button>
  );
}

interface ShortcutEditorProps {
  compact?: boolean;
}

export function ShortcutEditor({ compact = false }: ShortcutEditorProps) {
  const [custom, setCustom] = useState<Record<string, string[]>>(loadCustomShortcuts);
  const [recordingId, setRecordingId] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const onChange = () => setCustom(loadCustomShortcuts());
    window.addEventListener("anarix-shortcuts-changed", onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener("anarix-shortcuts-changed", onChange);
      window.removeEventListener("storage", onChange);
    };
  }, []);

  const all = useMemo(() => defaultShortcuts.flatMap((c) => c.shortcuts.map((s) => ({ ...s, category: c.category }))), []);
  const effective = (s: ShortcutDef) => custom[s.description] ?? s.keys;

  // Two actions on the same keys inside one category clash (Esc closing a row and the Aan panel is fine).
  const conflicts = useMemo(() => {
    const keysOf = (s: ShortcutDef) => custom[s.description] ?? s.keys;
    const map: Record<string, string> = {};
    for (const a of all) {
      const clash = all.find((b) => b.id !== a.id && b.category === a.category && comboId(keysOf(b)) === comboId(keysOf(a)));
      if (clash) map[a.id] = clash.description;
    }
    return map;
  }, [all, custom]);

  const editedCount = all.filter((s) => custom[s.description]).length;
  const q = query.trim().toLowerCase();
  const sections = defaultShortcuts
    .map((c) => ({
      ...c,
      shortcuts: c.shortcuts.filter(
        (s) => !q || s.description.toLowerCase().includes(q) || c.category.toLowerCase().includes(q) || effective(s).join(" ").toLowerCase().includes(q),
      ),
    }))
    .filter((c) => c.shortcuts.length);

  const write = (next: Record<string, string[]>) => {
    setCustom(next);
    saveCustomShortcuts(next);
  };

  const capture = (s: ShortcutDef, keys: string[]) => {
    setRecordingId(null);
    const prev = custom;
    const next = { ...custom };
    if (comboId(keys) === comboId(s.keys)) delete next[s.description];
    else next[s.description] = keys;
    write(next);
    toast.success(`“${s.description}” is now ${keys.join(" ")}`, { action: { label: "Undo", onClick: () => write(prev) } });
  };

  const resetOne = (s: ShortcutDef) => {
    const next = { ...custom };
    delete next[s.description];
    write(next);
  };

  const resetAll = () => {
    const prev = custom;
    write({});
    toast.success("All shortcuts back to defaults", { action: { label: "Undo", onClick: () => write(prev) } });
  };

  return (
    <div className={cn("space-y-3", compact && "space-y-2")}>
      <div className="flex items-center gap-2">
        <label className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-md border border-border bg-surface px-2.5 focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/15">
          <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find a shortcut or key"
            aria-label="Find a shortcut"
            className="min-w-0 flex-1 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground"
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="text-muted-foreground hover:text-foreground">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </label>
        {editedCount > 0 && (
          <button
            type="button"
            onClick={resetAll}
            className="flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs text-muted-foreground hover:bg-hover hover:text-foreground"
          >
            <RotateCcw className="h-3 w-3" />
            Reset {editedCount} edited
          </button>
        )}
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        {sections.length === 0 && <p className="px-4 py-6 text-center text-xs text-muted-foreground">No shortcut matches “{query}”.</p>}
        {sections.map((section, si) => (
          <div key={section.category} className={cn(si > 0 && "border-t border-border")}>
            <div className="bg-muted/40 px-4 py-1.5 text-2xs font-medium text-muted-foreground">{section.category}</div>
            <ul className="divide-y divide-border/60">
              {section.shortcuts.map((s) => {
                const edited = !!custom[s.description];
                const clash = conflicts[s.id];
                return (
                  <li key={s.id} className={cn("flex items-center gap-2 px-4", compact ? "py-1" : "py-1.5")}>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm text-foreground">{s.description}</span>
                        {edited && <span className="shrink-0 text-2xs text-primary-text">Edited</span>}
                      </div>
                      {clash && (
                        <div className="mt-0.5 flex items-center gap-1 text-2xs text-warning">
                          <AlertTriangle className="h-3 w-3" /> Same keys as “{clash}”
                        </div>
                      )}
                    </div>
                    {edited && recordingId !== s.id && (
                      <button
                        type="button"
                        onClick={() => resetOne(s)}
                        title={`Back to ${s.keys.join(" ")}`}
                        aria-label={`Reset ${s.description} to default`}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-hover hover:text-foreground"
                      >
                        <RotateCcw className="h-3 w-3" />
                      </button>
                    )}
                    <KeyRecorder
                      label={s.description}
                      keys={effective(s)}
                      edited={edited}
                      recording={recordingId === s.id}
                      onStart={() => setRecordingId(s.id)}
                      onCancel={() => setRecordingId(null)}
                      onCapture={(keys) => capture(s, keys)}
                    />
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

import { CalendarDays, ChevronDown, Clock } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BarSegmented } from "@/components/bars/BarSegmented";
import { cn } from "@/lib/utils";

export type FrequencyMode = "daily" | "weekly" | "monthly";
export interface RuleFrequency {
  mode: FrequencyMode | null;
  /** Weekly: 0 = Sunday … 6 = Saturday. */
  days: number[];
  /** Monthly: dates 1–31. */
  dates: number[];
  hour: number | null;
  minute: number;
}
export const EMPTY_FREQUENCY: RuleFrequency = { mode: null, days: [], dates: [], hour: null, minute: 0 };

const DAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"];
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const pad = (n: number) => String(n).padStart(2, "0");
const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;
const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** "Weekly on Mon and Thu at 09:00", or what's still missing. */
export function describeFrequency(f: RuleFrequency): string | null {
  if (!f.mode) return null;
  const at = f.hour === null ? "" : ` at ${pad(f.hour)}:${pad(f.minute)}`;
  if (f.mode === "daily") return `Daily${at}`;
  if (f.mode === "weekly") {
    if (!f.days.length) return "Weekly · pick the days";
    return `Weekly on ${list([...f.days].sort().map((d) => DAY_NAMES[d]))}${at}`;
  }
  if (!f.dates.length) return "Monthly · pick the dates";
  return `Monthly on the ${list([...f.dates].sort((a, b) => a - b).map(ordinal))}${at}`;
}

/** Whether the schedule is complete enough to run (a mode, its days or dates, and a time). */
export const frequencyReady = (f: RuleFrequency) =>
  !!f.mode && f.hour !== null && (f.mode !== "weekly" || f.days.length > 0) && (f.mode !== "monthly" || f.dates.length > 0);

const toggle = (xs: number[], x: number) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);

/** A day or date chip: on, off, or not for this mode (faded, not clickable). */
function Chip({ on, disabled, onClick, label, children, round }: { on: boolean; disabled: boolean; onClick: () => void; label: string; children: React.ReactNode; round?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex h-7 items-center justify-center text-2xs font-medium tabular-nums transition-colors",
        round ? "w-full rounded-full" : "w-full rounded-md",
        on ? "bg-primary text-primary-foreground" : "text-body hover:bg-hover",
        disabled && "pointer-events-none text-faint opacity-50",
      )}
    >
      {children}
    </button>
  );
}

/**
 * The rule's frequency: Daily / Weekly / Monthly, then the days (weekly) or dates (monthly), then the time it runs. The
 * parts that don't apply to the chosen mode stay visible but faded, so the shape of the schedule never jumps. The
 * footer reads the schedule back in words.
 */
export function FrequencyPicker({ value, onChange }: { value: RuleFrequency; onChange: (f: RuleFrequency) => void }) {
  const set = (patch: Partial<RuleFrequency>) => onChange({ ...value, ...patch });
  const summary = describeFrequency(value);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex h-8 w-full items-center gap-1.5 rounded-md border border-input bg-card px-2.5 text-left text-xs transition-colors hover:border-primary/40 data-[state=open]:border-primary/50 data-[state=open]:ring-2 data-[state=open]:ring-primary/15"
        >
          <span className={cn("min-w-0 flex-1 truncate", !summary && "text-muted-foreground")}>{summary ?? "Frequency not selected"}</span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] min-w-[280px] space-y-3.5 p-3">
        <BarSegmented<FrequencyMode>
          value={value.mode ?? ("" as FrequencyMode)}
          onChange={(mode) => set({ mode })}
          items={[{ value: "daily", label: "Daily" }, { value: "weekly", label: "Weekly" }, { value: "monthly", label: "Monthly" }]}
          aria-label="How often the automation runs"
          className="w-full [&>*]:flex-1"
        />

        <div className="space-y-1.5">
          <p className="flex items-center gap-1.5 text-2xs font-medium text-muted-foreground"><CalendarDays className="h-3.5 w-3.5" />Days {value.mode !== "weekly" && <span className="text-faint">· weekly only</span>}</p>
          <div className="grid grid-cols-7 gap-1 rounded-lg border border-border p-1">
            {DAY_LETTERS.map((d, i) => (
              <Chip key={i} round label={DAY_NAMES[i]} on={value.mode === "weekly" && value.days.includes(i)} disabled={value.mode !== "weekly"} onClick={() => set({ days: toggle(value.days, i) })}>{d}</Chip>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="flex items-center gap-1.5 text-2xs font-medium text-muted-foreground"><CalendarDays className="h-3.5 w-3.5" />Dates {value.mode !== "monthly" && <span className="text-faint">· monthly only</span>}</p>
          <div className="grid grid-cols-7 gap-1 rounded-lg border border-border p-1">
            {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
              <Chip key={d} label={`The ${ordinal(d)}`} on={value.mode === "monthly" && value.dates.includes(d)} disabled={value.mode !== "monthly"} onClick={() => set({ dates: toggle(value.dates, d) })}>{d}</Chip>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="flex items-center gap-1.5 text-2xs font-medium text-muted-foreground"><Clock className="h-3.5 w-3.5" />Time</p>
          <div className="grid grid-cols-2 gap-2">
            <Select value={value.hour === null ? "" : String(value.hour)} onValueChange={(v) => set({ hour: Number(v) })} disabled={!value.mode}>
              <SelectTrigger className="h-8 text-xs" aria-label="Hour"><SelectValue placeholder="Hour" /></SelectTrigger>
              <SelectContent className="max-h-60">
                {Array.from({ length: 24 }, (_, h) => <SelectItem key={h} value={String(h)} className="text-xs">{pad(h)}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={String(value.minute)} onValueChange={(v) => set({ minute: Number(v) })} disabled={value.hour === null}>
              <SelectTrigger className="h-8 text-xs" aria-label="Minutes"><SelectValue /></SelectTrigger>
              <SelectContent>
                {[0, 15, 30, 45].map((m) => <SelectItem key={m} value={String(m)} className="text-xs">{pad(m)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex items-start justify-between gap-3 border-t border-border pt-2.5 text-xs">
          <span className="font-medium text-foreground">Runs</span>
          <span className={cn("text-right", summary ? "text-body" : "text-muted-foreground")}>
            {summary ? (value.hour === null && value.mode ? `${summary} · pick a time` : summary) : "Pick Daily, Weekly or Monthly"}
          </span>
        </div>
      </PopoverContent>
    </Popover>
  );
}

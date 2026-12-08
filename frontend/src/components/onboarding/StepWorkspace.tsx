import { Field } from "@/components/kit";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Draft } from "./draft";

const TIMEZONES = [
  ["America/New_York", "Eastern (New York)"],
  ["America/Chicago", "Central (Chicago)"],
  ["America/Denver", "Mountain (Denver)"],
  ["America/Los_Angeles", "Pacific (Los Angeles)"],
  ["Europe/London", "London"],
  ["Europe/Berlin", "Central Europe (Berlin)"],
  ["Asia/Kolkata", "India (Kolkata)"],
  ["Asia/Tokyo", "Tokyo"],
  ["Australia/Sydney", "Sydney"],
] as const;
const CURRENCIES = ["USD", "CAD", "GBP", "EUR", "INR", "JPY", "AUD"];

/** Step 1: name the workspace (usually the brand) and the timezone / currency reports use. */
export function StepWorkspace({ draft, patch, nameError }: { draft: Draft; patch: (p: Partial<Draft>) => void; nameError?: string | null }) {
  const w = draft.workspace;
  const set = (p: Partial<Draft["workspace"]>) => patch({ workspace: { ...w, ...p } });
  // the browser's own zone comes first when it isn't one of the common ones (e.g. Asia/Calcutta)
  const zones: (readonly [string, string])[] = TIMEZONES.some(([id]) => id === w.timezone) ? [...TIMEZONES] : [[w.timezone, `${w.timezone.replace(/_/g, " ")} (detected)`], ...TIMEZONES];
  return (
    <div className="space-y-5">
      <Field label="Workspace name" hint="Usually your brand or company. Teammates you invite join this workspace." error={nameError}>
        <Input autoFocus value={w.name} placeholder="e.g. Northwind Home" onChange={(e) => set({ name: e.target.value })} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Timezone" hint="Days in reports start and end here.">
          <Select value={w.timezone} onValueChange={(timezone) => set({ timezone })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {zones.map(([id, label]) => (
                <SelectItem key={id} value={id}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Reporting currency" hint="Other currencies convert into this one.">
          <Select value={w.currency} onValueChange={(currency) => set({ currency })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CURRENCIES.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>
    </div>
  );
}

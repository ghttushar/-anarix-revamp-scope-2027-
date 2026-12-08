import type { ReactNode } from "react";
import { endOfMonth, endOfYear, startOfMonth, startOfYear, subDays, subMonths, subYears } from "date-fns";
import type { DatePreset } from "@/components/kit/DatePicker";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { AnxInfo } from "@/components/icons";

const now = () => new Date();
/** The AMC date presets (the old amcRange list); the calendar beside them is the custom range. */
export const AMC_DATE_PRESETS: DatePreset[] = [
  { label: "Today", get: () => ({ from: now(), to: now() }) },
  { label: "Yesterday", get: () => ({ from: subDays(now(), 1), to: subDays(now(), 1) }) },
  { label: "Last 7 days", get: () => ({ from: subDays(now(), 6), to: now() }) },
  { label: "Last 14 days", get: () => ({ from: subDays(now(), 13), to: now() }) },
  { label: "Last 30 days", get: () => ({ from: subDays(now(), 29), to: now() }) },
  { label: "This month", get: () => ({ from: startOfMonth(now()), to: now() }) },
  { label: "Last month", get: () => ({ from: startOfMonth(subMonths(now(), 1)), to: endOfMonth(subMonths(now(), 1)) }) },
  { label: "Last 3 months", get: () => ({ from: subMonths(now(), 3), to: now() }) },
  { label: "This year", get: () => ({ from: startOfYear(now()), to: now() }) },
  { label: "Last year", get: () => ({ from: startOfYear(subYears(now(), 1)), to: endOfYear(subYears(now(), 1)) }) },
];

/** A field label with the old info tooltip, for fields that aren't a single control (radio rows, range pickers). */
export function FieldLabel({ children, info, htmlFor }: { children: ReactNode; info?: string; htmlFor?: string }) {
  return (
    <div className="mb-1 flex items-center gap-1">
      <label htmlFor={htmlFor} className="text-xs font-medium text-foreground">{children}</label>
      {info && (
        <Tooltip>
          <TooltipTrigger asChild>
            <button type="button" className="text-faint hover:text-muted-foreground" aria-label={info}>
              <AnxInfo className="h-3 w-3" />
            </button>
          </TooltipTrigger>
          <TooltipContent className="max-w-xs">{info}</TooltipContent>
        </Tooltip>
      )}
    </div>
  );
}

/** A labelled select (form size). */
export function SelectField<V extends string>({ label, info, value, onChange, options, id }: {
  label: string;
  info?: string;
  value: V;
  onChange: (v: NoInfer<V>) => void;
  options: { value: NoInfer<V>; label: string }[];
  id?: string;
}) {
  return (
    <div>
      <FieldLabel info={info} htmlFor={id}>{label}</FieldLabel>
      <Select value={value} onValueChange={(v) => onChange(v as V)}>
        <SelectTrigger id={id} className="h-8 text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

/** A labelled row of radio choices (Once / Schedule, Yes / No). */
export function ChoiceField<V extends string>({ label, info, value, onChange, options, name }: {
  label: string;
  info?: string;
  value: V;
  onChange: (v: NoInfer<V>) => void;
  options: { value: NoInfer<V>; label: string }[];
  name: string;
}) {
  return (
    <div>
      <FieldLabel info={info}>{label}</FieldLabel>
      <RadioGroup value={value} onValueChange={(v) => onChange(v as V)} className="flex h-8 items-center gap-5" aria-label={label} name={name}>
        {options.map((o) => (
          <label key={o.value} className="flex cursor-pointer items-center gap-2 text-xs text-foreground">
            <RadioGroupItem value={o.value} />
            {o.label}
          </label>
        ))}
      </RadioGroup>
    </div>
  );
}

/** A section card in an AMC form. */
export function FormCard({ title, description, children, aside }: { title?: ReactNode; description?: ReactNode; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-card">
      {(title || description) && (
        <header className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
          <div className="min-w-0">
            {title && <h2 className="text-sm font-semibold text-foreground">{title}</h2>}
            {description && <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{description}</p>}
          </div>
          {aside}
        </header>
      )}
      <div className="px-5 py-5">{children}</div>
    </section>
  );
}

import { Plus, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BarSegmented } from "@/components/bars";
import { cn } from "@/lib/utils";
import {
  ACTIONS, ENTITIES, METRICS, OPERATORS, uid,
  type ActionType, type AdType, type BlockKey, type Days, type Entity, type Frequency, type Operator, type RuleDraft,
} from "@/data/ruleDraft";
import { ScrubInput } from "@/components/motion/ScrubInput";

interface EditorProps {
  draft: RuleDraft;
  onChange: (next: RuleDraft) => void;
}

const Label = ({ children }: { children: React.ReactNode }) => (
  <p className="mb-1 text-2xs font-medium uppercase tracking-wide text-faint">{children}</p>
);
/** Scrub step per metric: whole percents, nickels, tenths of ROAS, whole counts. */
const stepFor = (metric: string) => {
  const u = METRICS.find((m) => m.key === metric)?.unit;
  return u === "$" ? 0.05 : u === "x" ? 0.1 : 1;
};
const clone = (d: RuleDraft): RuleDraft => JSON.parse(JSON.stringify(d));

function WhenEditor({ draft, onChange }: EditorProps) {
  const s = draft.schedule;
  const set = (patch: Partial<RuleDraft["schedule"]>) => onChange({ ...draft, schedule: { ...s, ...patch } });
  return (
    <div className="space-y-3">
      <div>
        <Label>How often</Label>
        <BarSegmented<Frequency>
          value={s.frequency ?? "daily"}
          onChange={(v) => set({ frequency: v, time: v === "hourly" ? undefined : s.time ?? "09:00" })}
          items={[{ value: "hourly", label: "Hourly" }, { value: "daily", label: "Daily" }, { value: "weekly", label: "Weekly" }]}
        />
      </div>
      {s.frequency !== "hourly" && (
        <div>
          <Label>At</Label>
          <Input type="time" value={s.time ?? "09:00"} onChange={(e) => set({ time: e.target.value, frequency: s.frequency ?? "daily" })} className="h-8 w-32 text-xs" />
        </div>
      )}
      <div>
        <Label>On</Label>
        <BarSegmented<Days>
          value={s.days}
          onChange={(v) => set({ days: v, frequency: s.frequency ?? "daily" })}
          items={[{ value: "all", label: "Every day" }, { value: "weekdays", label: "Weekdays" }, { value: "weekends", label: "Weekends" }]}
        />
      </div>
    </div>
  );
}

function ScopeEditor({ draft, onChange }: EditorProps) {
  const sc = draft.scope;
  const toggle = (t: AdType) => {
    const has = sc.adTypes.includes(t);
    onChange({ ...draft, scope: { ...sc, adTypes: has ? sc.adTypes.filter((x) => x !== t) : [...sc.adTypes, t] } });
  };
  return (
    <div className="space-y-3">
      <div>
        <Label>Ad types</Label>
        <div className="flex gap-1.5">
          {(["SP", "SB", "SD"] as AdType[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => toggle(t)}
              className={cn(
                "h-7 rounded-md border px-2.5 text-xs font-medium transition-colors",
                sc.adTypes.includes(t) ? "border-primary/40 bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-hover"
              )}
            >
              {t}
            </button>
          ))}
        </div>
        <p className="mt-1 text-2xs text-faint">None ticked means all ad types.</p>
      </div>
      <div>
        <Label>What it changes</Label>
        <Select value={sc.entity ?? ""} onValueChange={(v) => onChange({ ...draft, scope: { ...sc, entity: v as Entity } })}>
          <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Pick one" /></SelectTrigger>
          <SelectContent>
            {ENTITIES.map((e) => <SelectItem key={e} value={e} className="text-xs capitalize">{e}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label>Only campaigns matching</Label>
        <Input
          value={sc.campaignMatch ?? ""}
          onChange={(e) => onChange({ ...draft, scope: { ...sc, campaignMatch: e.target.value || undefined } })}
          placeholder="e.g. Coffee (leave empty for all)"
          className="h-8 text-xs"
        />
      </div>
    </div>
  );
}

function IfEditor({ draft, onChange }: EditorProps) {
  const update = (i: number, patch: Partial<RuleDraft["conditions"][number]>) => {
    const d = clone(draft);
    d.conditions[i] = { ...d.conditions[i], ...patch };
    onChange(d);
  };
  return (
    <div className="space-y-3">
      {draft.conditions.length > 1 && (
        <div>
          <Label>Match</Label>
          <BarSegmented<"all" | "any">
            value={draft.logic}
            onChange={(v) => onChange({ ...draft, logic: v })}
            items={[{ value: "all", label: "All of these" }, { value: "any", label: "Any of these" }]}
          />
        </div>
      )}
      <div className="space-y-2">
        {draft.conditions.map((c, i) => (
          <div key={c.id} className="flex items-center gap-1.5">
            <Select value={c.metric} onValueChange={(v) => update(i, { metric: v })}>
              <SelectTrigger className="h-8 w-[120px] text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>{METRICS.map((m) => <SelectItem key={m.key} value={m.key} className="text-xs">{m.label}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={c.operator} onValueChange={(v) => update(i, { operator: v as Operator })}>
              <SelectTrigger className="h-8 w-[110px] text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>{OPERATORS.map((o) => <SelectItem key={o.key} value={o.key} className="text-xs">{o.label}</SelectItem>)}</SelectContent>
            </Select>
            <ScrubInput value={c.value} onChange={(v) => update(i, { value: v ?? 0 })} step={stepFor(c.metric)} min={0} aria-label="Threshold" className="w-[84px]" />
            {c.operator === "between" && (
              <ScrubInput value={c.maxValue} onChange={(v) => update(i, { maxValue: v })} step={stepFor(c.metric)} min={0} placeholder="to" aria-label="Upper threshold" className="w-[84px]" />
            )}
            <button type="button" aria-label="Remove condition" onClick={() => onChange({ ...draft, conditions: draft.conditions.filter((x) => x.id !== c.id) })} className="rounded p-1 text-muted-foreground hover:bg-hover hover:text-foreground">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
        <Button
          variant="ghost"
          size="xs"
          className="gap-1 text-primary"
          onClick={() => onChange({ ...draft, conditions: [...draft.conditions, { id: uid("c"), metric: "acos", operator: "gt", value: 35 }] })}
        >
          <Plus className="h-3 w-3" /> Add condition
        </Button>
      </div>
      <div>
        <Label>Look at</Label>
        <Select value={String(draft.lookbackDays ?? 14)} onValueChange={(v) => onChange({ ...draft, lookbackDays: parseInt(v, 10) })}>
          <SelectTrigger className="h-8 w-40 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            {[1, 3, 7, 14, 30, 60].map((n) => <SelectItem key={n} value={String(n)} className="text-xs">Last {n} day{n === 1 ? "" : "s"}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

function ThenEditor({ draft, onChange }: EditorProps) {
  const update = (i: number, patch: Partial<RuleDraft["actions"][number]>) => {
    const d = clone(draft);
    d.actions[i] = { ...d.actions[i], ...patch };
    onChange(d);
  };
  return (
    <div className="space-y-2">
      {draft.actions.map((a, i) => {
        const def = ACTIONS.find((x) => x.key === a.type);
        return (
          <div key={a.id} className="flex items-center gap-1.5">
            <Select
              value={a.type}
              onValueChange={(v) => {
                const nd = ACTIONS.find((x) => x.key === v);
                update(i, { type: v as ActionType, value: nd?.takes ? a.value ?? (nd.takes === "$" ? 1 : 10) : undefined, unit: nd?.takes === "$" ? "$" : nd?.takes ? a.unit ?? "%" : undefined });
              }}
            >
              <SelectTrigger className="h-8 w-[190px] text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>{ACTIONS.map((x) => <SelectItem key={x.key} value={x.key} className="text-xs">{x.label}</SelectItem>)}</SelectContent>
            </Select>
            {def?.takes && (
              <>
                <ScrubInput value={a.value} onChange={(v) => update(i, { value: v })} step={a.unit === "$" ? 0.05 : 1} min={0} aria-label="Amount" className="w-[84px]" />
                {def.takes === "%$" ? (
                  <BarSegmented<"%" | "$">
                    value={a.unit ?? "%"}
                    onChange={(v) => update(i, { unit: v })}
                    items={[{ value: "%", label: "%" }, { value: "$", label: "$" }]}
                  />
                ) : (
                  <span className="text-xs text-muted-foreground">$</span>
                )}
              </>
            )}
            <button type="button" aria-label="Remove action" onClick={() => onChange({ ...draft, actions: draft.actions.filter((x) => x.id !== a.id) })} className="rounded p-1 text-muted-foreground hover:bg-hover hover:text-foreground">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
      <Button variant="ghost" size="xs" className="gap-1 text-primary" onClick={() => onChange({ ...draft, actions: [...draft.actions, { id: uid("a"), type: "lower_bid", value: 10, unit: "%" }] })}>
        <Plus className="h-3 w-3" /> Add action
      </Button>
    </div>
  );
}

function GuardEditor({ draft, onChange }: EditorProps) {
  const g = draft.guardrails;
  const field = (key: keyof RuleDraft["guardrails"], label: string, prefix = "", suffix = "") => (
    <div className="flex items-center justify-between gap-3">
      <span className="text-xs text-body">{label}</span>
      <div className="flex items-center gap-1">
        {prefix && <span className="text-xs text-muted-foreground">{prefix}</span>}
        <ScrubInput
          value={g[key]}
          placeholder="off"
          step={key === "minBid" || key === "maxBid" ? 0.05 : key === "maxBudget" ? 10 : 1}
          min={0}
          aria-label={label}
          onChange={(v) => onChange({ ...draft, guardrails: { ...g, [key]: v } })}
          className="w-24"
        />
        {suffix && <span className="text-xs text-muted-foreground">{suffix}</span>}
      </div>
    </div>
  );
  return (
    <div className="space-y-2">
      {field("minBid", "Never set a bid below", "$")}
      {field("maxBid", "Never set a bid above", "$")}
      {field("maxBudget", "Never set a budget above", "$")}
      {field("maxChangesPerWeek", "At most", "", "changes / week")}
      {field("cooldownDays", "Wait between changes", "", "days")}
      <p className="pt-1 text-2xs text-faint">Leave a field empty to switch that limit off.</p>
    </div>
  );
}

export function NodeEditor({ block, draft, onChange }: EditorProps & { block: BlockKey }) {
  if (block === "when") return <WhenEditor draft={draft} onChange={onChange} />;
  if (block === "scope") return <ScopeEditor draft={draft} onChange={onChange} />;
  if (block === "if") return <IfEditor draft={draft} onChange={onChange} />;
  if (block === "then") return <ThenEditor draft={draft} onChange={onChange} />;
  return <GuardEditor draft={draft} onChange={onChange} />;
}

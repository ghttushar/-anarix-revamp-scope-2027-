import { useState } from "react";
import { useRef } from "react";
import { mockRequest } from "@/lib/mockApi";
import { removeWithUndo, insertAt } from "@/lib/undo";
import { useLeaveGuard } from "@/hooks/useLeaveGuard";
import { useRequirementFocus } from "@/components/kit/DisabledHint";
import { itemMotion } from "@/components/kit/AnimatedList";
import { AnimatePresence, motion } from "framer-motion";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { StepFooter } from "@/components/kit";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Separator } from "@/components/ui/separator";
import { Plus, Copy, Trash2, ChevronDown, ChevronRight, ChevronUp, Info, Home, X } from "lucide-react";
import { ruleTypes, ruleTypeTemplates, metricOptions, operatorOptions, actionOptions, valueTypeOptions, NO_AMOUNT_ACTIONS, lookbackOptions, type RuleCriteria, type RuleCondition } from "@/data/mockRules";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { RuleCampaignSelector } from "@/components/advertising/RuleCampaignSelector";
import { FrequencyPicker, EMPTY_FREQUENCY, type RuleFrequency } from "@/components/rules/FrequencyPicker";
import { RuleDateRange, ExcludeDates } from "@/components/rules/RuleDates";
import type { DateRange } from "react-day-picker";
import { HoldButton } from "@/components/motion/HoldButton";
import { HarvestPairs, MOCK_HARVEST_PAIRS, type HarvestPair } from "@/components/rules/HarvestPairs";
import { MatchTypeAdjust, DEFAULT_MATCH_ADJUST, type MatchAdjustments } from "@/components/rules/MatchTypeAdjust";
import { cloneFlight } from "@/components/motion/cloneFlight";

function generateId() {
  return Math.random().toString(36).slice(2, 9);
}

function createCondition(): RuleCondition {
  return { id: generateId(), metric: "acos", operator: "greater_than", valueType: "absolute", value: 0 };
}

function createCriteria(priority: number): RuleCriteria {
  return {
    id: generateId(),
    priority,
    name: `Criteria ${priority}`,
    conditions: [createCondition()],
    action: { type: "set_bid", value: 0 },
  };
}


const breadcrumbItems = [
  { label: "Automation", href: "/advertising/rules/create" },
  { label: "Automation Creation" },
];
export default function RuleCreation() {
  const navigate = useNavigate();
  // The route's :templateId is the rule type; ?template= is one of that type's templates, whose criteria prefill the form.
  const { templateId, ruleId } = useParams();
  const ruleType = ruleTypes.find((t) => t.id === templateId);
  const [params] = useSearchParams();
  const preset = ruleTypeTemplates.find((t) => t.id === params.get("template") && t.typeId === templateId);
  const template = preset ?? ruleType;
  const isEdit = !!ruleId;


  const [ruleName, setRuleName] = useState(template ? `${template.name}` : "");
  const [status, setStatus] = useState(true);
  const [lookback, setLookback] = useState(preset?.lookback ?? "14");
  const [frequency, setFrequency] = useState<RuleFrequency>(EMPTY_FREQUENCY);
  // When the rule is active (from today, no end by default), and the dates inside it the rule skips.
  const [dateRange, setDateRange] = useState<DateRange | undefined>(() => ({ from: new Date() }));
  const [excluded, setExcluded] = useState<Date[]>([]);
  // Narrowing the range drops excluded dates that fall outside it.
  const changeRange = (r: DateRange | undefined) => {
    setDateRange(r);
    setExcluded((prev) => prev.filter((d) => r?.from && d >= new Date(r.from.toDateString()) && (!r.to || d <= r.to)));
  };
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [criteria, setCriteria] = useState<RuleCriteria[]>(() =>
    preset
      ? preset.criteria.map((c, i) => ({ ...c, id: generateId(), priority: i + 1, conditions: c.conditions.map((k) => ({ ...k, id: generateId() })) }))
      : [createCriteria(1)],
  );
  // Keyword harvesting runs on source → target ad group pairs instead of campaigns: pick the pairs first, then build the
  // rule (its form adds Match type bid adjustment, and its criteria have no action: the action is the harvest).
  const isHarvest = ruleType?.id === "keyword-harvesting";
  const [step, setStep] = useState<"pairs" | "builder" | "campaigns">(isHarvest ? "pairs" : "builder");
  const [pairs, setPairs] = useState<HarvestPair[]>(MOCK_HARVEST_PAIRS);
  const [pickedPairs, setPickedPairs] = useState<Set<string>>(() => new Set(MOCK_HARVEST_PAIRS.slice(0, 5).map((p) => p.id)));
  const [matchAdjust, setMatchAdjust] = useState<MatchAdjustments>(DEFAULT_MATCH_ADJUST);
  const addCriteria = () => {
    setCriteria((prev) => [...prev, createCriteria(prev.length + 1)]);
  };

  const renumber = (list: RuleCriteria[]) => list.map((c, i) => ({ ...c, priority: i + 1 }));
  // Reversible: remove it, offer Undo that puts it back in the same place (§23).
  const removeCriteria = (id: string) => {
    const index = criteria.findIndex((c) => c.id === id);
    const item = criteria[index];
    if (!item) return;
    removeWithUndo({
      label: "Criteria removed",
      detail: item.name || `Criteria ${item.priority}`,
      remove: () => setCriteria((prev) => renumber(prev.filter((c) => c.id !== id))),
      restore: () => setCriteria((prev) => renumber(insertAt(prev, index, item))),
      restoredLabel: "Criteria restored",
    });
  };

  const duplicateCriteria = (id: string) => {
    setCriteria((prev) => {
      const source = prev.find((c) => c.id === id);
      if (!source) return prev;
      const dup: RuleCriteria = {
        ...source,
        id: generateId(),
        priority: prev.length + 1,
        name: `${source.name} (Copy)`,
        conditions: source.conditions.map((c) => ({ ...c, id: generateId() })),
      };
      return [...prev, dup];
    });
  };

  // Priority: move a criteria to another place in the order (1 = checked first); the rest renumber around it.
  const moveCriteria = (id: string, toPriority: number) =>
    setCriteria((prev) => {
      const from = prev.findIndex((c) => c.id === id);
      const to = Math.max(0, Math.min(prev.length - 1, toPriority - 1));
      if (from < 0 || from === to) return prev;
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return renumber(next);
    });

  const updateCriteria = (id: string, updates: Partial<RuleCriteria>) => {
    setCriteria((prev) => prev.map((c) => (c.id === id ? { ...c, ...updates } : c)));
  };

  const addCondition = (criteriaId: string) => {
    setCriteria((prev) =>
      prev.map((c) => (c.id === criteriaId ? { ...c, conditions: [...c.conditions, createCondition()] } : c))
    );
  };

  const removeCondition = (criteriaId: string, conditionId: string) => {
    const crit = criteria.find((c) => c.id === criteriaId);
    const index = crit?.conditions.findIndex((co) => co.id === conditionId) ?? -1;
    const cond = crit?.conditions[index];
    if (!crit || !cond) return;
    const set = (fn: (list: RuleCondition[]) => RuleCondition[]) =>
      setCriteria((prev) => prev.map((c) => (c.id === criteriaId ? { ...c, conditions: fn(c.conditions) } : c)));
    removeWithUndo({
      label: "Condition removed",
      detail: `${cond.metric.toUpperCase()} ${cond.operator.replace(/_/g, " ")} ${cond.value}`,
      remove: () => set((list) => list.filter((co) => co.id !== conditionId)),
      restore: () => set((list) => insertAt(list, index, cond)),
      restoredLabel: "Condition restored",
    });
  };

  const updateCondition = (criteriaId: string, conditionId: string, updates: Partial<RuleCondition>) => {
    setCriteria((prev) =>
      prev.map((c) =>
        c.id === criteriaId
          ? { ...c, conditions: c.conditions.map((co) => (co.id === conditionId ? { ...co, ...updates } : co)) }
          : c
      )
    );
  };

  // Unsaved work is guarded (§12.3): anything typed here asks before a stray click takes you away.
  const initial = useRef(JSON.stringify({ ruleName, criteria }));
  const dirty = JSON.stringify({ ruleName, criteria }) !== initial.current;
  const guard = useLeaveGuard(dirty, "This automation isn't saved yet — its name and criteria will be lost if you leave.");
  const [savingDraft, setSavingDraft] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const point = useRequirementFocus();
  const handleSaveDraft = async () => {
    if (savingDraft) return;
    setSavingDraft(true);
    try {
      await mockRequest();
      toast.success("Draft saved", { description: `${ruleName || "Untitled automation"} · find it under Automation › Drafts` });
      initial.current = JSON.stringify({ ruleName, criteria });
      navigate("/advertising/rules/applied?tab=draft");
    } catch {
      toast.error("Draft wasn't saved", { description: "Nothing was lost — try again." });
    } finally {
      setSavingDraft(false);
    }
  };

  // Build breadcrumb items
  const breadcrumbItems = [
    { label: "Advertising", href: "/advertising" },
    { label: "Automation", href: "/advertising/rules/agents" },
    { label: "Agents", href: "/advertising/rules/agents" },
    ...(ruleType ? [{ label: ruleType.name }] : []),
    { label: isEdit ? "Edit Automation" : (preset?.name || "Create Automation") },
  ];

  const handleApplyRule = () => {
    toast.success(isEdit ? "Automation updated" : "Automation is live", { description: `${ruleName || "Untitled automation"} · first run at the next scheduled time` });
    navigate("/advertising/rules/applied");
  };

  return (
    <AppLayout>
      <div className="flex min-h-full flex-col gap-6">
        <PageHeader
          title={isEdit ? "Edit Automation" : "Create Automation"}
          subtitle={
            step === "campaigns"
              ? "Select campaigns to apply this automation to"
              : step === "pairs"
              ? `${ruleType?.name} · pick the ad group pairs to harvest between`
              : preset
              ? `${ruleType?.name} · from the ${preset.name} template`
              : ruleType
              ? `${ruleType.name} · custom automation`
              : "Define conditions, actions, and apply to campaigns"
          }
        />

        {step === "pairs" ? (
          <HarvestPairs
            pairs={pairs}
            onPairsChange={setPairs}
            picked={pickedPairs}
            onPickedChange={setPickedPairs}
            onBack={() => guard(() => (window.history.length > 1 ? navigate(-1) : navigate("/advertising/rules/agents")))}
            onNext={() => setStep("builder")}
            onSaveDraft={handleSaveDraft}
          />
        ) : step === "builder" ? (
          <div className="flex flex-1 flex-col gap-6 [&_.bg-field]:bg-card">
            {/* Basic Information */}
            <Card>
              <CardContent className="space-y-3 px-4 py-3.5">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-heading text-xs font-semibold text-foreground">Basic information</h3>
                  <label className="flex cursor-pointer items-center gap-2 text-2xs text-muted-foreground">
                    <span>{status ? "Active" : "Paused"}</span>
                    <Switch checked={status} onCheckedChange={setStatus} aria-label="Automation status" />
                  </label>
                </div>
                <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,0.8fr)_minmax(0,1.1fr)_minmax(0,1.1fr)]">
                  <div className="space-y-1">
                    <Label htmlFor="rule-name" className="text-2xs font-medium text-muted-foreground">Automation name</Label>
                    <Input
                      className="h-8 text-xs md:text-xs"
                      id="rule-name"
                      value={ruleName}
                      onChange={(e) => { setRuleName(e.target.value); if (nameError && e.target.value.trim()) setNameError(null); }}
                      onBlur={() => setNameError(ruleName.trim() ? null : "Give the automation a name, like “Cut bids on high ACOS”")}
                      placeholder="e.g. Cut bids on high ACOS"
                      aria-invalid={nameError ? true : undefined}
                      aria-describedby={nameError ? "rule-name-error" : undefined}
                    />
                    {nameError && <p id="rule-name-error" className="text-2xs text-destructive">{nameError}</p>}
                  </div>
                  <div className="space-y-1">
                    <Label className="text-2xs font-medium text-muted-foreground">Lookback</Label>
                    <Select value={lookback} onValueChange={setLookback}>
                      <SelectTrigger className="h-8 px-2.5 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {lookbackOptions.map((o) => (
                          <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-2xs font-medium text-muted-foreground">Active dates</Label>
                    <RuleDateRange value={dateRange} onChange={changeRange} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-2xs font-medium text-muted-foreground">Frequency</Label>
                    <FrequencyPicker value={frequency} onChange={setFrequency} />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Advanced Settings */}
            <Collapsible open={advancedOpen} onOpenChange={setAdvancedOpen}>
              <Card>
                <CardContent className="py-3 px-5">
                  <CollapsibleTrigger className="flex items-center gap-2 w-full">
                    {advancedOpen ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                    <span className="font-heading text-sm font-semibold text-foreground">Advanced Settings</span>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="space-y-5 pt-4">
                    {isHarvest && <MatchTypeAdjust value={matchAdjust} onChange={setMatchAdjust} />}
                    <div className="space-y-1.5">
                      <Label className="text-xs">Exclude Automation on</Label>
                      <p className="text-2xs text-muted-foreground">You can select “exclude automation” dates only within the date range above. Other dates won’t be selectable.</p>
                      <ExcludeDates range={dateRange} value={excluded} onChange={setExcluded} />
                    </div>
                  </CollapsibleContent>
                </CardContent>
              </Card>
            </Collapsible>

            {/* Criteria Information */}
            <Card>
              <CardContent className="pt-5 pb-4 px-5 space-y-4">
                <h3 className="font-heading text-sm font-semibold text-foreground">Criteria Information</h3>

                {/* Info banner */}
                <div className="flex items-start gap-2 rounded-md border border-primary/20 bg-primary/[0.08] px-3 py-2.5">
                  <Info className="h-4 w-4 text-primary-text mt-0.5 shrink-0" />
                  <p className="prose-ui text-xs text-muted-foreground">
                    Define criteria with conditions and actions. Criteria are evaluated in priority order — the first matching criteria's action will be executed.
                  </p>
                </div>

                {/* Criteria Blocks */}
                <div className="space-y-4">
                  <AnimatePresence initial={false}>
                  {criteria.map((crit) => (
                    <motion.div key={crit.id} layout="position" {...itemMotion}>
                    <CriteriaBlock
                      criteria={crit}
                      total={criteria.length}
                      onMove={(to) => moveCriteria(crit.id, to)}
                      onUpdate={(updates) => updateCriteria(crit.id, updates)}
                      onDuplicate={() => duplicateCriteria(crit.id)}
                      onDelete={() => removeCriteria(crit.id)}
                      onAddCondition={() => addCondition(crit.id)}
                      onRemoveCondition={(condId) => removeCondition(crit.id, condId)}
                      onUpdateCondition={(condId, updates) => updateCondition(crit.id, condId, updates)}
                      canDelete={criteria.length > 1}
                      showAction={!isHarvest}
                    />
                    </motion.div>
                  ))}
                  </AnimatePresence>
                </div>

                <Button variant="outline" size="sm" onClick={addCriteria}>
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                  Add Criteria
                </Button>
              </CardContent>
            </Card>

            {/* Flow footer, as in the Campaign Creator: Back on the left, the next step on the right. */}
            <StepFooter
              onBack={isHarvest ? () => setStep("pairs") : () => guard(() => (window.history.length > 1 ? navigate(-1) : navigate("/advertising/rules/applied")))}
              backLabel={isHarvest ? "Harvest pairs" : "Back"}
              onNext={isHarvest ? handleApplyRule : () => setStep("campaigns")}
              step={{ current: isHarvest ? 2 : 1, total: 2, label: "Build the automation" }}
              draft={isEdit ? undefined : { onSave: handleSaveDraft }}
              nextFinal={isHarvest}
              nextAction={isHarvest ? () => mockRequest() : undefined}
              nextMorph={isHarvest ? (isEdit ? { working: "Updating", done: "Updated" } : { working: "Activating", done: "Activated" }) : undefined}
              nextLabel={isHarvest ? (isEdit ? "Update Automation" : "Apply Automation") : isEdit ? "Update campaigns" : "Choose campaigns"}
              nextDisabled={!ruleName.trim()}
              reason="Name the automation to continue"
              onPointReason={() => { setNameError("Give the automation a name, like “Cut bids on high ACOS”"); point("#rule-name"); }}
            />
          </div>
        ) : (
          <RuleCampaignSelector
            isEdit={isEdit}
            onBack={() => setStep("builder")}
            onSaveDraft={handleSaveDraft}
            onApplyRule={handleApplyRule}
            ruleName={ruleName}
          />
        )}
      </div>
</AppLayout>
  );
}

function CriteriaBlock({
  criteria,
  total,
  onMove,
  onUpdate,
  onDuplicate,
  onDelete,
  onAddCondition,
  onRemoveCondition,
  onUpdateCondition,
  canDelete,
  showAction = true,
}: {
  criteria: RuleCriteria;
  total: number;
  onMove: (toPriority: number) => void;
  onUpdate: (updates: Partial<RuleCriteria>) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onAddCondition: () => void;
  onRemoveCondition: (condId: string) => void;
  onUpdateCondition: (condId: string, updates: Partial<RuleCondition>) => void;
  canDelete: boolean;
  /** Keyword harvesting criteria only say when to harvest; the action is the harvest itself. */
  showAction?: boolean;
}) {
  return (
    <div data-criteria className="rounded-lg border border-border bg-card p-4 space-y-3">
      {/* Header */}
      <div className="flex items-center gap-3">
        {/* Priority: pick its place in the order, or nudge it up / down. */}
        <div className="flex shrink-0 items-center gap-0.5">
          <Select value={String(criteria.priority)} onValueChange={(v) => onMove(Number(v))}>
            <SelectTrigger className="h-8 w-[58px] gap-1 px-2.5 text-xs font-semibold tabular-nums text-primary-text" aria-label={`Priority ${criteria.priority} of ${total}`} title="Priority — 1 is checked first">
              {criteria.priority}
            </SelectTrigger>
            <SelectContent className="min-w-[58px]">
              {Array.from({ length: total }, (_, i) => i + 1).map((n) => (
                <SelectItem key={n} value={String(n)} className="text-xs tabular-nums">
                  {n}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex flex-col">
            <button type="button" className="flex h-4 w-5 items-center justify-center rounded text-muted-foreground hover:bg-hover hover:text-foreground disabled:pointer-events-none disabled:opacity-30" disabled={criteria.priority === 1} onClick={() => onMove(criteria.priority - 1)} aria-label="Move up (higher priority)" title="Move up">
              <ChevronUp className="h-3 w-3" />
            </button>
            <button type="button" className="flex h-4 w-5 items-center justify-center rounded text-muted-foreground hover:bg-hover hover:text-foreground disabled:pointer-events-none disabled:opacity-30" disabled={criteria.priority === total} onClick={() => onMove(criteria.priority + 1)} aria-label="Move down (lower priority)" title="Move down">
              <ChevronDown className="h-3 w-3" />
            </button>
          </div>
        </div>
        <Input
          value={criteria.name}
          onChange={(e) => onUpdate({ name: e.target.value })}
          className="h-8 flex-1 text-sm"
          aria-label={`Criteria ${criteria.priority} name`}
          placeholder="e.g. High ACOS, low orders"
        />
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={(e) => { cloneFlight(e.currentTarget.closest<HTMLElement>("[data-criteria]")); onDuplicate(); }} title="Duplicate Criteria">
            <Copy className="h-3.5 w-3.5" />
          </Button>
          {canDelete && (
            <HoldButton variant="icon" onConfirm={onDelete} aria-label="Hold to delete this criteria">
              <Trash2 className="h-3.5 w-3.5" />
            </HoldButton>
          )}
        </div>
      </div>

      <Separator />

      {/* Conditions */}
      <div className="space-y-2">
        <span className="text-xs font-medium text-muted-foreground">Conditions</span>
        {criteria.conditions.map((cond, i) => (
          <div key={cond.id} className="flex items-center gap-2">
            {i > 0 && <span className="text-xs text-muted-foreground w-8 text-center">AND</span>}
            {i === 0 && <span className="text-xs text-muted-foreground w-8 text-center">IF</span>}
            <Select value={cond.metric} onValueChange={(v) => onUpdateCondition(cond.id, { metric: v })}>
              <SelectTrigger className="h-8 w-[130px] text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                {metricOptions.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={cond.operator} onValueChange={(v) => onUpdateCondition(cond.id, { operator: v })}>
              <SelectTrigger className="h-8 w-[150px] text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                {operatorOptions.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={cond.valueType} onValueChange={(v) => onUpdateCondition(cond.id, { valueType: v })}>
              <SelectTrigger className="h-8 w-[150px] text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                {valueTypeOptions.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Input
              type="number"
              value={cond.value}
              onChange={(e) => onUpdateCondition(cond.id, { value: parseFloat(e.target.value) || 0 })}
              className="h-8 w-20 text-xs"
              aria-label={cond.operator === "between" ? "Minimum value" : "Value"}
              placeholder={cond.operator === "between" ? "Min" : undefined}
            />
            {cond.operator === "between" && (
              <>
                <span className="text-xs text-muted-foreground">and</span>
                <Input
                  type="number"
                  value={cond.maxValue ?? 0}
                  onChange={(e) => onUpdateCondition(cond.id, { maxValue: parseFloat(e.target.value) || 0 })}
                  className="h-8 w-20 text-xs"
                  aria-label="Maximum value"
                  placeholder="Max"
                />
              </>
            )}
            {criteria.conditions.length > 1 && (
              <HoldButton variant="icon" onConfirm={() => onRemoveCondition(cond.id)} aria-label="Hold to remove this condition">
                <X className="h-3.5 w-3.5" />
              </HoldButton>
            )}
          </div>
        ))}
        <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={onAddCondition}>
          <Plus className="mr-1 h-3 w-3" />
          Add Condition
        </Button>
      </div>

      {showAction && <Separator />}

      {/* Action */}
      {showAction && <div className="space-y-2">
        <span className="text-xs font-medium text-muted-foreground">Action</span>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground w-8 text-center">THEN</span>
          <Select value={criteria.action.type} onValueChange={(v) => onUpdate({ action: { ...criteria.action, type: v } })}>
            <SelectTrigger className="h-8 w-[230px] text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {actionOptions.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
            </SelectContent>
          </Select>
          {!NO_AMOUNT_ACTIONS.includes(criteria.action.type) && (
            <Input
              type="number"
              value={criteria.action.value}
              onChange={(e) => onUpdate({ action: { ...criteria.action, value: parseFloat(e.target.value) || 0 } })}
              className="h-8 w-20 text-xs"
              aria-label="Action amount"
            />
          )}
        </div>
      </div>}
    </div>
  );
}

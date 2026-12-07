import { useEffect, useRef, useState } from "react";
import { mockRequest } from "@/lib/mockApi";
import { useLeaveGuard } from "@/hooks/useLeaveGuard";
import { DisabledReason } from "@/components/kit/DisabledReason";
import { StepIndicator } from "@/components/kit/StepIndicator";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Eye } from "lucide-react";
import { toast } from "@/lib/toast";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { RuleCampaignSelector } from "@/components/advertising/RuleCampaignSelector";
import { RuleFlow, blockSummary, FLOW_BLOCKS } from "@/components/rules/canvas/RuleFlow";
import { DryRunPanel } from "@/components/rules/canvas/DryRunPanel";
import { suggestionChips } from "@/data/mockRules";
import {
  draftFromTemplate, dryRun, emptyDraft, isReady, oneLiner, understand,
  type BlockKey, type DryRun, type RuleDraft,
} from "@/data/ruleDraft";
import { cn } from "@/lib/utils";
import { HoldButton } from "@/components/motion/HoldButton";
import { BackButton } from "@/components/kit/BackButton";
import { AskAanButton } from "@/components/aan/AskAanButton";
import { useAan, useAanResponder } from "@/components/aan/AanContext";

import { AanWord } from "@/components/aan/AanWord";
const NO_FLASH: Record<BlockKey, number> = { when: 0, scope: 0, if: 0, then: 0, guard: 0 };

/** The dotted canvas behind the flow: an inline SVG pattern (no gradients). */
const DOTS = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='18' height='18'%3E%3Ccircle cx='1' cy='1' r='1' fill='%23a3a8c3' fill-opacity='0.35'/%3E%3C/svg%3E")`;

/**
 * Create a rule with Aan: an empty canvas that fills in as you talk. The rule is a flow of five blocks
 * (WHEN → APPLIES TO → IF → THEN → GUARDRAILS); Aan, in the app's side panel, turns sentences into blocks, every block can be edited by
 * hand, "Preview impact" dry-runs it, then you pick campaigns and save it as a draft or activate it.
 */
export default function RuleCanvas() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const templateId = params.get("template");
  const initialPrompt = params.get("prompt");

  const [draft, setDraft] = useState<RuleDraft>(() => (templateId ? draftFromTemplate(templateId) : emptyDraft()));
  const [flash, setFlash] = useState<Record<BlockKey, number>>(NO_FLASH);
  const [preview, setPreview] = useState<DryRun | null>(null);
  const [step, setStep] = useState<"build" | "campaigns">("build");
  const [editingName, setEditingName] = useState(false);
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const beforeEdit = useRef<RuleDraft | null>(null);

  const { openAan, addMessage } = useAan();
  const lightUp = (blocks: BlockKey[]) => setFlash((f) => blocks.reduce((acc, b) => ({ ...acc, [b]: acc[b] + 1 }), { ...f }));

  /** Applies one chat message to the canvas and returns Aan's reply. (The side panel shows Aan thinking first.) */
  const apply = (text: string) => {
    const r = understand(text, draftRef.current);
    draftRef.current = r.draft;
    setDraft(r.draft);
    lightUp(r.changed);
    if (r.changed.length) setPreview(null);
    return r.followUps.length ? `${r.reply}\n\nTry: ${r.followUps.map((f) => `"${f}"`).join(" · ")}` : r.reply;
  };

  /** Runs the dry run and returns Aan's summary of it. */
  const previewReply = () => {
    const res = dryRun(draftRef.current);
    setPreview(res);
    return `If it ran now, it would change ${res.wouldChange.toLocaleString()} of ${res.evaluated.toLocaleString()} ${res.entityLabel} and leave ${res.wouldSkip.toLocaleString()} alone. A few examples are on the canvas. Happy with it? Say "Choose campaigns", "Make it gentler" or "Add a guardrail".`;
  };

  // The Aan side panel drives the canvas while this page is open: every message builds or edits the flow.
  const onChat = (text: string): string => {
    if (/^choose campaigns$/i.test(text)) {
      if (!isReady(draftRef.current)) return "The rule needs a condition and an action before you choose campaigns.";
      setStep("campaigns");
      return "Pick the campaigns this rule should run on — they're on the page now.";
    }
    if (/^preview( the)? impact$/i.test(text)) {
      if (!isReady(draftRef.current)) return "Finish the rule first (a condition and an action), then I can preview its impact.";
      return previewReply();
    }
    if (/^make it gentler$/i.test(text)) {
      const a = draftRef.current.actions.find((x) => x.value !== undefined);
      return apply(a ? `make it ${Math.max(1, Math.round((a.value ?? 10) / 2))}${a.unit === "$" ? "" : "%"}` : "at most 2 changes a week");
    }
    if (/^add a guardrail$/i.test(text)) return apply(draftRef.current.actions.some((a) => a.type === "raise_bid") ? "never go above $3" : "never go below $0.20 and at most 2 changes a week");
    return apply(text);
  };
  useAanResponder(onChat);

  const welcome = templateId
    ? `I've set up a ${draftFromTemplate(templateId).name}: ${oneLiner(draftFromTemplate(templateId))}.\n\nChange anything by telling me, or click a block on the canvas. Try: "Make it 15%" · "Only on weekdays" · "Never go below $0.20"`
    : `Hi! What should this rule do? Describe it the way you'd tell a colleague — I'll build it on the canvas as we go.\n\nTry: ${suggestionChips.slice(0, 4).map((c) => `"${c}"`).join(" · ")}`;
  const askAan = (prompt?: string) =>
    openAan({ context: { page: "Rule builder", detail: draftRef.current.name }, welcome, prompt, autoSend: !!prompt });

  // Open Aan beside the canvas once (with the prompt from the Rules home, sent straight away).
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    askAan(initialPrompt ?? undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Hand edits: apply instantly; when the block's editor closes, Aan notes the change in the chat.
  const onEdit = (next: RuleDraft, block: BlockKey) => {
    if (!beforeEdit.current) beforeEdit.current = draftRef.current;
    setDraft(next);
    setPreview(null);
    void block;
  };
  const onEditDone = (block: BlockKey) => {
    const before = beforeEdit.current;
    beforeEdit.current = null;
    if (!before) return;
    const was = blockSummary(before, block);
    const now = blockSummary(draftRef.current, block);
    if (was === now) return;
    const label = FLOW_BLOCKS.find((b) => b.key === block)!.eyebrow.toUpperCase();
    addMessage(`Noted — ${label} is now: ${now}.`, "assistant");
  };

  const runPreview = () => {
    if (!isReady(draft)) return;
    addMessage("Preview the impact", "user");
    addMessage(previewReply(), "assistant");
  };

  const saveDraft = () => {
    setSaved(true);
    toast.success("Draft saved", { description: `${draft.name} · find it under Rules › Drafts` });
    navigate("/advertising/rules/applied?tab=draft");
  };
  const activate = () => {
    setSaved(true);
    toast.success("Rule is live", { description: `${draft.name} — first run ${draft.schedule.frequency === "hourly" ? "within the hour" : `at ${draft.schedule.time ?? "09:00"}`}` });
    navigate("/advertising/rules/applied");
  };

  const ready = isReady(draft);
  const empty = !draft.conditions.length && !draft.actions.length && !draft.schedule.frequency && !draft.scope.entity;
  // Leaving a half-built rule asks first (§12.3); saving or activating clears it.
  const [saved, setSaved] = useState(false);
  const guard = useLeaveGuard(!empty && !saved, "This rule isn't saved yet — the canvas and your chat with Aan will be lost if you leave.");
  const continueWhy = !draft.conditions.length ? "Add a condition to continue" : !draft.actions.length ? "Add an action to continue" : "Finish the rule to continue";

  return (
    <AppLayout fullBleed>
      <div className="flex h-full min-h-0">
        {/* Canvas */}
        <section className="flex min-w-0 flex-1 flex-col">
          {/* Top bar */}
          <div className="flex flex-wrap items-center gap-3 border-b border-border bg-card px-5 py-2.5">
            <BackButton size="xs" onClick={() => (step === "campaigns" ? setStep("build") : guard(() => navigate("/advertising/rules/agents")))}>
              {step === "campaigns" ? "Back to rule" : "Rules"}
            </BackButton>
            <span className="h-4 w-px bg-border" aria-hidden />
            {editingName ? (
              <input
                autoFocus
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                onBlur={() => setEditingName(false)}
                onKeyDown={(e) => e.key === "Enter" && setEditingName(false)}
                className="h-7 min-w-[220px] rounded-md border border-primary/40 bg-card px-2 text-sm font-semibold outline-none ring-2 ring-primary/15"
                aria-label="Rule name"
              />
            ) : (
              <button type="button" onClick={() => setEditingName(true)} className="rounded-md px-1.5 py-0.5 text-sm font-semibold text-foreground hover:bg-hover" title="Rename">
                {draft.name}
              </button>
            )}
            <span className="rounded-full bg-muted px-2 py-0.5 text-2xs font-medium text-muted-foreground">Draft</span>
            <StepIndicator current={step === "build" ? 1 : 2} total={2} label={step === "build" ? "Build the rule" : "Choose campaigns"} className="ml-2 w-48" />
            <div className="ml-auto flex items-center gap-1.5">
              <AskAanButton onClick={() => askAan()} className="mr-1" />
              {step === "build" ? (
                <>
                  <DisabledReason id="canvas-why" reason={empty ? "Describe the rule to Aan, or click a block to start" : !ready ? continueWhy : null} className="mr-1" />
                  <Button variant="ghost" size="xs" className="gap-1.5" onClick={runPreview} disabled={!ready}>
                    <Eye className="h-3.5 w-3.5" /> Preview impact
                  </Button>
                  <HoldButton tone="primary" size="xs" disabled={empty} aria-describedby={empty ? "canvas-why" : undefined} doneLabel="Draft saved" onConfirm={() => mockRequest().then(saveDraft)}>Save draft</HoldButton>
                  <Button size="xs" className="gap-1.5" onClick={() => setStep("campaigns")} disabled={!ready} aria-describedby={ready ? undefined : "canvas-why"}>
                    Continue <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </>
              ) : (
                <HoldButton tone="primary" size="xs" doneLabel="Draft saved" onConfirm={() => mockRequest().then(saveDraft)}>Save draft</HoldButton>
              )}
            </div>
          </div>

          {step === "build" ? (
            <div className="relative min-h-0 flex-1 overflow-auto bg-background" style={{ backgroundImage: DOTS }} data-rule-canvas>
              <div className="flex min-h-full flex-col px-6 py-8">
                {/* the rule in one line */}
                <div className="mx-auto mb-6 max-w-3xl text-center">
                  <p className="text-2xs font-semibold uppercase tracking-wider text-faint">The rule</p>
                  <p className={cn("mt-1 text-sm", ready ? "text-foreground" : "text-muted-foreground")}>
                    {empty ? <>Describe your rule to <AanWord /> in the side panel, or click a block to start by hand.</> : oneLiner(draft)}
                  </p>
                </div>

                <div className="my-auto">
                  <RuleFlow draft={draft} flash={flash} onEdit={onEdit} onEditDone={onEditDone} />
                </div>

                {preview && (
                  <div className="mt-8">
                    <DryRunPanel result={preview} onClose={() => setPreview(null)} onContinue={() => setStep("campaigns")} />
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="min-h-0 flex-1 overflow-auto bg-background p-6">
              <RuleCampaignSelector onBack={() => setStep("build")} onSaveDraft={saveDraft} onApplyRule={activate} ruleName={draft.name} />
            </div>
          )}
        </section>
      </div>
    </AppLayout>
  );
}

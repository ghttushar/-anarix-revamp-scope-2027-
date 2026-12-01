import { useCallback, useEffect, useRef, useState } from "react";
import { mockRequest } from "@/lib/mockApi";
import { useLeaveGuard } from "@/hooks/useLeaveGuard";
import { DisabledReason } from "@/components/kit/DisabledReason";
import { StepIndicator } from "@/components/kit/StepIndicator";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Eye, Save } from "lucide-react";
import { toast } from "@/lib/toast";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { RuleCampaignSelector } from "@/components/advertising/RuleCampaignSelector";
import { RuleFlow, blockSummary, FLOW_BLOCKS } from "@/components/rules/canvas/RuleFlow";
import { AanRuleChat, type ChatMessage } from "@/components/rules/canvas/AanRuleChat";
import { DryRunPanel } from "@/components/rules/canvas/DryRunPanel";
import { suggestionChips } from "@/data/mockRules";
import {
  draftFromTemplate, dryRun, emptyDraft, isReady, oneLiner, understand, uid,
  type BlockKey, type DryRun, type RuleDraft,
} from "@/data/ruleDraft";
import { cn } from "@/lib/utils";
import { MorphButton } from "@/components/motion/MorphButton";

const PHASE_MS = 2000; // Aan shows "Thinking…" then "Working…" for 2s each before it answers
const NO_FLASH: Record<BlockKey, number> = { when: 0, scope: 0, if: 0, then: 0, guard: 0 };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The dotted canvas behind the flow: an inline SVG pattern (no gradients). */
const DOTS = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='18' height='18'%3E%3Ccircle cx='1' cy='1' r='1' fill='%23a3a8c3' fill-opacity='0.35'/%3E%3C/svg%3E")`;

/**
 * Create a rule with Aan: an empty canvas that fills in as you talk. The rule is a flow of five blocks
 * (WHEN → APPLIES TO → IF → THEN → GUARDRAILS); Aan (right) turns sentences into blocks, every block can be edited by
 * hand, "Preview impact" dry-runs it, then you pick campaigns and save it as a draft or activate it.
 */
export default function RuleCanvas() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const templateId = params.get("template");
  const initialPrompt = params.get("prompt");

  const [draft, setDraft] = useState<RuleDraft>(() => (templateId ? draftFromTemplate(templateId) : emptyDraft()));
  const [flash, setFlash] = useState<Record<BlockKey, number>>(NO_FLASH);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    templateId
      ? { id: uid("m"), role: "assistant", text: `I've set up a ${draftFromTemplate(templateId).name}: ${oneLiner(draftFromTemplate(templateId))}.\n\nChange anything by telling me, or click a block on the canvas.` }
      : { id: uid("m"), role: "assistant", text: "Hi! What should this rule do? Describe it the way you'd tell a colleague — I'll build it on the canvas as we go." },
  ]);
  const [phase, setPhase] = useState<"thinking" | "working" | null>(null);
  const [followUps, setFollowUps] = useState<string[]>(() => (templateId ? ["Make it 15%", "Only on weekdays", "Never go below $0.20"] : suggestionChips.slice(0, 4)));
  const [preview, setPreview] = useState<DryRun | null>(null);
  const [step, setStep] = useState<"build" | "campaigns">("build");
  const [editingName, setEditingName] = useState(false);
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const beforeEdit = useRef<RuleDraft | null>(null);

  const say = (role: ChatMessage["role"], text: string, note = false) => setMessages((m) => [...m, { id: uid("m"), role, text, note }]);
  const lightUp = (blocks: BlockKey[]) => setFlash((f) => blocks.reduce((acc, b) => ({ ...acc, [b]: acc[b] + 1 }), { ...f }));

  /** Aan's beat: thinking, then working, then the answer. */
  const think = async () => {
    setPhase("thinking");
    await sleep(PHASE_MS);
    setPhase("working");
    await sleep(PHASE_MS);
    setPhase(null);
  };

  const send = useCallback(async (text: string) => {
    say("user", text);
    setFollowUps([]);
    await think();
    const r = understand(text, draftRef.current);
    setDraft(r.draft);
    lightUp(r.changed);
    if (r.changed.length) setPreview(null);
    say("assistant", r.reply);
    setFollowUps(r.followUps);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Arrived with a prompt from the Rules home: send it straight away (once).
  const sentInitial = useRef(false);
  useEffect(() => {
    if (initialPrompt && !sentInitial.current) {
      sentInitial.current = true;
      void send(initialPrompt);
    }
  }, [initialPrompt, send]);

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
    say("assistant", `Noted — ${label} is now: ${now}.`, true);
  };

  const runPreview = async () => {
    if (!isReady(draft)) return;
    say("user", "Preview the impact");
    setFollowUps([]);
    await think();
    const res = dryRun(draftRef.current);
    setPreview(res);
    say(
      "assistant",
      `If it ran now, it would change ${res.wouldChange.toLocaleString()} of ${res.evaluated.toLocaleString()} ${res.entityLabel} and leave ${res.wouldSkip.toLocaleString()} alone. A few examples are on the canvas. Happy with it? Choose the campaigns next.`
    );
    setFollowUps(["Choose campaigns", "Make it gentler", "Add a guardrail"]);
  };

  const onChat = (text: string) => {
    if (/^choose campaigns$/i.test(text)) return setStep("campaigns");
    if (/^preview( the)? impact$/i.test(text)) return void runPreview();
    if (/^make it gentler$/i.test(text)) {
      const a = draftRef.current.actions.find((x) => x.value !== undefined);
      return void send(a ? `make it ${Math.max(1, Math.round((a.value ?? 10) / 2))}${a.unit === "$" ? "" : "%"}` : "at most 2 changes a week");
    }
    if (/^add a guardrail$/i.test(text)) return void send(draftRef.current.actions.some((a) => a.type === "raise_bid") ? "never go above $3" : "never go below $0.20 and at most 2 changes a week");
    void send(text);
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
            <Button variant="ghost" size="xs" className="gap-1 text-muted-foreground" onClick={() => (step === "campaigns" ? setStep("build") : guard(() => navigate("/advertising/rules/agents")))}>
              <ArrowLeft className="h-3.5 w-3.5" /> {step === "campaigns" ? "Back to rule" : "Rules"}
            </Button>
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
              {step === "build" ? (
                <>
                  <DisabledReason id="canvas-why" reason={empty ? "Describe the rule to Aan, or click a block to start" : !ready ? continueWhy : null} className="mr-1" />
                  <Button variant="ghost" size="xs" className="gap-1.5" onClick={runPreview} disabled={!ready || !!phase}>
                    <Eye className="h-3.5 w-3.5" /> Preview impact
                  </Button>
                  <MorphButton variant="outline" size="xs" className="gap-1.5" icon={<Save className="h-3.5 w-3.5" />} label="Save draft" workingLabel="Saving" doneLabel="Draft saved" doneMs={800} disabled={empty} aria-describedby={empty ? "canvas-why" : undefined} onAction={() => mockRequest()} onDone={saveDraft} />
                  <Button size="xs" className="gap-1.5" onClick={() => setStep("campaigns")} disabled={!ready} aria-describedby={ready ? undefined : "canvas-why"}>
                    Continue <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </>
              ) : (
                <MorphButton variant="outline" size="xs" className="gap-1.5" icon={<Save className="h-3.5 w-3.5" />} label="Save draft" workingLabel="Saving" doneLabel="Draft saved" doneMs={800} onAction={() => mockRequest()} onDone={saveDraft} />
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
                    {empty ? "Describe your rule to Aan on the right, or click a block to start by hand." : oneLiner(draft)}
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

        {/* Aan */}
        <AanRuleChat messages={messages} phase={phase} followUps={followUps} onSend={onChat} />
      </div>
    </AppLayout>
  );
}

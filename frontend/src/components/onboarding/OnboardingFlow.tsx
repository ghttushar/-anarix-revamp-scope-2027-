import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { AnarixLogo } from "@/components/branding/AnarixLogo";
import { StepIndicator, ReasonMark, WithReason } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { AanSays } from "@/components/states/AanSays";
import { useAccounts } from "@/contexts/AccountContext";
import { useSession } from "@/contexts/SessionContext";
import { useTrial } from "@/contexts/TrialContext";
import { useMarketplace } from "@/contexts/MarketplaceContext";
import { toast } from "@/lib/toast";
import { EASE } from "@/lib/motion";
import { StepWorkspace } from "./StepWorkspace";
import { StepWhereYouSell } from "./StepWhereYouSell";
import { AmazonConnect } from "./AmazonConnect";
import { WalmartConnect } from "./WalmartConnect";
import { StepReview } from "./StepReview";
import { buildAccounts, emptyDraft, importCount, STEP_LABEL, stepsFor, useDraft, type Draft, type StepId } from "./draft";

export const ONBOARDING_DRAFT_KEY = "anarix_onboarding_draft";

/** What Ann says at the top of each step: one line of why, never instructions the form already shows. */
function aanLine(step: StepId, d: Draft, first?: string): string {
  switch (step) {
    case "workspace":
      return `Hi ${first ?? "there"}, I'm Ann. Let's set up your workspace; it takes about five minutes, and I'll take it from there.`;
    case "where":
      return "Tell me where you sell and how. I'll only ask for what's needed there, nothing more.";
    case "amazon":
      return d.markets.amazon === "hybrid"
        ? "You sell both ways, so there are two quick sign-ins: one for your seller account, one for vendor. Each brings your ads along too."
        : "Just a quick Amazon sign-in. I'll find your stores and ad accounts on my own, and I only ever read your data.";
    case "walmart":
      return "Walmart keeps sales and ads apart, so they connect separately. Do what you can now; anything else can wait.";
    case "review":
      return importCount(d) ? "Here's everything I found. Pick where to start, leave out anything you don't need, and I'll take it from here." : "Nothing's connected yet. That's fine; go back, or look around with demo data first.";
  }
}

const SUBTITLE: Record<StepId, string> = {
  workspace: "Name it and set how reports count days and money.",
  where: "Pick your marketplaces. You can add more later.",
  amazon: "Sign in to Amazon once for each region you sell in.",
  walmart: "Connect what you use. Skip anything you don't.",
  review: "Check what's coming in and where you'll start.",
};

/**
 * The onboarding journey, also used (mode "add", no workspace step) when adding an account from Settings › Accounts.
 * The draft is saved on every change, so a reload comes back to the same step.
 */
export function OnboardingFlow({ mode = "onboard", preset }: { mode?: "onboard" | "add"; preset?: "amazon" | "walmart" }) {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const { user, workspace, setWorkspace, signOut } = useSession();
  const { addAccounts, addAccount, completeOnboarding, clearAccounts } = useAccounts();
  const { startSync } = useTrial();
  const { setMarketplace } = useMarketplace();
  const key = mode === "add" ? `${ONBOARDING_DRAFT_KEY}:add:${preset ?? "any"}` : ONBOARDING_DRAFT_KEY;
  const { draft, patch, reset } = useDraft(key, () =>
    emptyDraft(workspace ?? { name: "", timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "America/New_York", currency: "USD" }, preset),
  );
  const steps = useMemo(() => stepsFor(draft, mode), [draft, mode]);
  const idx = Math.max(0, steps.indexOf(draft.step));
  const step = steps[idx];
  const [nameError, setNameError] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [dir, setDir] = useState(1);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [step]);

  const go = (to: number) => {
    setDir(to > idx ? 1 : -1);
    patch({ step: steps[Math.max(0, Math.min(steps.length - 1, to))] });
  };

  const amazonFound = draft.found.some((a) => a.marketplace === "amazon");
  const walmartFound = draft.found.some((a) => a.marketplace === "walmart") || !!draft.walmartConnect;
  const blocked: string | null =
    step === "where" && !draft.markets.amazon && !draft.markets.walmart ? "Pick at least one marketplace" : step === "review" && importCount(draft) === 0 ? "Connect at least one account first" : null;

  const nextLabel =
    step === "review" ? (mode === "add" ? "Add accounts" : "Import & start syncing") : step === "amazon" && !amazonFound ? "Skip Amazon for now" : step === "walmart" && !walmartFound ? "Skip Walmart for now" : "Continue";

  const finish = async () => {
    const { accounts, select } = buildAccounts(draft);
    if (!accounts.length) return;
    setFinishing(true);
    await new Promise((r) => window.setTimeout(r, reduce ? 0 : 900));
    addAccounts(accounts, select);
    const first = accounts.find((a) => a.id === select?.accountId) ?? accounts[0];
    setMarketplace(first.marketplace);
    reset();
    if (mode === "add") {
      toast.success(`${accounts.length} ${accounts.length === 1 ? "account" : "accounts"} added`, { description: "Syncing now; numbers land within a couple of hours." });
      navigate("/settings/accounts", { replace: true });
      return;
    }
    setWorkspace(draft.workspace);
    completeOnboarding();
    startSync();
    navigate("/profitability/dashboard", { replace: true });
  };

  const next = () => {
    if (step === "workspace") {
      if (!draft.workspace.name.trim()) {
        setNameError("Give your workspace a name, like your brand");
        return;
      }
      setWorkspace(draft.workspace);
    }
    if (blocked) return;
    if (step === "review") finish();
    else go(idx + 1);
  };

  const skipToDemo = () => {
    clearAccounts();
    addAccount({ marketplace: "walmart", kind: "seller", accountType: "seller", merchantName: "Demo Store", merchantId: "DEMO123", region: "US", status: "connected", lastSync: new Date().toISOString() });
    setMarketplace("walmart");
    setWorkspace(draft.workspace.name ? draft.workspace : { ...draft.workspace, name: "Demo Brand" });
    reset();
    completeOnboarding();
    startSync();
    navigate("/profitability/dashboard", { replace: true });
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* top bar */}
      <header className="sticky top-0 z-20 border-b border-border bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1080px] items-center gap-6 px-6">
          <AnarixLogo className="h-6 w-auto" />
          <div className="ml-auto flex items-center gap-1">
            {mode === "onboard" ? (
              <>
                {step !== "workspace" && (
                  <Button variant="text" size="xs" onClick={skipToDemo}>
                    Explore with demo data
                  </Button>
                )}
                <Button
                  variant="text"
                  size="xs"
                  onClick={() => {
                    signOut();
                    navigate("/login", { replace: true });
                  }}
                >
                  Sign out
                </Button>
              </>
            ) : (
              <Button variant="ghost" size="icon-sm" onClick={() => navigate("/settings/accounts")} aria-label="Close and go back to accounts">
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* step */}
      <main className="mx-auto w-full max-w-[760px] flex-1 px-6 pb-32 pt-10">
        <AnimatePresence mode="wait" initial={false} custom={dir}>
          <motion.div
            key={step}
            initial={reduce ? { opacity: 0 } : { opacity: 0, x: 24 * dir }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, x: -24 * dir }}
            transition={{ duration: 0.28, ease: EASE }}
          >
            <AanSays key={`aan-${step}`} text={aanLine(step, draft, user?.firstName)} size="sm" className="mb-6 max-w-[560px]" />
            <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground">{STEP_LABEL[step]}</h1>
            <p className="mb-6 mt-1 text-sm text-muted-foreground">{SUBTITLE[step]}</p>
            {step === "workspace" && (
              <StepWorkspace
                draft={draft}
                patch={(p) => {
                  setNameError(null);
                  patch(p);
                }}
                nameError={nameError}
              />
            )}
            {step === "where" && <StepWhereYouSell draft={draft} patch={patch} lockTo={mode === "add" ? preset : undefined} />}
            {step === "amazon" && <AmazonConnect draft={draft} patch={patch} />}
            {step === "walmart" && <WalmartConnect draft={draft} patch={patch} />}
            {step === "review" && <StepReview draft={draft} patch={patch} onBack={() => go(steps.indexOf(draft.markets.amazon ? "amazon" : "walmart"))} />}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* footer */}
      <footer className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background/90 backdrop-blur">
        {/* Back · step counter (centred, the same spot as every flow footer) · Next */}
        <div className="mx-auto grid h-16 max-w-[960px] grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 px-6">
          <div>
            {idx > 0 && (
              <Button variant="ghost" onClick={() => go(idx - 1)}>
                <ArrowLeft className="h-4 w-4" /> Back
              </Button>
            )}
          </div>
          <StepIndicator current={idx + 1} total={steps.length} label={STEP_LABEL[step]} className="w-[240px]" />
          <div className="flex items-center justify-end gap-3">
            <WithReason reason={blocked}>
              <Button onClick={next} disabled={!!blocked} loading={finishing}>
                <ReasonMark show={!!blocked} />{nextLabel} {step !== "review" && <ArrowRight className="h-4 w-4" />}
              </Button>
            </WithReason>
          </div>
        </div>
      </footer>
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Check, ChevronDown, Globe, Lock, RotateCcw, ShieldCheck } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { AnarixLogo } from "@/components/branding/AnarixLogo";
import { MarketplaceMark } from "@/components/layout/MarketplaceMark";
import { AanMascot } from "@/components/aan/AanMascot";
import { useSession } from "@/contexts/SessionContext";
import { ERROR_COPY, type ConnectError } from "@/lib/onboarding/mockDiscovery";
import { EASE } from "@/lib/motion";
import { cn } from "@/lib/utils";

/*
  A simulated marketplace authorization, styled in our own kit (not a copy of Amazon's or Walmart's pages), so the
  prototype can walk the real sequence:
    1. sign in on the marketplace (its host shown in a fake address bar)
    2. allow Anarix the listed access
    3. (Amazon) sign in to the ads console and allow campaign management
    4. "authorizing" while the code is exchanged (Amazon's code lasts 5 minutes)
  `run` does the discovery; it may throw. The "Simulate" menu (or sessionStorage anx-fail-next) shows the error cases.
*/

export interface ConsentProvider {
  marketplace: "amazon" | "walmart";
  /** "Seller Central", "Vendor Central", "Walmart Marketplace". */
  product: string;
  host: string;
  /** e.g. "North America · US, CA, MX, BR" */
  scopeLabel: string;
  permissions: string[];
  /** Also sign in to the ads console (Amazon). */
  ads?: boolean;
}

type Stage = "signin" | "allow" | "ads" | "authorizing" | "error";

export function ConsentSheet<T>({
  open,
  onOpenChange,
  provider,
  run,
  onDone,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  provider: ConsentProvider;
  run: () => Promise<T>;
  onDone: (result: T) => void;
}) {
  const reduce = useReducedMotion();
  const { user } = useSession();
  const [stage, setStage] = useState<Stage>("signin");
  const [simulate, setSimulate] = useState<"none" | ConnectError>("none");
  const [error, setError] = useState<ConnectError>("code-expired");
  const [left, setLeft] = useState(300);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    if (open) {
      setStage("signin");
      setLeft(300);
    }
  }, [open]);
  useEffect(() => {
    if (stage !== "authorizing" && stage !== "allow" && stage !== "ads") return;
    const t = window.setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(t);
  }, [stage]);

  const authorize = async () => {
    setStage("authorizing");
    try {
      if (simulate !== "none") {
        await new Promise((r) => window.setTimeout(r, 1200));
        throw Object.assign(new Error(simulate), { code: simulate });
      }
      const result = await run();
      if (!alive.current) return;
      onDone(result);
      onOpenChange(false);
    } catch (e) {
      if (!alive.current) return;
      const code = (e as { code?: ConnectError }).code;
      setError(code && code in ERROR_COPY ? code : "code-expired");
      setStage("error");
    }
  };

  const steps: Stage[] = provider.ads ? ["signin", "allow", "ads", "authorizing"] : ["signin", "allow", "authorizing"];
  const at = Math.max(0, steps.indexOf(stage === "error" ? "authorizing" : stage));
  const host = stage === "ads" ? "advertising.amazon.com" : provider.host;
  const mm = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;

  return (
    <Dialog open={open} onOpenChange={(o) => stage !== "authorizing" && onOpenChange(o)}>
      <DialogContent className="flex max-w-[480px] flex-col gap-0 overflow-hidden p-0">
        <DialogTitle className="sr-only">Connect {provider.product}</DialogTitle>
        <DialogDescription className="sr-only">A simulated authorization for the prototype.</DialogDescription>
        {/* fake browser bar */}
        <div className="flex items-center gap-2 border-b border-border bg-muted/50 px-4 py-2.5 pr-12">
          <Lock className="h-3 w-3 text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate font-mono text-2xs text-muted-foreground">https://{host}/apps/authorize/consent</span>
          <span className="rounded-full border border-dashed border-border px-1.5 py-px text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Simulated</span>
        </div>

        {/* progress */}
        <div className="flex gap-1 px-6 pt-5">
          {steps.map((s, i) => (
            <span key={s} className={cn("h-1 flex-1 rounded-full transition-colors", i < at || (i === at && stage !== "error") ? "bg-primary" : stage === "error" && i === at ? "bg-destructive" : "bg-track")} />
          ))}
        </div>

        <div className="relative min-h-[300px] px-6 pb-6 pt-5">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={stage}
              initial={reduce ? false : { opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduce ? undefined : { opacity: 0, x: -12 }}
              transition={{ duration: 0.22, ease: EASE }}
            >
              {stage === "signin" && (
                <>
                  <Pair marketplace={provider.marketplace} />
                  <h3 className="mt-4 text-base font-semibold text-foreground">Sign in to {provider.product}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Use the login that owns the account. On Amazon that's the primary user or an admin; others can't authorize.
                  </p>
                  <div className="mt-4 flex items-center gap-3 rounded-lg border border-border p-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-xs font-medium text-foreground">
                      {(user?.firstName?.[0] ?? "Y").toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-foreground">{user?.email ?? "you@brand.com"}</span>
                      <span className="block text-2xs text-muted-foreground">{provider.scopeLabel}</span>
                    </span>
                  </div>
                  <Button className="mt-5 w-full" onClick={() => setStage("allow")}>
                    Continue as {user?.firstName ?? "you"} <ArrowRight className="h-4 w-4" />
                  </Button>
                </>
              )}

              {stage === "allow" && (
                <Allow
                  title={`Allow Anarix to access ${provider.product}?`}
                  items={provider.permissions}
                  onAllow={() => (provider.ads ? setStage("ads") : authorize())}
                  onCancel={() => onOpenChange(false)}
                  timer={mm}
                />
              )}

              {stage === "ads" && (
                <Allow
                  title="Allow Anarix to manage your Amazon Ads?"
                  items={["Read campaign, keyword and search-term reports", "Change bids, budgets and campaign status (with Editor access)", "One profile per country is shared with Anarix"]}
                  onAllow={authorize}
                  onCancel={() => onOpenChange(false)}
                  timer={mm}
                  note="Signed in to the ads console with the same login. If your ads live under a different login, use that one here."
                />
              )}

              {stage === "authorizing" && (
                <div className="flex flex-col items-center pt-6 text-center">
                  <AanMascot state="working" size={48} />
                  <h3 className="mt-4 text-base font-semibold text-foreground">Authorizing…</h3>
                  <p className="mt-1 max-w-[300px] text-xs text-muted-foreground">
                    Exchanging the code and looking up every country and ad profile on this account. Don't close this window.
                  </p>
                  <p className="mt-4 font-mono text-2xs text-muted-foreground">Code valid for {mm}</p>
                </div>
              )}

              {stage === "error" && (
                <div className="flex flex-col items-center pt-4 text-center">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                    <Globe className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 text-base font-semibold text-foreground">{ERROR_COPY[error].title}</h3>
                  <p className="mt-1 max-w-[340px] text-xs text-muted-foreground">{ERROR_COPY[error].body}</p>
                  <div className="mt-6 flex gap-2">
                    <Button variant="outline" onClick={() => onOpenChange(false)}>
                      Close
                    </Button>
                    <Button
                      onClick={() => {
                        setSimulate("none");
                        setLeft(300);
                        setStage("signin");
                      }}
                    >
                      <RotateCcw className="h-4 w-4" /> Try again
                    </Button>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* prototype-only: pick an error case */}
        <div className="flex items-center justify-between border-t border-border bg-muted/30 px-6 py-2 text-2xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5" /> Anarix never sees your marketplace password.
          </span>
          <DropdownMenu>
            <DropdownMenuTrigger className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-hover hover:text-foreground">
              {simulate === "none" ? "Simulate" : "Simulating"} <ChevronDown className="h-3 w-3" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuLabel className="text-2xs">Prototype: how should this attempt end?</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={simulate} onValueChange={(v) => setSimulate(v as typeof simulate)}>
                <DropdownMenuRadioItem value="none" className="text-xs">Success</DropdownMenuRadioItem>
                {(Object.keys(ERROR_COPY) as ConnectError[]).map((k) => (
                  <DropdownMenuRadioItem key={k} value={k} className="text-xs">
                    {ERROR_COPY[k].title}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Pair({ marketplace }: { marketplace: "amazon" | "walmart" }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-card">
        <MarketplaceMark marketplace={marketplace} size={20} />
      </span>
      <span className="flex gap-1" aria-hidden>
        {[0, 1, 2].map((i) => (
          <span key={i} className="st-slot h-1 w-1 rounded-full bg-muted-foreground" style={{ animationDelay: `${i * 0.18}s` }} />
        ))}
      </span>
      <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-card p-2">
        <AnarixLogo variant="symbol" className="h-5 w-5" />
      </span>
    </div>
  );
}

function Allow({ title, items, onAllow, onCancel, timer, note }: { title: string; items: string[]; onAllow: () => void; onCancel: () => void; timer: string; note?: string }) {
  return (
    <>
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      <ul className="mt-4 space-y-2.5">
        {items.map((it) => (
          <li key={it} className="flex items-start gap-2.5 text-xs text-foreground">
            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
            {it}
          </li>
        ))}
      </ul>
      {note && <p className="mt-4 rounded-md bg-muted/60 px-3 py-2 text-2xs text-muted-foreground">{note}</p>}
      <div className="mt-6 flex items-center gap-2">
        <span className="mr-auto font-mono text-2xs text-muted-foreground">Expires in {timer}</span>
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button onClick={onAllow}>Allow</Button>
      </div>
    </>
  );
}

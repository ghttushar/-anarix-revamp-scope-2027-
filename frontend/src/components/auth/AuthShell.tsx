import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Eye, EyeOff } from "lucide-react";
import { AnarixLogo } from "@/components/branding/AnarixLogo";
import { AanMascot } from "@/components/aan/AanMascot";
import { DotCanvas } from "@/components/states/DotCanvas";
import { Ink } from "@/components/states/parts";
import { MarketplaceMark } from "@/components/layout/MarketplaceMark";
import { Input } from "@/components/ui/input";
import { EASE } from "@/lib/motion";
import { cn } from "@/lib/utils";

const PROOF = [
  "Ads, sales and fees for Amazon and Walmart, in one place.",
  "Ann watches your accounts overnight and tells you what changed.",
  "Profit per ASIN, after fees, ads and cost of goods.",
  "Automations that move bids while you sleep, with a full history.",
];

/**
 * The frame for every signed-out screen: a calm brand panel (the dot field, Ann, a rotating line about the product)
 * and the form on the right. `aside` replaces the panel's headline when a screen has something more useful to say.
 */
export function AuthShell({ title, subtitle, children, footer, headline }: { title: ReactNode; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode; headline?: ReactNode }) {
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const t = window.setInterval(() => setI((n) => (n + 1) % PROOF.length), 4200);
    return () => window.clearInterval(t);
  }, [reduce]);

  return (
    <div className="flex min-h-screen bg-background">
      {/* brand panel */}
      <aside className="relative isolate hidden w-[44%] max-w-[620px] flex-col justify-between overflow-hidden border-r border-border bg-card p-10 lg:flex">
        <DotCanvas mode="drift" tone="primary" className="-z-10" />
        <div aria-hidden className="absolute -left-24 -top-24 -z-10 h-80 w-80 rounded-full bg-[radial-gradient(circle,hsl(var(--primary)/0.12),transparent_65%)]" />
        <AnarixLogo className="h-7 w-auto self-start" />
        <div>
          <motion.span initial={reduce ? false : { y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.5, ease: EASE }} className="mb-6 inline-block">
            <AanMascot state="idle" size={56} />
          </motion.span>
          <h1 className="max-w-md font-heading text-3xl font-semibold leading-tight tracking-tight text-foreground">
            {headline ?? (
              <>
                Every marketplace, <Ink>one calm view</Ink>.
              </>
            )}
          </h1>
          <div className="relative mt-3 h-10 max-w-md">
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={i}
                initial={reduce ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.35, ease: EASE }}
                className="absolute inset-0 text-sm text-muted-foreground"
              >
                {PROOF[i]}
              </motion.p>
            </AnimatePresence>
          </div>
        </div>
        <div className="flex items-center gap-3 text-2xs text-muted-foreground">
          <span className="flex items-center gap-2">
            <MarketplaceMark marketplace="amazon" size={14} />
            <MarketplaceMark marketplace="walmart" size={13} />
          </span>
          Connects to Amazon Seller &amp; Vendor Central, Amazon Ads, Walmart Marketplace and Walmart Connect.
        </div>
      </aside>

      {/* form */}
      <main className="flex flex-1 flex-col">
        <div className="flex items-center p-6 lg:hidden">
          <AnarixLogo className="h-6 w-auto" />
        </div>
        <div className="flex flex-1 items-center justify-center px-6 py-10">
          <motion.div initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: EASE }} className="w-full max-w-[380px]">
            <h2 className="font-heading text-2xl font-semibold tracking-tight text-foreground">{title}</h2>
            {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
            <div className="mt-7">{children}</div>
          </motion.div>
        </div>
        {footer && <div className="px-6 pb-6 text-center text-2xs text-muted-foreground">{footer}</div>}
      </main>
    </div>
  );
}

/** A password input with a show / hide eye. Pass the usual input props. */
export function PasswordInput({ className, ...props }: React.ComponentProps<"input">) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={show ? "text" : "password"} className={cn("pr-10", className)} />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
        aria-label={show ? "Hide password" : "Show password"}
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

/** How strong a password is, as 0–4 plus the next thing to add. */
export function passwordStrength(pw: string): { score: number; tip: string } {
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 14) score++;
  const tip =
    pw.length < 8 ? "Use at least 8 characters" : score < 2 ? "Mix upper and lower case" : score < 3 ? "Add a number" : score < 4 ? "Add a symbol, or make it longer" : "Strong password";
  return { score, tip };
}

export function StrengthMeter({ value }: { value: string }) {
  const { score, tip } = passwordStrength(value);
  if (!value) return null;
  return (
    <div className="mt-2 flex items-center gap-2" aria-live="polite">
      <div className="flex flex-1 gap-1">
        {[0, 1, 2, 3].map((n) => (
          <span key={n} className={cn("h-1 flex-1 rounded-full transition-colors", n < score ? (score < 2 ? "bg-destructive" : score < 3 ? "bg-warning" : "bg-success") : "bg-track")} />
        ))}
      </div>
      <span className="w-40 text-right text-2xs text-muted-foreground">{tip}</span>
    </div>
  );
}

export function TermsLine() {
  return (
    <>
      By continuing you agree to Anarix's{" "}
      <a href="#" className="underline underline-offset-2 hover:text-foreground">
        Terms
      </a>{" "}
      and{" "}
      <a href="#" className="underline underline-offset-2 hover:text-foreground">
        Privacy Policy
      </a>
      .
    </>
  );
}

/** Blur-checks only once something's typed: leaving an empty field (or clicking a link) never shows an error; submit still checks everything. */
export function softBind<K extends string>(v: { bind: (k: K, value: string) => { onBlur: () => void; onInput: (e: React.FormEvent<HTMLInputElement | HTMLTextAreaElement>) => void } }, k: K, value: string) {
  const b = v.bind(k, value);
  return { ...b, onBlur: () => value && b.onBlur() };
}

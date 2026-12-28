import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { LifeBuoy, Lock, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AanMascot } from "@/components/aan/AanMascot";
import { AanWord } from "@/components/aan/AanWord";
import { EASE } from "@/lib/motion";
import { Ink, StatePill, StateStage } from "./parts";

const TUCKED = [
  { n: 48, label: "campaigns" },
  { n: 12, label: "automations" },
  { n: 9, label: "reports" },
];

/** A thin crescent moon and a few hand-placed stars, above the field's own twinkle. */
function NightSky() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
      <svg className="absolute right-[14%] top-[12%] h-14 w-14 opacity-80" viewBox="0 0 48 48">
        <defs>
          <mask id="st-moon">
            <rect width="48" height="48" fill="white" />
            <circle cx="31" cy="18" r="15" fill="black" />
          </mask>
        </defs>
        <circle cx="24" cy="24" r="16" fill="hsl(var(--primary) / 0.35)" mask="url(#st-moon)" />
      </svg>
      {[
        { l: "16%", t: "18%", d: 0 },
        { l: "24%", t: "62%", d: 1.1 },
        { l: "78%", t: "58%", d: 0.6 },
        { l: "70%", t: "30%", d: 1.8 },
      ].map((s, i) => (
        <span key={i} className="st-twinkle absolute text-[10px] text-primary/60" style={{ left: s.l, top: s.t, animationDelay: `${s.d}s` }}>
          ✦
        </span>
      ))}
    </div>
  );
}

/** Plan expired: every page shows this until the plan is renewed. Polite, a little quirky, very reassuring. */
export function PlanExpiredStage() {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const [stir, setStir] = useState(false);
  return (
    <StateStage
      dots="muted"
      field="stars"
      below={<NightSky />}
      pill={<StatePill tone="muted">Plan paused</StatePill>}
      hero={
        // hovering near Ann wakes it a little
        <div
          className="relative flex h-36 w-52 items-end justify-center"
          onPointerEnter={() => setStir(true)}
          onPointerLeave={() => setStir(false)}
        >
          <span aria-hidden className="absolute bottom-3 h-5 w-24 rounded-full bg-primary/20 shadow-[inset_0_-3px_0_hsl(var(--primary)/0.18)]" />
          <motion.span
            className="st-breathe relative mb-5 inline-flex"
            animate={stir && !reduce ? { rotate: [-2, 3, -2] } : { rotate: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
          >
            <AanMascot state="idle" size={58} interactive={false} staticEyes sleeping={stir ? "peek" : true} />
          </motion.span>
          {!stir &&
            [0, 1, 2].map((i) => (
              <span
                key={i}
                aria-hidden
                className="st-zzz"
                style={{ right: 34 - i * 8, top: 20 + i * 6, fontSize: 14 + i * 5, animationDelay: `${i * 0.9}s` }}
              >
                z
              </span>
            ))}
          <AnimatePresence>
            {stir && (
              <motion.span
                initial={{ opacity: 0, y: 6, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4 }}
                transition={{ duration: 0.25, ease: EASE }}
                className="absolute right-0 top-3 rounded-xl rounded-bl-sm border border-border bg-card px-2 py-1 text-2xs italic text-muted-foreground shadow-sm"
              >
                …five more minutes?
              </motion.span>
            )}
          </AnimatePresence>
        </div>
      }
      title={<>Your plan is taking a little <Ink>nap</Ink>.</>}
      body={
        <>
          Nothing's lost. Every campaign, automation and report is tucked in exactly where you left it. Renew whenever you're
          ready and <AanWord /> picks up mid-sentence.
        </>
      }
      actions={
        <>
          <Button onClick={() => navigate("/settings/billing/plans")} className="gap-1.5">
            <RotateCw className="h-3.5 w-3.5" /> Renew my plan
          </Button>
          <Button variant="outline" onClick={() => window.open("mailto:support@anarix.ai?subject=Renewing%20my%20plan", "_self")} className="gap-1.5">
            <LifeBuoy className="h-3.5 w-3.5" /> Talk to support
          </Button>
        </>
      }
      footnote="Billing questions? Real humans, quick replies. No hold music, promise."
    >
      <ul className="flex items-stretch gap-2" aria-label="Safely kept">
        {TUCKED.map((t) => (
          <li key={t.label} className="flex items-center gap-2 rounded-xl border border-border bg-card/80 px-3 py-2 text-left backdrop-blur">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-primary-text">
              <Lock className="h-3 w-3" />
            </span>
            <span className="leading-tight">
              <span className="block font-heading text-sm font-semibold tabular-nums text-foreground">{t.n} {t.label}</span>
              <span className="block text-2xs text-muted-foreground">tucked in safe</span>
            </span>
          </li>
        ))}
      </ul>
    </StateStage>
  );
}

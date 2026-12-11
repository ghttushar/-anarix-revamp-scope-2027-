import { useEffect, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Check, Loader2 } from "lucide-react";
import { AanMascot } from "@/components/aan/AanMascot";
import { AanWord } from "@/components/aan/AanWord";
import { BrandBadge, ShopifyIcon } from "@/components/layout/MarketplaceMark";
import { cn } from "@/lib/utils";
import { Ink, StatePill, StateStage, StatusTicker } from "./parts";

const LINES = [
  "Counting carts, not chickens…",
  "Teaching your ROAS to roar…",
  "Herding SKUs into tidy rows…",
  "Reconciling refunds with their feelings…",
  "Making your margins marginally prettier…",
  "Asking every ad where the money went…",
  "Un-tangling a very long list of orders…",
];

const STAGES = [
  { label: "Orders", until: 30 },
  { label: "Ads", until: 58 },
  { label: "Fees", until: 82 },
  { label: "Inventory", until: 100 },
];

const TALLIES = [
  { label: "Orders", target: 12480 },
  { label: "Ad clicks", target: 86310 },
  { label: "Fees matched", target: 3912 },
];

export function TikTokMark({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path fill="currentColor" d="M16.6 3c.3 2.2 1.6 3.7 3.9 3.9v3.1c-1.4.1-2.7-.3-3.9-1.1v5.9c0 3.6-2.6 6.2-6 6.2-3.3 0-5.9-2.6-5.9-5.8 0-3.5 3-6.2 6.7-5.7v3.2c-1.8-.5-3.6.7-3.6 2.5 0 1.5 1.2 2.7 2.8 2.7 1.7 0 2.9-1.2 2.9-3.1V3h3.1z" />
    </svg>
  );
}

const SOURCES: { key: string; icon: ReactNode }[] = [
  { key: "amazon", icon: <BrandBadge brand="amazon" selected size={15} /> },
  { key: "walmart", icon: <BrandBadge brand="walmart" selected size={14} /> },
  { key: "shopify", icon: <ShopifyIcon size={15} color="#95BF47" /> },
  { key: "tiktok", icon: <span className="text-foreground"><TikTokMark /></span> },
];

/** Creeps to 97% and waits there — the last 3% is always shy. */
function useCreep() {
  const [p, setP] = useState(4);
  useEffect(() => {
    const id = window.setInterval(() => setP((v) => (v >= 97 ? 97 : Math.min(97, v + Math.max(0.4, (97 - v) * 0.06)))), 420);
    return () => window.clearInterval(id);
  }, []);
  return Math.floor(p);
}

const R = 98; // orbit radius
const RING = 62; // progress ring radius

/** Aan's orb inside a progress ring, with the four marketplaces orbiting and streaming packets in. */
function SyncOrbit({ pct }: { pct: number }) {
  const reduce = useReducedMotion();
  const circ = 2 * Math.PI * RING;
  const spin = reduce ? {} : { animate: { rotate: 360 }, transition: { duration: 60, repeat: Infinity, ease: "linear" as const } };
  const unspin = reduce ? {} : { animate: { rotate: -360 }, transition: { duration: 60, repeat: Infinity, ease: "linear" as const } };
  return (
    <div className="relative h-[232px] w-[232px]">
      {/* orbit track */}
      <div aria-hidden className="absolute inset-[18px] rounded-full border border-dashed border-border" />
      <svg aria-hidden viewBox="0 0 232 232" className="absolute inset-0 -rotate-90">
        <circle cx="116" cy="116" r={RING} fill="none" stroke="hsl(var(--border))" strokeWidth="3" />
        <motion.circle
          cx="116"
          cy="116"
          r={RING}
          fill="none"
          stroke="hsl(var(--primary))"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={circ}
          animate={{ strokeDashoffset: circ * (1 - pct / 100) }}
          transition={{ duration: 0.4, ease: [0.65, 0, 0.35, 1] }}
          style={{ filter: "drop-shadow(0 0 6px hsl(var(--primary) / 0.45))" }}
        />
      </svg>
      <motion.div className="absolute inset-0" {...spin}>
        {SOURCES.map((s, i) => {
          const a = i * 90 + 45;
          return (
            <div key={s.key}>
              {/* packets streaming along the spoke, from the source into the orb */}
              {!reduce && (
                <div aria-hidden className="absolute left-1/2 top-1/2 h-0 w-0" style={{ transform: `rotate(${a}deg)` }}>
                  {[0, 1, 2].map((k) => (
                    <motion.span
                      key={k}
                      className="absolute -top-[2px] h-1 w-1 rounded-full bg-primary"
                      animate={{ x: [R - 20, RING + 6], opacity: [0, 1, 0] }}
                      transition={{ duration: 1.4, repeat: Infinity, delay: k * 0.47 + i * 0.2, ease: [0.55, 0, 0.45, 1] }}
                    />
                  ))}
                </div>
              )}
              <div className="absolute left-1/2 top-1/2 h-0 w-0" style={{ transform: `rotate(${a}deg) translateX(${R}px) rotate(${-a}deg)` }}>
                <motion.span
                  className="absolute -left-4 -top-4 flex h-8 w-8 items-center justify-center rounded-full border border-border bg-card shadow-[0_6px_16px_-8px_hsl(var(--foreground)/0.35)]"
                  {...unspin}
                >
                  {s.icon}
                </motion.span>
              </div>
            </div>
          );
        })}
      </motion.div>
      <div className="absolute inset-0 flex items-center justify-center">
        <AanMascot state="working" size={64} progress={pct} />
      </div>
    </div>
  );
}

function StageTrack({ pct }: { pct: number }) {
  return (
    <ol className="flex items-center gap-1.5" aria-label="Sync stages">
      {STAGES.map((s, i) => {
        const from = i === 0 ? 0 : STAGES[i - 1].until;
        const done = pct >= s.until;
        const active = !done && pct >= from;
        return (
          <li key={s.label} className="flex items-center gap-1.5">
            {i > 0 && <span aria-hidden className={cn("h-px w-5 transition-colors", pct >= from ? "bg-primary/60" : "bg-border")} />}
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-2xs transition-colors",
                done ? "border-primary/30 bg-primary/10 text-primary-text" : active ? "border-primary/40 bg-card text-foreground" : "border-border bg-card/60 text-muted-foreground",
              )}
            >
              {done ? <Check className="h-3 w-3" /> : active ? <Loader2 className="h-3 w-3 animate-spin text-primary-text" /> : <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />}
              {s.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Data syncing: blocks every page until the first sync lands. */
export function SyncingStage() {
  const pct = useCreep();
  return (
    <StateStage
      scan
      field="flow"
      pill={<StatePill>Syncing · {pct}%</StatePill>}
      hero={<SyncOrbit pct={pct} />}
      title={<>Good things come to those who <Ink>sync</Ink>.</>}
      body={
        <>
          <AanWord /> is carrying every order, ad and penny across. The app unlocks the moment the last row lands, no
          refresh needed. We'll swing the doors open for you.
        </>
      }
      footnote={pct >= 97 ? "Almost there. The last 3% is always a little shy." : "First numbers in about 1–2 hours, full history within a day. Amazon shares the last 60 days of ads."}
    >
      <StageTrack pct={pct} />
      <dl className="mt-4 grid grid-cols-3 gap-6">
        {TALLIES.map((t) => (
          <div key={t.label} className="flex flex-col items-center">
            <dd className="font-heading text-lg font-semibold tabular-nums text-foreground">{Math.round((pct / 97) * t.target).toLocaleString()}</dd>
            <dt className="text-2xs uppercase tracking-wide text-muted-foreground">{t.label}</dt>
          </div>
        ))}
      </dl>
      <StatusTicker lines={LINES} className="mt-3 w-full max-w-sm" />
    </StateStage>
  );
}

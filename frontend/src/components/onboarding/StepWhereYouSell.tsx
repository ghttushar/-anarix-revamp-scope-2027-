import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check } from "lucide-react";
import { MarketplaceMark } from "@/components/layout/MarketplaceMark";
import { EASE } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { ChoiceTile } from "./parts";
import type { Draft, SellMode } from "./draft";

type Mp = "amazon" | "walmart";

const MARKETS: { id: Mp; name: string; body: string }[] = [
  { id: "amazon", name: "Amazon", body: "Sales and ads, from Seller or Vendor Central." },
  { id: "walmart", name: "Walmart", body: "Sales from Marketplace or Supplier One, ads from Walmart Connect." },
];

/** How a brand sells, in plain words first; the marketplace's own term (3P / 1P) is only a small tag. */
const WAYS = (mp: Mp): { id: SellMode; title: string; body: string; tag: string }[] => {
  const name = mp === "amazon" ? "Amazon" : "Walmart";
  return [
    {
      id: "3p",
      title: "I sell to shoppers",
      body: mp === "amazon" ? "You list products and handle orders in Seller Central. FBA counts too." : "You list products and handle orders in Walmart Seller Center.",
      tag: "Seller · 3P",
    },
    {
      id: "1p",
      title: `${name} buys from me`,
      body: `${name} sends you purchase orders and sells your products itself.`,
      tag: mp === "amazon" ? "Vendor · 1P" : "Supplier · 1P",
    },
    { id: "hybrid", title: "Both", body: "Some products you sell yourself, some it buys. We'll connect both as one brand.", tag: "Hybrid" },
  ];
};

/** Step 2: which marketplaces, then, for each, one plain question: how do you sell there? */
export function StepWhereYouSell({ draft, patch, lockTo }: { draft: Draft; patch: (p: Partial<Draft>) => void; lockTo?: Mp }) {
  const reduce = useReducedMotion();
  const markets = MARKETS.filter((m) => !lockTo || m.id === lockTo);
  const toggle = (mp: Mp) => {
    const next = { ...draft.markets };
    if (next[mp]) delete next[mp];
    else next[mp] = "3p";
    patch({ markets: next });
  };
  const chosen = markets.filter((m) => draft.markets[m.id]);

  return (
    <div className="space-y-8">
      {!lockTo && (
        <div>
          <div className="grid gap-3 sm:grid-cols-2">
            {markets.map((m) => (
              <ChoiceTile
                key={m.id}
                selected={!!draft.markets[m.id]}
                onClick={() => toggle(m.id)}
                icon={<MarketplaceMark marketplace={m.id} size={18} />}
                title={m.name}
                body={m.body}
              />
            ))}
          </div>
          <p className="mt-3 text-2xs text-muted-foreground">Shopify and TikTok Shop are coming soon.</p>
        </div>
      )}

      <AnimatePresence initial={false}>
        {chosen.map((m) => (
          <motion.section
            key={m.id}
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: 8 }}
            transition={{ duration: 0.25, ease: EASE }}
          >
            <h3 className="mb-2.5 flex items-center gap-2 text-sm font-medium text-foreground">
              <MarketplaceMark marketplace={m.id} size={15} />
              How do you sell on {m.name}?
            </h3>
            <div role="radiogroup" aria-label={`How you sell on ${m.name}`} className="grid gap-2 sm:grid-cols-3">
              {WAYS(m.id).map((w) => {
                const on = draft.markets[m.id] === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => patch({ markets: { ...draft.markets, [m.id]: w.id } })}
                    className={cn(
                      "flex flex-col items-start gap-1.5 rounded-xl border bg-card p-3.5 text-left transition-[border-color,box-shadow,background-color] duration-200",
                      on ? "border-primary/60 bg-primary/[0.03] shadow-[0_0_0_3px_hsl(var(--primary)/0.10)]" : "border-border hover:border-primary/30 hover:bg-hover/40",
                    )}
                  >
                    <span className="flex w-full items-center gap-2">
                      <span className="flex-1 text-xs font-medium text-foreground">{w.title}</span>
                      <span
                        aria-hidden
                        className={cn("flex h-3.5 w-3.5 items-center justify-center rounded-full border transition-colors", on ? "border-primary bg-primary text-primary-foreground" : "border-border")}
                      >
                        {on && <Check className="h-2 w-2" strokeWidth={3.5} />}
                      </span>
                    </span>
                    <span className="text-2xs leading-relaxed text-muted-foreground">{w.body}</span>
                    <span className="mt-auto pt-1 text-2xs font-medium text-muted-foreground/80">{w.tag}</span>
                  </button>
                );
              })}
            </div>
          </motion.section>
        ))}
      </AnimatePresence>
    </div>
  );
}

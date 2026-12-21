import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { EASE } from "@/lib/motion";
import { useAan } from "@/components/aan";
import { AanWord } from "@/components/aan/AanWord";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Plus, ShieldCheck } from "lucide-react";
import {
  AnxBudget, AnxCatalog, AnxDashboard, AnxDelta, AnxPause, AnxRefresh, AnxSearch, AnxSort, AnxSparkle, AnxTargeting,
} from "@/components/icons";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AanMascot } from "@/components/aan/AanMascot";
import {
  appliedRules, ruleTypes, suggestionChips, templatesOf,
  type RuleTemplate, type RuleTypeTemplate,
} from "@/data/mockRules";
import { cn } from "@/lib/utils";

const draftCount = appliedRules.filter((r) => r.status === "draft").length;

/** Each rule type's mark: an icon and a mood (bids peach, budgets teal, stopping things plum, stock sky, growth lilac). */
const TYPE_MARK: Record<string, { icon: ReactNode; tone: string }> = {
  inventory: { icon: <AnxCatalog className="h-4 w-4" />, tone: "pf-tone-sky" },
  placement: { icon: <AnxDashboard className="h-4 w-4" />, tone: "pf-tone-peach" },
  "state-change": { icon: <AnxPause className="h-4 w-4" />, tone: "pf-tone-plum" },
  budget: { icon: <AnxBudget className="h-4 w-4" />, tone: "pf-tone-teal" },
  "bidding-strategy": { icon: <AnxSort className="h-4 w-4" />, tone: "pf-tone-peach" },
  bidder: { icon: <AnxDelta className="h-4 w-4" />, tone: "pf-tone-peach" },
  "keyword-harvesting": { icon: <AnxSparkle className="h-4 w-4" />, tone: "pf-tone-lilac" },
  keyword: { icon: <AnxSearch className="h-4 w-4" />, tone: "pf-tone-plum" },
  target: { icon: <AnxTargeting className="h-4 w-4" />, tone: "pf-tone-plum" },
};
/** What each rule type works on, and what it can do to it. */
const ACTS_ON: Record<string, { on: string; does: string }> = {
  inventory: { on: "Products", does: "pause, enable" },
  placement: { on: "Placements", does: "raise, hold, lower multipliers" },
  "state-change": { on: "Campaigns", does: "pause, enable" },
  budget: { on: "Budgets", does: "raise, hold, lower" },
  "bidding-strategy": { on: "Campaigns", does: "switch bidding strategy" },
  bidder: { on: "Keyword bids", does: "raise, lower, pause" },
  "keyword-harvesting": { on: "Search terms", does: "add as keywords or negatives" },
  keyword: { on: "Keywords", does: "change bids, pause, enable" },
  target: { on: "Product targets", does: "change bids, pause, enable" },
};
const markOf = (id: string) => TYPE_MARK[id] ?? { icon: <AnxRefresh className="h-4 w-4" />, tone: "pf-tone-lilac" };

/** What a criterion does, short: "Pause", "+15% bid", "−30% budget", "Hold". */
function actionShort(type: string, value: number): string {
  if (type === "pause") return "Pause";
  if (type === "enable") return "Enable";
  if (type.startsWith("hold")) return "Hold";
  const what = type.includes("budget") ? "budget" : type.includes("multiplier") ? "placement" : "bid";
  const sign = type.startsWith("increase") ? "+" : type.startsWith("decrease") ? "−" : "";
  return `${sign}${value}% ${what}`;
}

/**
 * Rules home. Rule types are what a rule acts on (inventory, placement, budget, bids…); each type is a card listing its
 * templates — ready sets of prioritised criteria that prefill the rule form — and a custom rule of that type. Ann sits in one quiet line above: describe a rule and it builds it on the canvas.
 */
export default function RuleAgents() {
  const navigate = useNavigate();
  const reduce = useReducedMotion();

  const [prompt, setPrompt] = useState("");
  const { openCopilot } = useAan();
  const field = useRef<HTMLTextAreaElement>(null);
  // The field starts as one line and grows with what you type.
  const grow = (el: HTMLTextAreaElement) => {
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  };

  // Building with a prompt: Ann thinks for a beat (the trail speeds up) before the canvas opens.
  const [building, setBuilding] = useState(false);
  const build = (text = prompt) => {
    const t = text.trim();
    if (!t) return navigate("/advertising/rules/new");
    setBuilding(true);
    window.setTimeout(() => navigate(`/advertising/rules/new?prompt=${encodeURIComponent(t)}`), reduce ? 0 : 650);
  };

  // The empty field types out example rules by itself, one after another, until you click into it.
  const [fieldFocus, setFieldFocus] = useState(false);
  const [typed, setTyped] = useState("");
  useEffect(() => {
    if (reduce || fieldFocus || prompt) {
      setTyped("");
      return;
    }
    const lines = [
      "Lower bids 10% on keywords with ACOS over 35% and 20+ clicks, every morning",
      "Pause search terms that spent $50 with no orders in 14 days",
      "Raise budgets 15% on campaigns pacing over 90% before 3pm",
    ];
    let line = 0, i = 0, dir = 1;
    let t: number;
    const tick = () => {
      const full = lines[line];
      i += dir;
      setTyped(full.slice(0, i));
      let wait = dir > 0 ? 38 : 14;
      if (dir > 0 && i >= full.length) { dir = -1; wait = 2200; }
      else if (dir < 0 && i <= 0) { dir = 1; line = (line + 1) % lines.length; wait = 400; }
      t = window.setTimeout(tick, wait);
    };
    t = window.setTimeout(tick, 900);
    return () => window.clearTimeout(t);
  }, [reduce, fieldFocus, prompt]);

  const openTemplate = (t: RuleTypeTemplate) => navigate(`/advertising/rules/create/${t.typeId}?template=${t.id}`);
  const custom = (typeId: string) => navigate(`/advertising/rules/create/${typeId}`);

  return (
    <AppLayout>
      <div className="space-y-5">
        <PageHeader title="Rule Agents" />

        {/* Ask Ann */}
        {/* One quiet composer: a title line, a single growing field with its send button inside, and a strip of
            ideas underneath. Nothing explains itself twice. */}
        {/* Ann's own section: a coral edge, and it opens from the middle out to both sides. The island's Ask Ann
            steps aside on this page and its mascot flies in here (shared layoutId), so the section feels alive. */}
        {/* Ann's live section. It unfolds from the middle; a coral light trail draws its border, then keeps
            circling it like a pulse; the field types out example rules on its own until you click in; Ann listens
            while you type and thinks while it builds. */}
        <motion.section
          className="relative rounded-xl border border-border bg-card"
          data-building={building || undefined}
          initial={reduce ? { opacity: 0 } : { clipPath: "inset(0 50% 0 50% round 12px)", opacity: 0.4 }}
          animate={reduce ? { opacity: 1 } : { clipPath: "inset(-12px -12px -12px -12px round 18px)", opacity: 1 }}
          transition={{ duration: 0.7, ease: EASE }}
        >
          <div className="relative flex items-center gap-2.5 px-4 pt-3.5">
            <motion.button
              type="button"
              onClick={openCopilot}
              title="Ask Ann"
              aria-label="Ask Ann"
              className="shrink-0 rounded-full"
              initial={reduce ? false : { y: -14, scale: 0.6, rotate: -12 }}
              animate={{ y: 0, scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 380, damping: 14, delay: 0.45 }}
            >
              <AanMascot size={36} state={building ? "thinking" : prompt.trim() ? "listening" : "idle"} interactive layoutId="aan-island-mascot" />
            </motion.button>
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-sm font-medium text-foreground">What should your rule do?</h2>
              <p className="truncate text-2xs text-muted-foreground">
                <span className="mr-1 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-highlight align-middle" />
                <AanWord /> is ready — describe it and it builds the rule on a canvas
              </p>
            </div>
          </div>

          <div className="relative px-4 pb-3.5 pt-2.5">
            <div className="flex items-end gap-2 rounded-xl border border-control-border bg-field py-1.5 pl-3.5 pr-1.5 transition-colors focus-within:border-primary/50 focus-within:bg-card focus-within:ring-2 focus-within:ring-primary/15">
              <textarea
                ref={field}
                rows={1}
                value={prompt}
                onChange={(e) => {
                  setPrompt(e.target.value);
                  grow(e.currentTarget);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    build();
                  }
                }}
                placeholder={typed || "Describe it like you'd tell a colleague…"}
                onFocus={() => setFieldFocus(true)}
                onBlur={() => setFieldFocus(false)}
                aria-label="Describe a rule"
                className="block max-h-40 min-h-[2rem] flex-1 resize-none bg-transparent py-1.5 text-sm leading-5 outline-none placeholder:text-muted-foreground"
              />
              <Button
                size="sm"
                className="h-8 shrink-0 gap-1.5 rounded-lg px-3"
                onClick={() => build()}
                disabled={!prompt.trim() || building}
                aria-label="Build with Ann"
              >
                Build <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          {/* The padding sits on a frame outside the scroller, so the right edge keeps the same gap as "Try" on the left. */}
          <div className="rounded-b-xl border-t border-border/60 bg-surface/40 px-4 py-1.5">
          <div className="relative flex items-center gap-1 overflow-x-auto [mask-image:linear-gradient(to_right,black_calc(100%-24px),transparent)] [scrollbar-width:none]">
            <span className="shrink-0 pr-1 text-2xs font-medium uppercase tracking-wider text-faint">Try</span>
            {suggestionChips.slice(0, 4).map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => {
                  setPrompt(chip);
                  requestAnimationFrame(() => {
                    if (field.current) {
                      grow(field.current);
                      field.current.focus();
                    }
                  });
                }}
                className="shrink-0 whitespace-nowrap rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-hover hover:text-foreground"
              >
                {chip}
              </button>
            ))}
          </div>
          </div>
        </motion.section>

        {/* Rule types as cards; each card lists its templates (open one to get a filled-in rule form) and a custom rule. */}
        <section className="!mt-10 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h3 className="font-heading text-sm font-semibold text-foreground">Start from a rule type</h3>
              <p className="text-xs text-muted-foreground">Each type has templates that fill the rule form with criteria — or start a custom rule of that type.</p>
            </div>
            <div className="flex items-center gap-1">
              {draftCount > 0 && (
                <Button variant="link" size="sm" className="h-8 px-2 text-xs" onClick={() => navigate("/advertising/rules/applied?tab=draft")}>
                  Drafts ({draftCount})
                </Button>
              )}
            </div>
          </div>
          <TypeSection title="Campaign rules" types={ruleTypes.filter((t) => t.category === "campaign")} onTemplate={openTemplate} onCustom={custom} />
          <TypeSection title="Targeting rules" types={ruleTypes.filter((t) => t.category === "targeting")} onTemplate={openTemplate} onCustom={custom} />
          <p className="flex items-center gap-1.5 text-2xs text-faint">
            <ShieldCheck className="h-3.5 w-3.5" /> Every rule can be previewed before it runs, and every run is logged in History.
          </p>
        </section>
      </div>
    </AppLayout>
  );
}

/** What a template's criteria do, in a few words: "Pauses · enables", "Raises · lowers bids". */
function doesWhat(t: RuleTypeTemplate): string {
  const kinds = new Set(t.criteria.map((c) => c.action.type));
  const has = (k: string) => [...kinds].some((x) => x.startsWith(k));
  const what = [...kinds].some((x) => x.includes("budget")) ? "budgets" : [...kinds].some((x) => x.includes("multiplier")) ? "placements" : "bids";
  const verbs = [has("increase") && "raises", has("hold") && "holds", has("decrease") && "lowers"].filter(Boolean) as string[];
  const states = [kinds.has("pause") && "pauses", kinds.has("enable") && "enables"].filter(Boolean) as string[];
  const parts = [...(verbs.length ? [`${verbs.join(", ")} ${what}`] : []), ...states];
  const text = parts.join(" · ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function TypeSection({ title, types, onTemplate, onCustom }: {
  title: string; types: RuleTemplate[]; onTemplate: (t: RuleTypeTemplate) => void; onCustom: (typeId: string) => void;
}) {
  return (
    <div className="space-y-2">
      <p className="text-2xs font-semibold uppercase tracking-wider text-foreground">{title}</p>
      <div className="grid auto-rows-fr grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {types.map((t) => <TypeCard key={t.id} type={t} onTemplate={onTemplate} onCustom={() => onCustom(t.id)} />)}
      </div>
    </div>
  );
}

/**
 * A rule type: one even card (mark, name, purpose, how many templates). Clicking it opens a popup with its templates
 * (each opens a filled-in rule form) and, once at the bottom, a custom rule of that type.
 */
function TypeCard({ type, onTemplate, onCustom }: { type: RuleTemplate; onTemplate: (t: RuleTypeTemplate) => void; onCustom: () => void }) {
  const mark = markOf(type.id);
  const live = appliedRules.filter((r) => r.ruleType === type.name && r.status === "active").length;
  const templates = templatesOf(type.id);
  const n = templates.length;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className={cn(
            mark.tone,
            "group flex h-full gap-3 rounded-xl border border-border bg-card p-4 text-left transition-[box-shadow,border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-[0_12px_28px_-20px_rgb(16_20_40/0.35)] data-[state=open]:border-primary/40",
          )}
        >
          <span className="pf-soft pf-text flex h-8 w-8 shrink-0 items-center justify-center rounded-lg">{mark.icon}</span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="flex items-center gap-1.5">
              <span className="text-sm font-medium text-foreground">{type.name}</span>
              <ArrowRight className="ml-auto h-3.5 w-3.5 text-faint opacity-0 transition-opacity group-hover:opacity-100" />
            </span>
            <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{type.description}</span>
            <span className="mb-2" />
            {/* What this type works on and what it can do, and how many of your rules of this type are live. */}
            <span className="mt-auto flex items-center gap-1.5 rounded-md bg-muted/60 px-2 py-1 text-2xs">
              <span className="shrink-0 font-medium text-foreground">{ACTS_ON[type.id]?.on ?? "Campaigns"}</span>
              <ArrowRight className="h-3 w-3 shrink-0 text-faint" />
              <span className="min-w-0 flex-1 truncate text-body">{ACTS_ON[type.id]?.does ?? "adjust"}</span>
              {live > 0 && <span className="shrink-0 tabular-nums text-muted-foreground">{live} live</span>}
            </span>
          </span>
        </button>
      </DialogTrigger>
      {/* The type's templates in a popup: two columns, so ten or more sit on screen without scrolling. */}
      <DialogContent className="max-w-[760px] gap-0 p-0">
        <div className={cn(mark.tone, "flex items-start gap-3 px-5 pb-3 pr-14 pt-5")}>
          <span className="pf-soft pf-text flex h-9 w-9 shrink-0 items-center justify-center rounded-lg">{mark.icon}</span>
          <div className="min-w-0">
            <DialogTitle className="text-base font-semibold text-foreground">{type.name}</DialogTitle>
            <DialogDescription className="mt-0.5 text-xs text-muted-foreground">
              {n > 0 ? `Pick a template to open a filled-in rule form — ${n} template${n === 1 ? "" : "s"}.` : "No templates for this type yet."}
            </DialogDescription>
          </div>
        </div>
        {n > 0 && (
          <div className="grid max-h-[min(540px,calc(100vh-220px))] grid-cols-1 gap-2 overflow-y-auto border-y border-border px-5 py-4 sm:grid-cols-2">
            {templates.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onTemplate(t)}
                title={t.criteria.map((c, i) => `${i + 1}. ${c.name} — ${actionShort(c.action.type, c.action.value)}`).join("\n")}
                className="group/t flex min-h-[64px] w-full items-center gap-3 rounded-lg border border-border bg-card px-3 py-2.5 text-left transition-colors hover:border-primary/30 hover:bg-hover"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-foreground">{t.name}</span>
                  <span className="mt-0.5 block truncate text-2xs text-muted-foreground">{t.criteria.length} criteria · {doesWhat(t)}</span>
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-faint transition-[color,transform] group-hover/t:translate-x-0.5 group-hover/t:text-primary-text" />
              </button>
            ))}
          </div>
        )}
        <div className="flex items-center justify-between gap-3 px-5 py-3">
          <span className="text-2xs text-muted-foreground">Or build one yourself, criteria and all.</span>
          <Button variant="ghost" size="sm" onClick={onCustom} className="gap-1.5 font-medium text-primary-text hover:text-primary-text">
            <Plus className="h-3.5 w-3.5" /> Start a custom rule
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

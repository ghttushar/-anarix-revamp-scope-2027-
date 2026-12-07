import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { EASE } from "@/lib/motion";
import { useAan } from "@/components/aan";
import { useNavigate } from "react-router-dom";
import { ArrowRight, FileText, ShieldCheck } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { AanMascot } from "@/components/aan/AanMascot";
import {
  AnxBudget, AnxCatalog, AnxDelta, AnxDashboard, AnxInsights, AnxPause, AnxRefresh, AnxSearch, AnxSort, AnxSparkle, AnxTargeting,
} from "@/components/icons";
import { appliedRules, ruleTemplates, suggestionChips, type RuleTemplate } from "@/data/mockRules";
import { draftFromTemplate, oneLiner } from "@/data/ruleDraft";
import { cn } from "@/lib/utils";

import { AanWord } from "@/components/aan/AanWord";
const draftCount = appliedRules.filter((r) => r.status === "draft").length;

/** Each template's mark: an icon and a mood (bids peach, budgets mint, stopping things rose, stock sky, growth lilac). */
const TEMPLATE_MARK: Record<string, { icon: ReactNode; tone: string }> = {
  inventory: { icon: <AnxCatalog className="h-4 w-4" />, tone: "pf-tone-sky" },
  platform: { icon: <AnxDashboard className="h-4 w-4" />, tone: "pf-tone-lilac" },
  placement: { icon: <AnxTargeting className="h-4 w-4" />, tone: "pf-tone-peach" },
  sov: { icon: <AnxInsights className="h-4 w-4" />, tone: "pf-tone-lilac" },
  "state-change": { icon: <AnxPause className="h-4 w-4" />, tone: "pf-tone-plum" },
  budget: { icon: <AnxBudget className="h-4 w-4" />, tone: "pf-tone-teal" },
  "bidding-strategy": { icon: <AnxSort className="h-4 w-4" />, tone: "pf-tone-peach" },
  bidder: { icon: <AnxDelta className="h-4 w-4" />, tone: "pf-tone-peach" },
  "keyword-harvesting": { icon: <AnxSparkle className="h-4 w-4" />, tone: "pf-tone-lilac" },
  keyword: { icon: <AnxSearch className="h-4 w-4" />, tone: "pf-tone-plum" },
  target: { icon: <AnxTargeting className="h-4 w-4" />, tone: "pf-tone-plum" },
};

/**
 * Rules home: ask Aan to build a rule (opens the rule canvas), see how your rules are doing (pulse + recent runs from
 * History), or start from a template.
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

  // Building with a prompt: Aan thinks for a beat (the trail speeds up) before the canvas opens.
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

  const campaignRules = ruleTemplates.filter((t) => t.category === "campaign");
  const targetingRules = ruleTemplates.filter((t) => t.category === "targeting");

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader title="Rule Agents" />

        {/* Ask Aan */}
        {/* One quiet composer: a title line, a single growing field with its send button inside, and a strip of
            ideas underneath. Nothing explains itself twice. */}
        {/* Aan's own section: a coral edge, and it opens from the middle out to both sides. The island's Ask Aan
            steps aside on this page and its mascot flies in here (shared layoutId), so the section feels alive. */}
        {/* Aan's live section. It unfolds from the middle; a coral light trail draws its border, then keeps
            circling it like a pulse; the field types out example rules on its own until you click in; Aan listens
            while you type and thinks while it builds. */}
        <motion.section
          className="relative rounded-xl bg-card"
          data-rules-hero
          data-building={building || undefined}
          initial={reduce ? { opacity: 0 } : { clipPath: "inset(0 50% 0 50% round 12px)", opacity: 0.4 }}
          animate={reduce ? { opacity: 1 } : { clipPath: "inset(-12px -12px -12px -12px round 18px)", opacity: 1 }}
          transition={{ duration: 0.7, ease: EASE }}
        >
          <svg aria-hidden className="rules-hero-trail pointer-events-none absolute inset-0 h-full w-full overflow-visible">
            <rect className="rules-hero-edge" x="0.75" y="0.75" rx="12" pathLength={1000} style={{ width: "calc(100% - 1.5px)", height: "calc(100% - 1.5px)" }} />
            <rect className="rules-hero-comet" x="0.75" y="0.75" rx="12" pathLength={1000} style={{ width: "calc(100% - 1.5px)", height: "calc(100% - 1.5px)" }} />
          </svg>
          <div className="relative flex items-center gap-2.5 px-4 pt-3.5">
            <motion.button
              type="button"
              onClick={openCopilot}
              title="Ask Aan"
              aria-label="Ask Aan"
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
                aria-label="Build with Aan"
              >
                Build <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          <div className="relative flex items-center gap-1 overflow-x-auto rounded-b-xl border-t border-border/60 bg-surface/40 px-3 py-1.5 [scrollbar-width:none]">
            <span className="shrink-0 px-1 text-2xs font-medium uppercase tracking-wider text-faint">Try</span>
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
        </motion.section>

        {/* Templates */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h3 className="font-heading text-sm font-semibold text-foreground">Start from a template</h3>
              <p className="text-xs text-muted-foreground">Opens the rule form with sensible criteria filled in — change any of them before you save.</p>
            </div>
            <div className="flex items-center gap-1">
              {draftCount > 0 && (
                <Button variant="link" size="sm" className="h-8 px-2 text-xs" onClick={() => navigate("/advertising/rules/applied?tab=draft")}>
                  Drafts ({draftCount})
                </Button>
              )}
              <Button variant="primary-ghost" size="sm" className="h-8 gap-1.5 px-3 text-xs" onClick={() => navigate("/advertising/rules/create")}>
                <FileText className="h-3.5 w-3.5" />
                Blank canvas
              </Button>
            </div>
          </div>
          <TemplateGroup title="Campaign rules" templates={campaignRules} onPick={(t) => navigate(`/advertising/rules/create/${t.id}`)} />
          <TemplateGroup title="Targeting rules" templates={targetingRules} onPick={(t) => navigate(`/advertising/rules/create/${t.id}`)} />
          <p className="flex items-center gap-1.5 text-2xs text-faint">
            <ShieldCheck className="h-3.5 w-3.5" /> Every rule can be previewed before it runs, and every run is logged in History.
          </p>
        </section>
      </div>
    </AppLayout>
  );
}

function TemplateGroup({ title, templates, onPick }: { title: string; templates: RuleTemplate[]; onPick: (t: RuleTemplate) => void }) {
  return (
    <div className="space-y-2">
      <p className="text-2xs font-semibold uppercase tracking-wider text-faint">{title}</p>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {templates.map((t) => {
          const mark = TEMPLATE_MARK[t.id] ?? { icon: <AnxRefresh className="h-4 w-4" />, tone: "pf-tone-lilac" };
          const line = oneLiner(draftFromTemplate(t.id));
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onPick(t)}
              className={cn(mark.tone, "group flex gap-3 rounded-xl border border-border bg-card p-4 text-left transition-[box-shadow,border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-[0_12px_28px_-20px_rgb(16_20_40/0.35)]")}
            >
              <span className="pf-soft pf-text flex h-8 w-8 shrink-0 items-center justify-center rounded-lg">{mark.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <span className="text-sm font-medium text-foreground">{t.name}</span>
                  <ArrowRight className="ml-auto h-3.5 w-3.5 text-faint opacity-0 transition-opacity group-hover:opacity-100" />
                </span>
                <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{t.description}</span>
                <span className="mt-2 block truncate rounded-md bg-muted/60 px-2 py-1 text-2xs text-body" title={line}>
                  {line}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

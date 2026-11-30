import { useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { formatDistanceToNowStrict } from "date-fns";
import { ArrowRight, FileText, ShieldCheck } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { AanMascot } from "@/components/aan/AanMascot";
import { StatusPill } from "@/components/rules/RunMarks";
import {
  AnxBudget, AnxCatalog, AnxDelta, AnxDashboard, AnxInsights, AnxPause, AnxRefresh, AnxSearch, AnxSort, AnxSparkle, AnxTargeting,
} from "@/components/icons";
import { appliedRules, ruleTemplates, suggestionChips, type RuleTemplate } from "@/data/mockRules";
import { ruleTypes, runsFor } from "@/data/mockRuleHistory";
import { draftFromTemplate, oneLiner } from "@/data/ruleDraft";
import { cn } from "@/lib/utils";

const draftCount = appliedRules.filter((r) => r.status === "draft").length;
const DAY = 86400000;

/** Each template's mark: an icon and a mood (bids peach, budgets mint, stopping things rose, stock sky, growth lilac). */
const TEMPLATE_MARK: Record<string, { icon: ReactNode; tone: string }> = {
  inventory: { icon: <AnxCatalog className="h-4 w-4" />, tone: "pf-tone-sky" },
  platform: { icon: <AnxDashboard className="h-4 w-4" />, tone: "pf-tone-lilac" },
  placement: { icon: <AnxTargeting className="h-4 w-4" />, tone: "pf-tone-peach" },
  sov: { icon: <AnxInsights className="h-4 w-4" />, tone: "pf-tone-lilac" },
  "state-change": { icon: <AnxPause className="h-4 w-4" />, tone: "pf-tone-rose" },
  budget: { icon: <AnxBudget className="h-4 w-4" />, tone: "pf-tone-mint" },
  "bidding-strategy": { icon: <AnxSort className="h-4 w-4" />, tone: "pf-tone-peach" },
  bidder: { icon: <AnxDelta className="h-4 w-4" />, tone: "pf-tone-peach" },
  "keyword-harvesting": { icon: <AnxSparkle className="h-4 w-4" />, tone: "pf-tone-lilac" },
  keyword: { icon: <AnxSearch className="h-4 w-4" />, tone: "pf-tone-rose" },
  target: { icon: <AnxTargeting className="h-4 w-4" />, tone: "pf-tone-rose" },
};

/**
 * Rules home: ask Aan to build a rule (opens the rule canvas), see how your rules are doing (pulse + recent runs from
 * History), or start from a template.
 */
export default function RuleAgents() {
  const navigate = useNavigate();
  const [prompt, setPrompt] = useState("");

  const build = (text = prompt) => {
    const t = text.trim();
    navigate(t ? `/advertising/rules/new?prompt=${encodeURIComponent(t)}` : "/advertising/rules/new");
  };

  // Pulse: last 7 days across every rule type
  const pulse = useMemo(() => {
    const since = Date.now() - 7 * DAY;
    const runs = ruleTypes.flatMap((t) => runsFor(t.id).map((r) => ({ ...r, type: t })));
    const week = runs.filter((r) => r.executedAt.getTime() >= since);
    return {
      active: appliedRules.filter((r) => r.status === "active").length,
      runs: week.length,
      changed: week.reduce((s, r) => s + r.actioned, 0),
      attention: week.filter((r) => r.status !== "success").length,
      recent: [...runs].sort((a, b) => b.executedAt.getTime() - a.executedAt.getTime()).slice(0, 5),
    };
  }, []);

  const campaignRules = ruleTemplates.filter((t) => t.category === "campaign");
  const targetingRules = ruleTemplates.filter((t) => t.category === "targeting");

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Rule Agents"
          subtitle="Automate the changes you'd otherwise make by hand"
          actions={
            draftCount > 0 ? (
              <Button variant="outline" size="sm" onClick={() => navigate("/advertising/rules/applied?tab=draft")}>
                <FileText className="mr-1.5 h-3.5 w-3.5" />
                Drafts ({draftCount})
              </Button>
            ) : undefined
          }
        />

        {/* Ask Aan */}
        <section className="rounded-xl border border-border bg-card p-5" data-rules-hero>
          <div className="flex gap-4">
            <div className="hidden shrink-0 sm:block">
              <AanMascot size={44} state="idle" interactive />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="font-heading text-base font-semibold text-foreground">What should your rule do?</h2>
              <p className="text-xs text-muted-foreground">Describe it the way you'd tell a colleague. Aan builds it on a canvas you can adjust, preview and switch on.</p>
              <div className="mt-3 rounded-xl border border-control-border bg-field focus-within:border-primary/50 focus-within:bg-card focus-within:ring-2 focus-within:ring-primary/15">
                <textarea
                  rows={2}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      build();
                    }
                  }}
                  placeholder="e.g. Lower bids by 10% on keywords with ACOS over 35% and at least 20 clicks, every morning"
                  aria-label="Describe a rule"
                  className="block w-full resize-none bg-transparent px-3.5 pt-3 text-sm outline-none placeholder:text-muted-foreground"
                />
                <div className="flex items-center justify-between gap-3 px-3 pb-2.5 pt-1">
                  <button type="button" onClick={() => build("")} className="text-xs text-muted-foreground hover:text-foreground">
                    or start from a blank canvas
                  </button>
                  <Button size="sm" className="gap-1.5" onClick={() => build()} disabled={!prompt.trim()}>
                    Build with Aan <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {suggestionChips.slice(0, 4).map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setPrompt(chip)}
                    className="rounded-full border border-border bg-card px-2.5 py-1 text-xs text-body transition-colors hover:border-primary/40 hover:bg-hover hover:text-foreground"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Pulse + recent runs */}
        <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: "Active rules", value: pulse.active, hint: "View applied rules", tone: "pf-tone-mint", to: "/advertising/rules/applied?tab=active" },
              { label: "Runs · last 7 days", value: pulse.runs, hint: "Open history", tone: "pf-tone-lilac", to: "/advertising/rules/history" },
              { label: "Entities changed · 7 days", value: pulse.changed, hint: "See what changed", tone: "pf-tone-sky", to: "/advertising/rules/history" },
              { label: "Needs attention", value: pulse.attention, hint: "Failed or partial runs", tone: pulse.attention ? "pf-tone-rose" : "pf-tone-mint", to: "/advertising/rules/history?status=failed" },
            ].map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => navigate(s.to)}
                className={cn(s.tone, "pf-bar group rounded-xl border border-border bg-card p-4 text-left transition-shadow hover:shadow-[0_12px_28px_-20px_rgb(16_20_40/0.35)]")}
              >
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><span className="pf-dot" />{s.label}</p>
                <p className="mt-1.5 text-2xl font-semibold tabular-nums text-foreground">{s.value.toLocaleString()}</p>
                <p className="mt-1 flex items-center gap-1 text-2xs text-faint group-hover:text-primary">
                  {s.hint} <ArrowRight className="h-3 w-3" />
                </p>
              </button>
            ))}
          </div>

          <div className="rounded-xl border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <h3 className="text-sm font-semibold text-foreground">Recent runs</h3>
              <button type="button" onClick={() => navigate("/advertising/rules/history")} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-primary">
                View all <ArrowRight className="h-3 w-3" />
              </button>
            </div>
            <ul>
              {pulse.recent.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => navigate(`/advertising/rules/history?type=${r.type.id}`)}
                    className="flex w-full items-center gap-3 border-b border-border/60 px-4 py-2.5 text-left transition-colors last:border-0 hover:bg-hover"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">{r.type.ruleName}</p>
                      <p className="text-2xs text-muted-foreground">
                        {r.type.label} · {formatDistanceToNowStrict(r.executedAt, { addSuffix: true })} · {r.trigger === "manual" ? "manual" : "scheduled"}
                      </p>
                    </div>
                    <span className="hidden text-xs tabular-nums text-muted-foreground sm:block">
                      <span className={cn("font-medium", r.actioned ? "text-success" : "")}>{r.actioned}</span> changed
                    </span>
                    <StatusPill status={r.status} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Templates */}
        <section className="space-y-4">
          <div>
            <h3 className="font-heading text-sm font-semibold text-foreground">Start from a template</h3>
            <p className="text-xs text-muted-foreground">Opens on the canvas with sensible settings — Aan will walk you through changing them.</p>
          </div>
          <TemplateGroup title="Campaign rules" templates={campaignRules} onPick={(t) => navigate(`/advertising/rules/new?template=${t.id}`)} />
          <TemplateGroup title="Targeting rules" templates={targetingRules} onPick={(t) => navigate(`/advertising/rules/new?template=${t.id}`)} />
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

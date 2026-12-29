import { useState, type ReactNode } from "react";
import {
  AlertOctagon, Calendar, ChevronDown, Clock, FileText, KeyRound, Mail, MessageSquare, Plug, Rocket, ShoppingCart,
  Sparkles, Star, Sun, Target, TrendingDown, Users, Video, Wallet, Zap,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { AanWord } from "@/components/aan/AanWord";
import { POLICIES, type Policy } from "@/data/mockAanPolicies";
import { CONNECTED_SYSTEMS } from "@/data/mockAanFeed";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

const ALERT_CATEGORIES = [
  { key: "buybox", icon: ShoppingCart, label: "Buy Box changes", description: "Losses, recovery, competitor undercuts on hero SKUs." },
  { key: "suppression", icon: AlertOctagon, label: "Listing suppressions & compliance", description: "Image/text policy violations, ASIN suppression, auto-fixes." },
  { key: "budget", icon: Wallet, label: "Budget pacing & spend", description: "Approaching caps, overspend, peak-hour top-ups." },
  { key: "keywords", icon: KeyRound, label: "Keyword promotion & harvesting", description: "Auto → Manual graduation, negative harvesting." },
  { key: "placement", icon: Target, label: "Placement optimization", description: "Top-of-search and product-page bid modifiers." },
  { key: "dayparting", icon: Clock, label: "Day parting & schedules", description: "Waste windows, overnight pauses, schedule drift." },
  { key: "launch", icon: Rocket, label: "Launch coverage", description: "New SKUs missing ad coverage from day one." },
  { key: "margin", icon: TrendingDown, label: "Loss-making SKUs & margin", description: "Sustained negative net margin, COGS swings." },
  { key: "reviews", icon: Star, label: "Reviews & rating trends", description: "Rating drops, clustered negative themes on hero SKUs." },
  { key: "events", icon: Calendar, label: "Event campaigns", description: "Prime Day, Black Friday, Big Deal Days scheduling." },
  { key: "meetings", icon: Video, label: "Meeting-derived action items", description: "Decisions and owners captured during meetings." },
  { key: "morning", icon: Sun, label: "Morning briefing (overnight)", description: "Overnight roll-up of critical detections and opportunities." },
] as const;

const WORKSPACE_CONNECTORS = [
  { key: "google-workspace", icon: Sparkles, name: "Google Workspace" },
  { key: "gmail", icon: Mail, name: "Gmail" },
  { key: "gcal", icon: Calendar, name: "Google Calendar" },
  { key: "teams", icon: Video, name: "Microsoft Teams" },
  { key: "outlook", icon: Mail, name: "Outlook" },
  { key: "slack", icon: MessageSquare, name: "Slack" },
  { key: "zoom", icon: Video, name: "Zoom" },
  { key: "notion", icon: FileText, name: "Notion" },
  { key: "linear", icon: Users, name: "Linear" },
  { key: "seventh-gear", icon: Video, name: "7thGear" },
] as const;

function readStore<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    if (v) return JSON.parse(v) as T;
  } catch { /* noop */ }
  return fallback;
}
function writeStore(key: string, v: unknown) {
  try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* noop */ }
}

/** One block of the Automation tab: a heading line with an optional count / action, then its rows. */
function Block({ title, hint, meta, action, children }: { title: string; hint: ReactNode; meta?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="font-heading text-sm font-semibold text-foreground">{title}</h3>
            {meta && <span className="text-2xs tabular-nums text-muted-foreground">{meta}</span>}
          </div>
          <p className="mt-0.5 text-caption leading-relaxed text-muted-foreground">{hint}</p>
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

/**
 * Settings › Preferences › Automation: everything about what Ann watches and does, in one place.
 *  1. Alerts — which situations reach the Alerts stream.
 *  2. Autonomy — the policies Ann may act on without asking, with their guardrails.
 *  3. Connections — the systems and workspaces Ann reads context from.
 */
export function AutomationSettings() {
  const [categories, setCategories] = useState<Record<string, boolean>>(() =>
    readStore("anarix-alert-categories", Object.fromEntries(ALERT_CATEGORIES.map((c) => [c.key, true]))),
  );
  const [policies, setPolicies] = useState<Policy[]>(POLICIES);
  const [openPolicy, setOpenPolicy] = useState<string | null>(null);
  const [workspaces, setWorkspaces] = useState<Record<string, boolean>>(() =>
    readStore("anarix-connected-workspaces", { slack: true, gmail: true, gcal: true }),
  );

  const onCount = ALERT_CATEGORIES.filter((c) => categories[c.key] ?? true).length;
  const allOn = onCount === ALERT_CATEGORIES.length;
  const setCategoryMap = (next: Record<string, boolean>) => { setCategories(next); writeStore("anarix-alert-categories", next); };
  const toggleCategory = (key: string) => setCategoryMap({ ...categories, [key]: !(categories[key] ?? true) });
  const setAllCategories = (on: boolean) => setCategoryMap(Object.fromEntries(ALERT_CATEGORIES.map((c) => [c.key, on])));

  const activePolicies = policies.filter((p) => p.enabled).length;
  const togglePolicy = (id: string) => setPolicies((prev) => prev.map((p) => (p.id === id ? { ...p, enabled: !p.enabled } : p)));

  const connectedCount = WORKSPACE_CONNECTORS.filter((w) => workspaces[w.key]).length;
  const toggleWorkspace = (key: string, name: string) => {
    const on = !workspaces[key];
    const next = { ...workspaces, [key]: on };
    setWorkspaces(next);
    writeStore("anarix-connected-workspaces", next);
    toast.success(on ? `Connected ${name}` : `Disconnected ${name}`);
  };

  return (
    <div className="space-y-4" id="edit-alerts">
      <div>
        <h2 className="font-heading text-base font-medium text-foreground">Automation</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          What <AanWord /> tells you about, what it may handle on its own, and where it reads context from. Autonomy is
          opt-in: anything no policy covers lands in Alerts for your approval.
        </p>
      </div>

      {/* 1 · Alerts */}
      <Block
        title="Alerts"
        meta={`${onCount} of ${ALERT_CATEGORIES.length} on`}
        hint={<>Which situations <AanWord /> brings to your Alerts. Off means silent: it still watches, but won't notify.</>}
        action={
          <Button variant="text" size="xs" className="shrink-0 text-primary-text" onClick={() => setAllCategories(!allOn)}>
            {allOn ? "Turn all off" : "Turn all on"}
          </Button>
        }
      >
        <ul className="grid grid-cols-1 sm:grid-cols-2">
          {ALERT_CATEGORIES.map(({ key, icon: Icon, label, description }, i) => {
            const on = categories[key] ?? true;
            return (
              <li
                key={key}
                className={cn(
                  "flex items-start gap-3 border-border px-4 py-2.5",
                  i >= 1 && "border-t",
                  i === 1 && "sm:border-t-0",
                  i % 2 === 1 && "sm:border-l",
                )}
              >
                <Icon className={cn("mt-0.5 h-3.5 w-3.5 shrink-0", on ? "text-primary-text" : "text-muted-foreground")} />
                <div className="min-w-0 flex-1">
                  <div className={cn("text-caption font-medium", on ? "text-foreground" : "text-muted-foreground")}>{label}</div>
                  <div className="mt-0.5 text-2xs leading-snug text-muted-foreground">{description}</div>
                </div>
                <Switch checked={on} onCheckedChange={() => toggleCategory(key)} aria-label={label} />
              </li>
            );
          })}
        </ul>
      </Block>

      {/* 2 · Autonomy */}
      <Block
        title={"Act without asking"}
        meta={`${activePolicies} of ${policies.length} active`}
        hint={<>Decision patterns you approved once. Turn one off and <AanWord /> goes back to asking first.</>}
      >
        <ul className="divide-y divide-border">
          {policies.map((p) => {
            const open = openPolicy === p.id;
            return (
              <li key={p.id} className="px-4 py-2.5">
                <div className="flex items-start gap-3">
                  <Zap className={cn("mt-0.5 h-3.5 w-3.5 shrink-0", p.enabled ? "text-primary-text" : "text-muted-foreground")} />
                  <button
                    type="button"
                    onClick={() => setOpenPolicy(open ? null : p.id)}
                    aria-expanded={open}
                    className="group min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className={cn("text-caption font-medium", p.enabled ? "text-foreground" : "text-muted-foreground")}>{p.name}</span>
                      <ChevronDown className={cn("h-3 w-3 text-muted-foreground transition-transform duration-turn group-hover:text-foreground", open && "rotate-180")} />
                    </div>
                    <div className="mt-0.5 text-2xs leading-snug text-muted-foreground">
                      {p.description}
                    </div>
                  </button>
                  <span className="shrink-0 pt-0.5 text-2xs tabular-nums text-muted-foreground">
                    {p.timesTriggered}× used
                  </span>
                  <Switch checked={p.enabled} onCheckedChange={() => togglePolicy(p.id)} aria-label={p.name} />
                </div>
                {open && (
                  <div className="ml-6 mt-2 space-y-1.5">
                    <div className="text-2xs font-medium text-muted-foreground">Guardrails</div>
                    <ul className="flex flex-wrap gap-1.5">
                      {p.guardrails.map((g, i) => (
                        <li key={i} className="rounded bg-muted px-2 py-0.5 text-2xs text-foreground/70">{g}</li>
                      ))}
                    </ul>
                    {p.lastTriggered && <div className="text-2xs text-muted-foreground">Last used {p.lastTriggered}</div>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </Block>

      {/* 3 · Connections */}
      <Block
        title="Connections"
        meta={`${connectedCount} workspaces connected`}
        hint={<><AanWord /> reads decisions, action items and threads from these. It never posts without your approval unless a policy allows it.</>}
      >
        <div className="space-y-3 px-4 py-3">
          <div>
            <div className="mb-1.5 text-2xs font-medium text-muted-foreground">Systems</div>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5">
              {CONNECTED_SYSTEMS.map((sys) => (
                <li key={sys.id} className="flex items-center gap-2 text-caption">
                  <span className="relative flex h-2 w-2 shrink-0">
                    {sys.pulse && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />}
                    <span className={cn("relative inline-flex h-2 w-2 rounded-full", sys.status === "active" ? "bg-success" : "bg-muted-foreground/40")} />
                  </span>
                  <span className="flex-1 truncate text-foreground/80">{sys.name}</span>
                  <span className="text-2xs capitalize text-muted-foreground">{sys.status}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="border-t border-border pt-3">
            <div className="mb-1.5 flex items-center gap-1.5 text-2xs font-medium text-muted-foreground">
              <Plug className="h-3 w-3" /> Workspaces
            </div>
            <ul className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
              {WORKSPACE_CONNECTORS.map(({ key, icon: Icon, name }) => {
                const on = !!workspaces[key];
                return (
                  <li key={key} className="flex items-center gap-2.5 py-1.5">
                    <Icon className={cn("h-3.5 w-3.5 shrink-0", on ? "text-primary-text" : "text-muted-foreground")} />
                    <span className="min-w-0 flex-1 truncate text-caption text-foreground">{name}</span>
                    {on && <span className="text-2xs text-success">Connected</span>}
                    <Button
                      size="xs"
                      variant={on ? "text" : "outline"}
                      className="shrink-0"
                      onClick={() => toggleWorkspace(key, name)}
                    >
                      {on ? "Disconnect" : "Connect"}
                    </Button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </Block>
    </div>
  );
}

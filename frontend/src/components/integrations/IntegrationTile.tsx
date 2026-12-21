import type { KeyboardEvent } from "react";
import { ArrowRight, Bell, BellRing } from "lucide-react";
import { AanMascot } from "@/components/aan/AanMascot";
import { StatusDot } from "@/components/kit/StatusDot";
import { useIntegrations, SERVICE_META } from "@/contexts/IntegrationsContext";
import { categoryOf, type CatalogIntegration } from "@/data/integrationsCatalog";
import { withAanWord } from "@/components/aan/AanWord";
import { cn } from "@/lib/utils";
import { ChatGptLogo, ClaudeLogo, WORKSPACE_APPS, WorkspaceStack } from "./BrandLogos";
import { WhatsAppLogo } from "./WhatsAppLogo";

/** An integration's mark: the real logo for the live three, a letter tile in its category's colour for the rest. */
export function IntegrationLogo({ integration, size = 40 }: { integration: CatalogIntegration; size?: number }) {
  const tint = categoryOf(integration.category).tint;
  const box = "flex shrink-0 items-center justify-center rounded-lg";
  if (integration.id === "mcp")
    return <span className={cn(box, "bg-primary/10")} style={{ width: size, height: size }}><AanMascot size={size * 0.6} interactive={false} /></span>;
  if (integration.id === "whatsapp")
    return <span className={cn(box, "bg-success/10")} style={{ width: size, height: size }}><WhatsAppLogo className="h-[60%] w-[60%]" /></span>;
  if (integration.id === "workspace-ai")
    return <span className={cn(box, "bg-primary/10")} style={{ width: size, height: size }}><WorkspaceStack size={Math.round(size * 0.25)} /></span>;
  const letters = integration.name.replace(/[^A-Za-z0-9 ]/g, "").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("");
  return (
    <span
      aria-hidden
      className={cn(box, "font-semibold")}
      style={{ width: size, height: size, fontSize: size * 0.36, color: tint, background: `color-mix(in srgb, ${tint} 13%, hsl(var(--card)))` }}
    >
      {letters.toUpperCase()}
    </span>
  );
}

export interface ConnectionSummary {
  id: string;
  /** "Claude", "+1 555 0101", "Slack". */
  label: string;
  /** Second line: what it's set up for. */
  meta: string;
  connectedAt: string;
  paused: boolean;
  /** A small mark beside the label (the client / workspace logo). */
  mark?: JSX.Element;
}

/** Every connection of each live integration, in one shape for the directory and the detail page. */
export function useConnections(): Record<string, ConnectionSummary[]> {
  const { integrations, mcpClients, workspaces, workspaceMeta } = useIntegrations();
  return {
    mcp: mcpClients.map((c) => ({
      id: c.id,
      label: c.account,
      meta: c.client === "claude" ? "Claude over MCP · read only" : "ChatGPT (Codex) over MCP · read only",
      connectedAt: c.connectedAt,
      paused: !!c.paused,
      mark: c.client === "claude" ? <ClaudeLogo size={16} /> : <ChatGptLogo size={16} />,
    })),
    whatsapp: integrations.map((w) => ({
      id: w.id,
      label: `${w.countryCode} ${w.phoneNumber}`,
      meta: `${w.services.map((s) => SERVICE_META[s].label).join(", ") || "No services"} · ${w.accountIds.length} ${w.accountIds.length === 1 ? "account" : "accounts"}`,
      connectedAt: w.createdAt,
      paused: !w.enabled,
      mark: <WhatsAppLogo className="h-4 w-4" />,
    })),
    "workspace-ai": workspaces.map((id) => {
      const app = WORKSPACE_APPS.find((a) => a.id === id);
      const Logo = app?.Logo;
      return {
        id,
        label: app?.name ?? id,
        meta: app?.desc ?? "",
        connectedAt: workspaceMeta[id]?.connectedAt ?? new Date().toISOString(),
        paused: !!workspaceMeta[id]?.paused,
        mark: Logo ? <Logo size={16} /> : undefined,
      };
    }),
  };
}

const onEnter = (fn: () => void) => (e: KeyboardEvent) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    fn();
  }
};

interface CardProps {
  integration: CatalogIntegration;
  connections: number;
  onOpen: () => void;
}

/** A Coming soon integration's bell: ask to hear when it's ready. */
export function NotifyBell({ id, name, compact }: { id: string; name: string; compact?: boolean }) {
  const { notifyMe, toggleNotifyMe } = useIntegrations();
  const on = notifyMe.includes(id);
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={(e) => {
        e.stopPropagation();
        toggleNotifyMe(id);
      }}
      title={on ? `We'll tell you when ${name} is ready` : `Tell me when ${name} is ready`}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-md text-xs font-medium transition-colors",
        compact ? "h-7 px-2" : "h-9 px-3 border",
        on
          ? "text-primary-text bg-primary-tint border-primary/30"
          : "text-muted-foreground hover:text-foreground hover:bg-hover border-border",
      )}
    >
      {on ? <BellRing className="h-3.5 w-3.5" /> : <Bell className="h-3.5 w-3.5" />}
      {on ? "You'll hear first" : "Notify me"}
    </button>
  );
}

/** The directory's grid card. Opens the integration's page. */
export function IntegrationGridCard({ integration, connections, onOpen }: CardProps) {
  const soon = integration.status === "soon";
  return (
    <div
      role="link"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={onEnter(onOpen)}
      aria-label={`${integration.name}${soon ? ", coming soon" : connections ? `, ${connections} connected` : ""}`}
      className="group flex min-h-[132px] cursor-pointer flex-col gap-3 rounded-xl border border-border bg-card p-4 transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
    >
      <div className="flex items-start gap-3">
        <span className={cn(soon && "opacity-80 saturate-[0.85]")}><IntegrationLogo integration={integration} size={36} /></span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-sm font-medium text-foreground">{integration.name}</h3>
            {!soon && !connections && integration.isNew && (
              <span className="rounded-full bg-primary/10 px-1.5 py-px text-2xs font-semibold uppercase tracking-wide text-primary-text">New</span>
            )}
          </div>
          <p className="truncate text-2xs text-muted-foreground">{categoryOf(integration.category).label}</p>
        </div>
      </div>
      <p className="line-clamp-2 text-xs text-muted-foreground">{withAanWord(integration.blurb)}</p>
      <div className="mt-auto flex items-center justify-between gap-2">
        {soon ? (
          <span className="text-2xs font-medium uppercase tracking-wide text-faint">Coming soon</span>
        ) : connections ? (
          <StatusDot tone="positive" label={`${connections} connected`} />
        ) : (
          <span className="text-xs font-medium text-primary-text">Connect</span>
        )}
        {soon ? (
          <NotifyBell id={integration.id} name={integration.name} compact />
        ) : (
          <ArrowRight className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
        )}
      </div>
    </div>
  );
}

/** Featured (live) integrations: a wider card with the logo, the pitch and the connect state. */
export function IntegrationFeatureCard({ integration, connections, onOpen }: CardProps) {
  return (
    <div
      role="link"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={onEnter(onOpen)}
      className="group flex cursor-pointer flex-col gap-3 rounded-xl border border-border bg-card p-5 transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
    >
      <div className="flex items-center gap-3">
        <IntegrationLogo integration={integration} size={44} />
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-semibold text-foreground">{integration.name}</h3>
          <p className="text-2xs text-muted-foreground">{categoryOf(integration.category).label}</p>
        </div>
        {connections > 0 && <StatusDot tone="positive" label={`${connections} connected`} />}
      </div>
      <p className="text-xs text-muted-foreground">{withAanWord(integration.blurb)}</p>
      <span className="mt-auto inline-flex items-center gap-1 text-xs font-medium text-primary-text">
        {connections > 0 ? "Manage" : "Connect"}
        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
      </span>
    </div>
  );
}

import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { Check, ListChecks, MoreHorizontal, Pause, Pencil, Play, Plus, RefreshCw, ShieldCheck, Unplug } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageBreadcrumb } from "@/components/layout/PageBreadcrumb";
import { SearchField } from "@/components/bars";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/kit/EmptyState";
import { StatusDot } from "@/components/kit/StatusDot";
import { withAanWord } from "@/components/aan/AanWord";
import { IntegrationLogo, NotifyBell, useConnections, type ConnectionSummary } from "@/components/integrations/IntegrationTile";
import { McpConnectFlow } from "@/components/integrations/McpConnectFlow";
import { WorkspaceConnectFlow } from "@/components/integrations/WorkspaceConnectFlow";
import { WORKSPACE_APPS } from "@/components/integrations/BrandLogos";
import { IntegrationWhatsAppFlow } from "./IntegrationWhatsApp";
import { useIntegrations } from "@/contexts/IntegrationsContext";
import { anotherLabel, categoryOf, getIntegrationById } from "@/data/integrationsCatalog";
import { mockRequest } from "@/lib/mockApi";
import { toast } from "@/lib/toast";

const since = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

/**
 * One integration's own page (Claude's connector page, on a page instead of a popup): what it does and what it
 * reads on the left, its connections on the right. Connect starts the integration's existing flow; once one is
 * connected the same button connects another number / account / workspace, and each connection has its own menu.
 */
export default function IntegrationDetail() {
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const integration = getIntegrationById(id);
  const connections = useConnections()[id] ?? [];
  const ctx = useIntegrations();

  const [mcpOpen, setMcpOpen] = useState(false);
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [waOpen, setWaOpen] = useState(false);
  const [waEditId, setWaEditId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [find, setFind] = useState("");

  const startFlow = () => {
    if (id === "mcp") setMcpOpen(true);
    else if (id === "workspace-ai") setWorkspaceOpen(true);
    else if (id === "whatsapp") { setWaEditId(null); setWaOpen(true); }
  };

  // Arrived from a banner's "Connect": open the flow straight away.
  useEffect(() => {
    if ((location.state as { connect?: boolean } | null)?.connect) {
      startFlow();
      navigate(location.pathname, { replace: true, state: null });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key]);

  if (!integration) {
    return (
      <AppLayout>
        <div className="w-full space-y-4">
          <PageBreadcrumb items={[{ label: "Integrations", href: "/settings/integrations" }, { label: "Not found" }]} />
          <EmptyState
            kind="error"
            title="We couldn't find that integration"
            tip="It may have been renamed. Browse the directory to find it."
            action={{ label: "Browse integrations", onClick: () => navigate("/settings/integrations") }}
            className="rounded-xl border border-dashed border-border bg-card"
          />
        </div>
      </AppLayout>
    );
  }

  const soon = integration.status === "soon";
  const category = categoryOf(integration.category);
  const hasAny = connections.length > 0;

  // Every workspace app already connected: "Connect another workspace" has nothing left to add.
  const noneLeft = id === "workspace-ai" && WORKSPACE_APPS.every((a) => ctx.workspaces.includes(a.id));

  const unit = integration.multi ?? "account";
  const units = (n: number) => `${n} ${unit}${n === 1 ? "" : "s"}`;
  const removeWord = id === "whatsapp" ? "Remove number" : "Disconnect";
  const q = find.trim().toLowerCase();
  const shown = connections.filter((c) => !q || `${c.label} ${c.meta}`.toLowerCase().includes(q));
  const allPicked = shown.length > 0 && shown.every((c) => picked.includes(c.id));
  const togglePick = (cid: string) => setPicked((p) => (p.includes(cid) ? p.filter((x) => x !== cid) : [...p, cid]));
  const stopSelecting = () => { setSelecting(false); setPicked([]); };
  const pickedRows = connections.filter((c) => picked.includes(c.id));

  /** Pause or resume one connection, quietly (no toast): the single and bulk actions both use it. */
  const applyPause = (c: ConnectionSummary, paused: boolean) => {
    if (!!c.paused === paused) return;
    if (id === "mcp") ctx.updateMcpClient(c.id, { paused });
    else if (id === "whatsapp") ctx.toggleEnabled(c.id);
    else ctx.setWorkspacePaused(c.id, paused);
  };

  const setPaused = (c: ConnectionSummary, paused: boolean) => {
    applyPause(c, paused);
    toast.success(paused ? `${c.label} paused` : `${c.label} resumed`, {
      description: paused ? "Nothing is sent or read until you resume it. Its setup is kept." : `${integration.name} is working again.`,
    });
  };

  const reconnect = async (c: ConnectionSummary) => {
    setBusy(c.id);
    await mockRequest(undefined, 900);
    if (id === "mcp") ctx.updateMcpClient(c.id, { connectedAt: new Date().toISOString(), paused: false });
    else if (id === "workspace-ai") ctx.setWorkspacePaused(c.id, false);
    setBusy(null);
    toast.success(`${c.label} reconnected`, { description: "Sign-in refreshed. Nothing else changed." });
  };

  /** Remove one connection quietly and hand back its undo. */
  const detach = (c: ConnectionSummary): (() => void) => {
    if (id === "mcp") {
      const kept = ctx.mcpClients.find((m) => m.id === c.id);
      ctx.removeMcpClient(c.id);
      return () => { if (kept) ctx.restoreMcpClient(kept); };
    }
    if (id === "whatsapp") {
      const kept = ctx.getIntegration(c.id);
      ctx.removeIntegration(c.id);
      return () => { if (kept) ctx.restoreIntegration(kept); };
    }
    const wasPaused = c.paused;
    ctx.setWorkspaceConnected(c.id, false);
    return () => {
      ctx.setWorkspaceConnected(c.id, true);
      if (wasPaused) ctx.setWorkspacePaused(c.id, true);
    };
  };

  const disconnect = (c: ConnectionSummary) => {
    const undo = detach(c);
    toast.success(id === "whatsapp" ? `${c.label} removed` : `${c.label} disconnected`, {
      description:
        id === "whatsapp" ? "Alerts stop going to this number." : id === "mcp" ? "Your other connections keep working." : "Ann leaves that workspace. Your other workspaces keep working.",
      action: { label: "Undo", onClick: undo },
    });
  };

  const bulkPause = (paused: boolean) => {
    const rows = pickedRows.filter((c) => !!c.paused !== paused);
    rows.forEach((c) => applyPause(c, paused));
    toast.success(rows.length ? `${units(rows.length)} ${paused ? "paused" : "resumed"}` : `Already ${paused ? "paused" : "running"}`, {
      description: rows.length ? (paused ? "Nothing is sent or read until you resume them. Their setup is kept." : `${integration.name} is working again for them.`) : undefined,
    });
    setPicked([]);
  };

  const bulkReconnect = async () => {
    const rows = pickedRows;
    setBusy("bulk");
    await mockRequest(undefined, 900);
    rows.forEach((c) => {
      if (id === "mcp") ctx.updateMcpClient(c.id, { connectedAt: new Date().toISOString(), paused: false });
      else ctx.setWorkspacePaused(c.id, false);
    });
    setBusy(null);
    setPicked([]);
    toast.success(`${units(rows.length)} reconnected`, { description: "Sign-ins refreshed. Nothing else changed." });
  };

  const bulkDisconnect = () => {
    const rows = pickedRows;
    const undos = rows.map(detach);
    if (rows.length === connections.length) setSelecting(false);
    setPicked([]);
    toast.success(`${units(rows.length)} ${id === "whatsapp" ? "removed" : "disconnected"}`, {
      description: rows.length === connections.length ? `${integration.name} has nothing connected now.` : "The rest keep working.",
      action: { label: "Undo", onClick: () => undos.forEach((u) => u()) },
    });
  };

  const primary = soon ? (
    <NotifyBell id={integration.id} name={integration.name} />
  ) : hasAny ? (
    <Button onClick={startFlow} disabled={noneLeft} title={noneLeft ? "Every workspace app is connected" : undefined}>
      <Plus className="mr-1.5 h-4 w-4" />
      {anotherLabel(integration.multi)}
    </Button>
  ) : (
    <Button onClick={startFlow}>Connect {integration.name}</Button>
  );

  return (
    <AppLayout>
      <div className="w-full space-y-4">
        <PageBreadcrumb items={[{ label: "Integrations", href: "/settings/integrations" }, { label: integration.name }]} />

        {/* Header */}
        <section className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-card p-5">
          <IntegrationLogo integration={integration} size={56} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold text-foreground">{integration.name}</h1>
              {soon ? (
                <span className="rounded-full border border-border px-2 py-0.5 text-2xs font-medium uppercase tracking-wide text-muted-foreground">Coming soon</span>
              ) : hasAny ? (
                <StatusDot tone="positive" label={`${connections.length} connected`} />
              ) : null}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{withAanWord(integration.blurb)}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-2xs text-muted-foreground">
              <button
                type="button"
                onClick={() => navigate("/settings/integrations")}
                className="inline-flex items-center gap-1.5 rounded border border-border px-1.5 py-0.5 uppercase tracking-wide hover:text-foreground"
              >
                <span aria-hidden className="h-1.5 w-1.5 rounded-sm" style={{ background: category.tint }} />
                {category.label}
              </button>
              <span>By Anarix</span>
            </div>
          </div>
          <div className="shrink-0">{primary}</div>
        </section>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(340px,420px)]">
          {/* About */}
          <div className="space-y-4">
            <section className="rounded-xl border border-border bg-card p-5">
              <h2 className="text-sm font-medium text-foreground">About</h2>
              <p className="mt-2 text-sm text-muted-foreground">{withAanWord(integration.about)}</p>
            </section>
            <section className="rounded-xl border border-border bg-card p-5">
              <h2 className="text-sm font-medium text-foreground">{withAanWord("What Ann can do with it")}</h2>
              <ul className="mt-3 space-y-2">
                {integration.capabilities.map((c) => (
                  <li key={c} className="flex items-start gap-2 text-sm text-foreground">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary-text" />
                    {withAanWord(c)}
                  </li>
                ))}
              </ul>
            </section>
            <section className="rounded-xl border border-border bg-card p-5">
              <h2 className="flex items-center gap-2 text-sm font-medium text-foreground">
                <ShieldCheck className="h-4 w-4 text-muted-foreground" /> Data it uses
              </h2>
              <ul className="mt-3 space-y-1.5">
                {integration.dataUsed.map((d) => (
                  <li key={d} className="text-sm text-muted-foreground">· {withAanWord(d)}</li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-faint">Disconnecting stops access straight away. It doesn't delete anything on the other side.</p>
            </section>
          </div>

          {/* Connections: the card keeps the left column's height however many connections there are; the list
              scrolls inside it, a search shows up once it's long, and Edit selects several to pause, resume or remove. */}
          <section
            className="flex max-h-[480px] flex-col self-start rounded-xl border border-border bg-card lg:h-0 lg:max-h-none lg:min-h-[max(100%,360px)] lg:self-stretch"
            aria-labelledby="connections-heading"
          >
            <div className="shrink-0 border-b border-border px-5 py-3">
              {selecting ? (
                <div className="flex h-[var(--k-control-h)] items-center gap-2.5">
                  <Checkbox
                    aria-label={`Select every ${unit}`}
                    checked={allPicked ? true : picked.length ? "indeterminate" : false}
                    onCheckedChange={() => setPicked(allPicked ? [] : shown.map((c) => c.id))}
                  />
                  <span className="text-sm font-medium tabular-nums text-foreground">
                    {picked.length ? `${picked.length} selected` : `Select ${unit}s`}
                  </span>
                  <Button size="xs" variant="outline" className="ml-auto" onClick={stopSelecting}>Done</Button>
                </div>
              ) : (
                <div className="flex h-[var(--k-control-h)] items-center gap-2">
                  <h2 id="connections-heading" className="text-sm font-medium text-foreground">Connections</h2>
                  {hasAny && <span className="rounded-full bg-muted px-1.5 text-2xs leading-4 tabular-nums text-muted-foreground">{connections.length}</span>}
                  {hasAny && (
                    <Button size="xs" variant="ghost" className="ml-auto" onClick={() => setSelecting(true)} aria-label={`Edit several ${unit}s at once`}>
                      <ListChecks className="mr-1" /> Edit
                    </Button>
                  )}
                </div>
              )}
              {connections.length > 4 && (
                <SearchField size="fill" value={find} onChange={setFind} placeholder={`Search ${connections.length} ${unit}s…`} className="mt-2.5" />
              )}
            </div>

            {soon ? (
              <div className="p-5 text-sm text-muted-foreground">
                {integration.name} isn't ready to connect yet. Ask to be notified and we'll tell you the day it is.
              </div>
            ) : !hasAny ? (
              <div className="space-y-3 p-5">
                <p className="text-sm text-muted-foreground">Nothing connected yet. Connect your first {unit} to get started.</p>
                <Button variant="outline" size="sm" onClick={startFlow}>Connect {integration.name}</Button>
              </div>
            ) : (
              <>
                <ul className="min-h-0 flex-1 divide-y divide-border overflow-y-auto overscroll-contain">
                  {shown.length === 0 && (
                    <li className="px-5 py-6 text-center text-xs text-muted-foreground">
                      No {unit}s match “{find.trim()}”.{" "}
                      <button type="button" className="text-primary-text hover:underline" onClick={() => setFind("")}>Clear search</button>
                    </li>
                  )}
                  {shown.map((c) => {
                    const on = picked.includes(c.id);
                    return (
                      <li
                        key={c.id}
                        onClick={selecting ? () => togglePick(c.id) : undefined}
                        className={cn(
                          "flex items-center gap-3 px-5 py-2.5 transition-colors",
                          selecting && "cursor-pointer hover:bg-hover",
                          on && "bg-selected hover:bg-selected",
                        )}
                      >
                        {selecting && (
                          <Checkbox checked={on} onCheckedChange={() => togglePick(c.id)} onClick={(e) => e.stopPropagation()} aria-label={`Select ${c.label}`} />
                        )}
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-muted/60">{c.mark}</span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-sm font-medium text-foreground">{c.label}</p>
                            <StatusDot tone={c.paused ? "muted" : "positive"} label={c.paused ? "Paused" : "Active"} />
                          </div>
                          <p className="truncate text-xs text-muted-foreground" title={`${c.meta} · connected ${since(c.connectedAt)}`}>
                            {c.meta} · {since(c.connectedAt)}
                          </p>
                        </div>
                        {!selecting && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label={`Manage ${c.label}`} loading={busy === c.id}>
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                              {id === "whatsapp" && (
                                <DropdownMenuItem onSelect={() => { setWaEditId(c.id); setWaOpen(true); }}>
                                  <Pencil className="mr-2 h-3.5 w-3.5" /> Edit alerts
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuItem onSelect={() => setPaused(c, !c.paused)}>
                                {c.paused ? <Play className="mr-2 h-3.5 w-3.5" /> : <Pause className="mr-2 h-3.5 w-3.5" />}
                                {c.paused ? "Resume" : "Pause"}
                              </DropdownMenuItem>
                              {id !== "whatsapp" && (
                                <DropdownMenuItem onSelect={() => reconnect(c)}>
                                  <RefreshCw className="mr-2 h-3.5 w-3.5" /> Reconnect
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onSelect={() => disconnect(c)} className="text-destructive focus:text-destructive">
                                <Unplug className="mr-2 h-3.5 w-3.5" /> {removeWord}
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </li>
                    );
                  })}
                </ul>
                {/* Footer: in Edit it holds the bulk actions for what's ticked, otherwise "connect another". */}
                <div className="flex shrink-0 flex-wrap items-center gap-1 border-t border-border px-3 py-2.5">
                  {selecting ? (
                    <>
                      <Button size="xs" variant="ghost" disabled={!picked.length} onClick={() => bulkPause(true)}><Pause className="mr-1" /> Pause</Button>
                      <Button size="xs" variant="ghost" disabled={!picked.length} onClick={() => bulkPause(false)}><Play className="mr-1" /> Resume</Button>
                      {id !== "whatsapp" && (
                        <Button size="xs" variant="ghost" disabled={!picked.length} loading={busy === "bulk"} onClick={bulkReconnect}><RefreshCw className="mr-1" /> Reconnect</Button>
                      )}
                      <Button size="xs" variant="ghost" disabled={!picked.length} onClick={bulkDisconnect} className="ml-auto text-destructive hover:text-destructive">
                        <Unplug className="mr-1" /> {removeWord}
                      </Button>
                    </>
                  ) : (
                    <Button variant="text" size="sm" onClick={startFlow} disabled={noneLeft}>
                      <Plus className="mr-1 h-3.5 w-3.5" /> {anotherLabel(integration.multi)}
                    </Button>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      </div>

      {id === "mcp" && <McpConnectFlow open={mcpOpen} onOpenChange={setMcpOpen} />}
      {id === "workspace-ai" && <WorkspaceConnectFlow open={workspaceOpen} onOpenChange={setWorkspaceOpen} />}
      {id === "whatsapp" && <IntegrationWhatsAppFlow open={waOpen} onOpenChange={setWaOpen} editId={waEditId} />}
    </AppLayout>
  );
}

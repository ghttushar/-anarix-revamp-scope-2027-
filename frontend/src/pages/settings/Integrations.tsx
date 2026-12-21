import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, LayoutGrid, Plug, Star } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { BarChip, BarSearch } from "@/components/bars";
import { EmptyState } from "@/components/kit/EmptyState";
import { StatusDot } from "@/components/kit/StatusDot";
import type { BannerConnect } from "@/components/integrations/IntegrationsBanner";
import {
  IntegrationFeatureCard,
  IntegrationGridCard,
  IntegrationLogo,
  useConnections,
} from "@/components/integrations/IntegrationTile";
import { CATEGORIES, INTEGRATIONS, type CatalogIntegration, type IntegrationCategory } from "@/data/integrationsCatalog";
import { cn } from "@/lib/utils";

type View = "all" | "connected" | "featured" | IntegrationCategory;
type Sort = "popular" | "az" | "new";
type Availability = "all" | "live" | "soon";

const SORTS: { value: Sort; label: string }[] = [
  { value: "popular", label: "Popular" },
  { value: "az", label: "A–Z" },
  { value: "new", label: "New" },
];
const AVAILABILITY: { value: Availability; label: string }[] = [
  { value: "all", label: "All" },
  { value: "live", label: "Available now" },
  { value: "soon", label: "Coming soon" },
];

/**
 * Settings › Integrations: a directory built to hold a hundred-plus integrations. Search and categories in the left
 * rail, show and sort beside the list, your connections and the featured ones on top, then every integration as a card. Each
 * card opens the integration's own page, where you connect, manage, and connect again.
 */
export default function Integrations() {
  const navigate = useNavigate();
  const location = useLocation();
  const connections = useConnections();
  const [view, setView] = useState<View>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("popular");
  const [availability, setAvailability] = useState<Availability>("all");

  const open = (id: string) => navigate(`/settings/integrations/${id}`);
  const countOf = (i: CatalogIntegration) => connections[i.id]?.length ?? 0;

  // A banner elsewhere asked to connect MCP or a workspace: go to that integration's page with its flow open.
  useEffect(() => {
    const kind = (location.state as { connect?: BannerConnect } | null)?.connect;
    if (!kind) return;
    navigate(`/settings/integrations/${kind === "mcp" ? "mcp" : "workspace-ai"}`, { replace: true, state: { connect: true } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key]);

  const connected = INTEGRATIONS.filter((i) => countOf(i) > 0);
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: INTEGRATIONS.length, featured: INTEGRATIONS.filter((i) => i.featured).length, connected: connected.length };
    for (const cat of CATEGORIES) c[cat.id] = INTEGRATIONS.filter((i) => i.category === cat.id).length;
    return c;
  }, [connected.length]);

  const q = query.trim().toLowerCase();
  const list = useMemo(() => {
    const catLabel = (i: CatalogIntegration) => CATEGORIES.find((c) => c.id === i.category)?.label ?? "";
    const rows = INTEGRATIONS.filter((i) => {
      if (view === "connected" && countOf(i) === 0) return false;
      if (view === "featured" && !i.featured) return false;
      if (view !== "all" && view !== "connected" && view !== "featured" && i.category !== view) return false;
      if (availability !== "all" && i.status !== availability) return false;
      if (q && !`${i.name} ${catLabel(i)} ${i.blurb}`.toLowerCase().includes(q)) return false;
      return true;
    });
    const live = (i: CatalogIntegration) => (i.status === "live" ? 1 : 0);
    return rows.sort((a, b) => {
      if (sort === "az") return a.name.localeCompare(b.name);
      if (sort === "new") return Number(!!b.isNew) - Number(!!a.isNew) || live(b) - live(a) || b.popularity - a.popularity;
      return live(b) - live(a) || b.popularity - a.popularity;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, availability, q, sort, connections]);

  // The landing view (All, no search, no filter) leads with your connections and the featured three.
  const landing = view === "all" && !q && availability === "all";
  const featured = INTEGRATIONS.filter((i) => i.featured);
  const viewLabel =
    view === "all" ? "All integrations" : view === "connected" ? "Connected" : view === "featured" ? "Featured" : CATEGORIES.find((c) => c.id === view)?.label;

  const RailItem = ({ id, label, icon }: { id: View; label: string; icon?: JSX.Element }) => (
    <button
      type="button"
      onClick={() => setView(id)}
      aria-current={view === id ? "page" : undefined}
      className={cn(
        "flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors",
        view === id ? "bg-selected font-medium text-foreground" : "text-muted-foreground hover:bg-hover hover:text-foreground",
      )}
    >
      {icon}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <span className="tabular-nums text-2xs text-faint">{counts[id] ?? 0}</span>
    </button>
  );

  return (
    <AppLayout>
      <div className="w-full space-y-6">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-[252px_minmax(0,1fr)]">
          {/* Categories: a list scales to a hundred-plus integrations better than a row of chips. */}
          <nav aria-label="Integration categories" className="md:sticky md:top-4 md:self-start md:max-h-[calc(100vh-2rem)] md:overflow-y-auto">
            <div className="space-y-0.5 rounded-xl border border-border bg-card p-2">
              <BarSearch size="fill" value={query} onChange={setQuery} placeholder="Search integrations…" className="mb-2" />
              <RailItem id="all" label="All" icon={<LayoutGrid className="h-3.5 w-3.5 shrink-0" />} />
              <RailItem id="connected" label="Connected" icon={<Plug className="h-3.5 w-3.5 shrink-0" />} />
              <RailItem id="featured" label="Featured" icon={<Star className="h-3.5 w-3.5 shrink-0" />} />
              <p className="px-2.5 pb-1 pt-3 text-2xs font-medium uppercase tracking-wide text-faint">Categories</p>
              {CATEGORIES.map((c) => (
                <RailItem
                  key={c.id}
                  id={c.id}
                  label={c.label}
                  icon={<span aria-hidden className="h-2 w-2 shrink-0 rounded-sm" style={{ background: c.tint }} />}
                />
              ))}
            </div>
          </nav>

          <div className="min-w-0 space-y-8">
            {landing && (
              <section className="space-y-3" aria-labelledby="your-connections">
                <div className="flex items-baseline justify-between">
                  <h2 id="your-connections" className="text-sm font-medium text-foreground">Your connections</h2>
                  {connected.length > 0 && (
                    <button type="button" onClick={() => setView("connected")} className="text-xs text-primary-text hover:underline hover:underline-offset-2">
                      See all
                    </button>
                  )}
                </div>
                {connected.length === 0 ? (
                  <EmptyState
                    compact
                    title="Nothing connected yet"
                    tip="Start with MCP, WhatsApp or Workspace AI below. Each one can hold several accounts."
                    className="rounded-xl border border-dashed border-border bg-card"
                  />
                ) : (
                  <div className="divide-y divide-border rounded-xl border border-border bg-card">
                    {connected.map((i) => {
                      const rows = connections[i.id] ?? [];
                      const paused = rows.filter((r) => r.paused).length;
                      return (
                        <button
                          key={i.id}
                          type="button"
                          onClick={() => open(i.id)}
                          className="group flex w-full items-center gap-3 px-4 py-3 text-left transition-colors first:rounded-t-xl last:rounded-b-xl hover:bg-hover"
                        >
                          <IntegrationLogo integration={i} size={32} />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-foreground">{i.name}</p>
                            <p className="truncate text-xs text-muted-foreground">{rows.map((r) => r.label).join(" · ")}</p>
                          </div>
                          <StatusDot
                            tone={paused === rows.length ? "muted" : paused ? "caution" : "positive"}
                            label={paused === rows.length ? "Paused" : paused ? `${rows.length - paused} active · ${paused} paused` : `${rows.length} active`}
                          />
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-primary-text">
                            Manage <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {landing && (
              <section className="space-y-3" aria-labelledby="featured-integrations">
                <h2 id="featured-integrations" className="text-sm font-medium text-foreground">Featured</h2>
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
                  {featured.map((i) => (
                    <IntegrationFeatureCard key={i.id} integration={i} connections={countOf(i)} onOpen={() => open(i.id)} />
                  ))}
                </div>
              </section>
            )}

            <section className="space-y-3" aria-labelledby="integration-list">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="integration-list" className="text-sm font-medium text-foreground">
                  {q ? `Results for “${query.trim()}”` : viewLabel}
                </h2>
                <div className="flex items-center gap-2">
                  <span className="mr-1 text-xs tabular-nums text-muted-foreground">
                    {list.length} {list.length === 1 ? "integration" : "integrations"}
                  </span>
                  <BarChip label="Show" value={availability} options={AVAILABILITY} onChange={(v) => setAvailability(v as Availability)} />
                  <BarChip label="Sort" value={sort} options={SORTS} onChange={(v) => setSort(v as Sort)} />
                </div>
              </div>
              {list.length === 0 ? (
                <EmptyState
                  kind={q ? "no-results" : view === "connected" ? "empty" : "filtered"}
                  query={query.trim()}
                  title={view === "connected" && !q ? "Nothing connected yet" : undefined}
                  tip={view === "connected" && !q ? "Open any available integration to connect it." : undefined}
                  action={
                    q || availability !== "all"
                      ? { label: "Clear search and filters", onClick: () => { setQuery(""); setAvailability("all"); } }
                      : view !== "all"
                        ? { label: "Browse all integrations", onClick: () => setView("all") }
                        : undefined
                  }
                  className="rounded-xl border border-dashed border-border bg-card"
                />
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                  {list.map((i) => (
                    <IntegrationGridCard key={i.id} integration={i} connections={countOf(i)} onOpen={() => open(i.id)} />
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

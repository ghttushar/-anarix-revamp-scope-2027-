import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { UnderlineTabs } from "@/components/advertising/UnderlineTabs";
import { BarChip, BarSearch } from "@/components/bars";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/kit/EmptyState";
import type { BannerConnect } from "@/components/integrations/IntegrationsBanner";
import { ConnectionsTable } from "@/components/integrations/ConnectionsTable";
import { IntegrationFeatureCard, IntegrationGridCard, useConnections } from "@/components/integrations/IntegrationTile";
import { CATEGORIES, INTEGRATIONS, categoryOf, type CatalogIntegration, type IntegrationCategory } from "@/data/integrationsCatalog";

/** Coming soon starts with this many (full rows at two, three or four across); the rest are one click away. */
const SOON_PREVIEW = 12;

const CATEGORY_OPTIONS = [{ value: "all", label: "All" }, ...CATEGORIES.map((c) => ({ value: c.id as string, label: c.label }))];

const byPopularity = (a: CatalogIntegration, b: CatalogIntegration) => b.popularity - a.popularity;

/**
 * Settings › Integrations. Two tabs: All (what you can connect now, then a first few of what's coming) and
 * Connected (every connection in one table). Search and one dropdown sit beside the tabs; the tab and the dropdown
 * live in the URL, so Back from an integration's page returns to the same place.
 */
export default function Integrations() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const connections = useConnections();
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);

  const view = params.get("view") === "connected" ? "connected" : "all";
  const category = CATEGORIES.find((c) => c.id === params.get("category"))?.id ?? "all";
  const setParam = (key: string, value: string, fallback: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value === fallback) next.delete(key);
        else next.set(key, value);
        return next;
      },
      { replace: true },
    );

  /** The other tab starts clean: neither the search nor a filter carries over. */
  const switchView = (v: string) => {
    setQuery("");
    setParams(v === "connected" ? { view: "connected" } : {}, { replace: true });
  };

  const open = (id: string) => navigate(`/settings/integrations/${id}`);

  // A banner elsewhere asked to connect MCP or a workspace: go to that integration's page with its flow open.
  useEffect(() => {
    const kind = (location.state as { connect?: BannerConnect } | null)?.connect;
    if (!kind) return;
    navigate(`/settings/integrations/${kind === "mcp" ? "mcp" : "workspace-ai"}`, { replace: true, state: { connect: true } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key]);

  const connectionRows = useMemo(
    () => INTEGRATIONS.flatMap((integration) => (connections[integration.id] ?? []).map((c) => ({ ...c, integration }))),
    [connections],
  );

  // Connected filters by integration instead of category; only worth a dropdown once there are two.
  const connectedTo = INTEGRATIONS.filter((i) => connections[i.id]?.length);
  const integrationFilter = connectedTo.some((i) => i.id === params.get("integration")) ? params.get("integration")! : "all";

  const q = query.trim().toLowerCase();
  const { ready, soon } = useMemo(() => {
    const found = INTEGRATIONS.filter(
      (i) => (category === "all" || i.category === category) && (!q || `${i.name} ${categoryOf(i.category).label} ${i.blurb}`.toLowerCase().includes(q)),
    ).sort(byPopularity);
    return { ready: found.filter((i) => i.status === "live"), soon: found.filter((i) => i.status === "soon") };
  }, [category, q]);

  const browsing = category === "all" && !q;
  const grouped = browsing && showAll;
  const soonShown = browsing && !showAll ? soon.slice(0, SOON_PREVIEW) : soon;
  const soonGrid = "grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4";
  const soonCard = (i: CatalogIntegration) => <IntegrationGridCard key={i.id} integration={i} connections={0} onOpen={() => open(i.id)} />;
  const clear = () => {
    setQuery("");
    setParam("category", "all", "all");
  };

  return (
    <AppLayout>
      <div className="w-full space-y-6">
        {/* Tabs, with search and the one filter on the same line. */}
        <div className="relative">
          <UnderlineTabs
            tabs={[
              { value: "all", label: "All" },
              { value: "connected", label: "Connected", count: connectionRows.length || undefined },
            ]}
            value={view}
            onChange={switchView}
          />
          <div className="mt-3 flex items-center gap-2 md:absolute md:bottom-1.5 md:right-0 md:z-[2] md:mt-0">
            <BarSearch
              value={query}
              onChange={setQuery}
              placeholder={view === "connected" ? "Search connections…" : "Search integrations…"}
            />
            {view === "all" ? (
              <BarChip label="Category" value={category as string} options={CATEGORY_OPTIONS} onChange={(v) => setParam("category", v as IntegrationCategory | "all", "all")} align="end" />
            ) : connectedTo.length > 1 ? (
              <BarChip
                label="Integration"
                value={integrationFilter}
                options={[{ value: "all", label: "All" }, ...connectedTo.map((i) => ({ value: i.id, label: i.name }))]}
                onChange={(v) => setParam("integration", v, "all")}
                align="end"
              />
            ) : null}
          </div>
        </div>

        {view === "connected" ? (
          <ConnectionsTable
            rows={connectionRows.filter(
              (r) =>
                (integrationFilter === "all" || r.integration.id === integrationFilter) &&
                (!q || `${r.label} ${r.meta} ${r.integration.name}`.toLowerCase().includes(q)),
            )}
            total={connectionRows.length}
            query={query.trim()}
            onOpen={open}
            onBrowse={() => switchView("all")}
            onClear={() => {
              setQuery("");
              setParam("integration", "all", "all");
            }}
          />
        ) : ready.length + soon.length === 0 ? (
          <EmptyState
            kind={q ? "no-results" : "filtered"}
            query={query.trim()}
            action={{ label: category === "all" ? "Clear search" : "Clear search and category", onClick: clear }}
            className="rounded-xl border border-dashed border-border bg-card"
          />
        ) : (
          <div className="space-y-8">
            {ready.length > 0 && (
              <section className="space-y-3" aria-labelledby="ready-heading">
                <h2 id="ready-heading" className="text-sm font-medium text-foreground">Available now</h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {ready.map((i) => (
                    <IntegrationFeatureCard key={i.id} integration={i} connections={connections[i.id]?.length ?? 0} onOpen={() => open(i.id)} />
                  ))}
                </div>
              </section>
            )}

            {soon.length > 0 && (
              <section className="space-y-3" aria-labelledby="soon-heading">
                <h2 id="soon-heading" className="text-sm font-medium text-foreground">Coming soon</h2>
                {grouped ? (
                  <div className="space-y-6">
                    {CATEGORIES.map((c) => (
                      <div key={c.id} role="group" aria-label={c.label} className="space-y-2">
                        <h3 className="text-xs text-muted-foreground">{c.label}</h3>
                        <div className={soonGrid}>{soon.filter((i) => i.category === c.id).map(soonCard)}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className={soonGrid}>{soonShown.map(soonCard)}</div>
                )}
                {browsing && soon.length > SOON_PREVIEW && (
                  <Button variant="outline" size="sm" aria-expanded={showAll} onClick={() => setShowAll((s) => !s)}>
                    {showAll ? "Show fewer" : `Show all ${soon.length}`}
                  </Button>
                )}
              </section>
            )}
          </div>
        )}
      </div>
    </AppLayout>
  );
}

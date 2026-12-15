import { useState } from "react";
import { Pause, Play, Plus, Trash2 } from "lucide-react";
import { HoldButton } from "@/components/motion/HoldButton";
import { StatusBulkAction } from "@/components/advertising/StatusBulkAction";
import { usePersistentState } from "@/hooks/usePersistentState";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { UnderlineTabs } from "@/components/advertising/UnderlineTabs";
import { MultiSearchPicker } from "@/components/bars/MultiSearchPicker";
import { TableEmpty } from "@/components/kit/EmptyState";
import { KeywordTrackerTable } from "@/components/bi/KeywordTrackerTable";
import { AddKeywordModal } from "@/components/bi/AddKeywordModal";
import { useAccounts } from "@/contexts/AccountContext";
import { exportCsv } from "@/lib/exportCsv";
import { removeWithUndo } from "@/lib/undo";
import { toast } from "@/lib/toast";
import { trackerKeywords, type TrackerKeyword } from "@/data/mockBI";

type View = "active" | "inactive";

export default function KeywordTracker() {
  const { currentStore } = useAccounts();
  const region = currentStore?.region ?? "US";
  const [keywords, setKeywords] = useState<TrackerKeyword[]>(trackerKeywords);
  const [view, setView] = usePersistentState<View>("bi:tracker:view", "active");
  // The page bar's search: keywords kept (none = all).
  const [picked, setPicked] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);

  const active = keywords.filter((k) => k.isActive);
  const inactive = keywords.filter((k) => !k.isActive);
  const listed = (view === "active" ? active : inactive).filter((k) => !picked.length || picked.includes(k.id));

  // Tracking on/off and deleting happen in edit mode only (the row switches, or bulk on the ticked keywords).
  const [viewMode, setViewModeState] = useState<"view" | "edit">("view");
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const setViewMode = (m: "view" | "edit") => { setViewModeState(m); if (m === "view") setTicked(new Set()); };
  const onTick = (ids: string[], on: boolean) => setTicked((p) => { const n = new Set(p); ids.forEach((id) => (on ? n.add(id) : n.delete(id))); return n; });
  const tickedHere = listed.filter((k) => ticked.has(k.id)).map((k) => k.id);
  const none = tickedHere.length === 0;
  const noun = `${tickedHere.length} keyword${tickedHere.length === 1 ? "" : "s"}`;
  const hint = none ? "Tick keywords first" : `Applies to ${noun}`;

  const setActive = (ids: string[], on: boolean) => {
    const before = keywords;
    const now = new Date().toISOString();
    const set = new Set(ids);
    setKeywords((prev) => prev.map((x) => (set.has(x.id) ? { ...x, isActive: on, updatedAt: now } : x)));
    setTicked((p) => { const n = new Set(p); ids.forEach((id) => n.delete(id)); return n; });
    const one = ids.length === 1 ? keywords.find((x) => x.id === ids[0]) : undefined;
    toast.success(on ? "Tracking again" : "Tracking paused", {
      description: `${one ? `“${one.keyword}”` : `${ids.length} keywords`} moved to ${on ? "Active" : "Inactive"}.`,
      action: { label: "Undo", onClick: () => setKeywords(before) },
    });
  };

  const removeTicked = () => {
    const before = keywords;
    const set = new Set(tickedHere);
    removeWithUndo({
      label: `${noun} deleted`,
      detail: "They're no longer tracked.",
      remove: () => { setKeywords((prev) => prev.filter((x) => !set.has(x.id))); setTicked(new Set()); },
      restore: () => setKeywords(before),
    });
  };

  const add = ({ keywords: list, channels, country }: { keywords: string[]; channels: TrackerKeyword["channels"]; country: string }) => {
    const now = new Date().toISOString();
    const existing = new Set(keywords.map((k) => k.keyword));
    const fresh = list.filter((k) => !existing.has(k));
    setKeywords((prev) => [
      ...fresh.map((keyword, i) => ({ id: `kw-${Date.now()}-${i}`, keyword, createdAt: now, updatedAt: now, countries: [country], channels, isActive: true })),
      ...prev,
    ]);
    setView("active");
    const skipped = list.length - fresh.length;
    toast.success(fresh.length === 1 ? "Keyword tracked" : `${fresh.length} keywords tracked`, {
      description: skipped ? `${skipped} ${skipped === 1 ? "was" : "were"} already tracked.` : "Rank and share of voice start filling in within a day.",
    });
  };

  const download = () =>
    exportCsv(
      `keyword-tracker_${view}.csv`,
      ["Keyword", "Added", "Updated", "Region", "Marketplaces", "Tracking"],
      listed.map((k) => [k.keyword, k.createdAt, k.updatedAt, k.countries.join(" "), k.channels.join(" "), k.isActive ? "On" : "Off"]),
      "keywords",
    );

  return (
    <AppLayout>
      <div className="flex h-full min-h-0 flex-col space-y-6">
        <PageHeader title="Keyword Tracker" subtitle="The searches you're keeping an eye on" />
        <AppTaskbar
          searchSlot={
            <MultiSearchPicker
              items={keywords.map((k) => ({ id: k.id, name: k.keyword, meta: [{ value: k.isActive ? "Active" : "Inactive" }, { value: k.channels.join(" · ") }] }))}
              selected={picked}
              onChange={setPicked}
              noun="keywords"
              placeholder="Search tracked keywords…"
            />
          }
        />

        <UnderlineTabs sticky
          tabs={[
            { value: "active", label: "Active", count: active.length },
            { value: "inactive", label: "Inactive", count: inactive.length },
          ]}
          value={view}
          onChange={(v) => setView(v as View)}
        />

        <div className="flex min-h-0 flex-1 flex-col">
          <DataTableToolbar
            primaryAction={{ label: "Add keywords", icon: Plus, write: true, onClick: () => setAdding(true) }}
            searchValue=""
            onSearchChange={() => {}}
            hideSearch
            onDownload={download}
            showViewToggle
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            selection={{
              count: tickedHere.length,
              total: listed.length,
              onClear: () => setTicked(new Set()),
              onSelectAll: () => setTicked(new Set(listed.map((k) => k.id))),
              actions: (
                <>
                  <StatusBulkAction<"on" | "off">
                    name="Tracking"
                    none={none}
                    hint={hint}
                    onSelect={(v) => setActive(tickedHere, v === "on")}
                    options={[{ value: "on", label: "On", icon: Play, tone: "on" }, { value: "off", label: "Off", icon: Pause, tone: "off" }]}
                  />
                  <HoldButton aria-label="Hold to delete the ticked keywords" disabled={none} onConfirm={removeTicked}>
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </HoldButton>
                </>
              ),
            }}
          />
          <KeywordTrackerTable
            keywords={listed}
            onActiveChange={(id, on) => setActive([id], on)}
            editing={viewMode === "edit"}
            ticked={ticked}
            onTick={onTick}
            empty={
              picked.length ? (
                <TableEmpty colSpan={7} kind="filtered" title={`None of the kept keywords are ${view}`} tip="Clear the search in the page bar to see them all." action={{ label: "Clear search", onClick: () => setPicked([]) }} />
              ) : view === "active" ? (
                <TableEmpty colSpan={7} title="No keywords tracked yet" tip="Track keywords to watch their rank and share of voice every day." action={{ label: "Add keywords", onClick: () => setAdding(true) }} />
              ) : (
                <TableEmpty colSpan={7} title="Nothing paused" tip="Keywords you switch off show up here." />
              )
            }
          />
        </div>
      </div>
      <AddKeywordModal isOpen={adding} onClose={() => setAdding(false)} region={region} onAdd={add} />
    </AppLayout>
  );
}

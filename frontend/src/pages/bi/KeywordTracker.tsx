import { useState } from "react";
import { Plus } from "lucide-react";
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

  const setActive = (id: string, on: boolean) => {
    const k = keywords.find((x) => x.id === id);
    setKeywords((prev) => prev.map((x) => (x.id === id ? { ...x, isActive: on, updatedAt: new Date().toISOString() } : x)));
    if (k) toast.success(on ? "Tracking again" : "Tracking paused", { description: `“${k.keyword}” moved to ${on ? "Active" : "Inactive"}.` });
  };

  const remove = (id: string) => {
    const index = keywords.findIndex((x) => x.id === id);
    const k = keywords[index];
    if (!k) return;
    removeWithUndo({
      label: "Keyword deleted",
      detail: `“${k.keyword}” is no longer tracked.`,
      remove: () => setKeywords((prev) => prev.filter((x) => x.id !== id)),
      restore: () => setKeywords((prev) => [...prev.slice(0, index), k, ...prev.slice(index)]),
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

        <UnderlineTabs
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
          />
          <KeywordTrackerTable
            keywords={listed}
            onActiveChange={setActive}
            onDelete={remove}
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

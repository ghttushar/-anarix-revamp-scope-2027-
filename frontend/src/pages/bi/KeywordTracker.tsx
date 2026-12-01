import { useState } from "react";
import { EmptyState } from "@/components/kit/EmptyState";
import { exportVisibleTable } from "@/lib/exportCsv";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { KeywordTrackerTable } from "@/components/bi/KeywordTrackerTable";
import { AddKeywordModal } from "@/components/bi/AddKeywordModal";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus } from "lucide-react";
import { trackedKeywords as initialKeywords } from "@/data/mockBrandSOV";
import { TrackedKeyword } from "@/types/bi";
import { toast } from "@/lib/toast";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { Badge } from "@/components/ui/badge";



const breadcrumbItems = [
  { label: "Business Intelligence", href: "/bi/keyword-tracker" },
  { label: "Keyword Tracker" },
];
export default function KeywordTracker() {
  const [keywords, setKeywords] = useState<TrackedKeyword[]>(initialKeywords);
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("active");

  const activeKeywords = keywords.filter((k) => k.status === "active");
  const inactiveKeywords = keywords.filter((k) => k.status === "inactive");
  const filteredKeywords = (activeTab === "active" ? activeKeywords : inactiveKeywords).filter(
    (k) => k.keyword.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleStatusChange = (id: string, status: "active" | "inactive") => {
    setKeywords((prev) => prev.map((k) => (k.id === id ? { ...k, status, updatedAt: new Date().toISOString() } : k)));
  };
  const handleDelete = (id: string) => { setKeywords((prev) => prev.filter((k) => k.id !== id)); };
  const handleAddKeyword = (newKeyword: { keyword: string; region: string; channels: ("organic" | "sponsored")[] }) => {
    const now = new Date().toISOString();
    const regionFlags: Record<string, string> = { US: "🇺🇸", CA: "🇨🇦", UK: "🇬🇧", DE: "🇩🇪", FR: "🇫🇷" };
    setKeywords((prev) => [{ id: `new-${Date.now()}`, keyword: newKeyword.keyword, addedAt: now, updatedAt: now, region: newKeyword.region, regionFlag: regionFlags[newKeyword.region] || "🌍", channels: newKeyword.channels, status: "active" }, ...prev]);
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Keyword Tracker"
          subtitle="The searches you're keeping an eye on"
        />
        <AppTaskbar />

        <DataTableToolbar
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search by keyword..."
          onDownload={() => exportVisibleTable(null, "keyword-tracker.csv", "keywords")}
          primaryAction={{ label: "Add keyword", write: true, onClick: () => setIsAddModalOpen(true) }}
        />

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="active">Active ({activeKeywords.length})</TabsTrigger>
            <TabsTrigger value="inactive">Inactive ({inactiveKeywords.length})</TabsTrigger>
          </TabsList>
          {(["active", "inactive"] as const).map((tab) => (
            <TabsContent key={tab} value={tab} className="mt-4">
              <KeywordTrackerTable keywords={filteredKeywords} onStatusChange={handleStatusChange} onDelete={handleDelete} />
            </TabsContent>
          ))}
        </Tabs>


        {filteredKeywords.length === 0 && (
          searchQuery ? (
            <EmptyState kind="no-results" query={searchQuery} action={{ label: "Clear search", onClick: () => setSearchQuery("") }} />
          ) : (
            <EmptyState title="No keywords tracked yet" tip="Track a keyword to watch its rank and share of voice every day." />
          )
        )}
      </div>
      <AddKeywordModal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} onAdd={handleAddKeyword} />
</AppLayout>
  );
}

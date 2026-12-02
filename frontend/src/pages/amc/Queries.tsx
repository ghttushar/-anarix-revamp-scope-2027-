import { DateField } from "@/components/kit/DatePicker";
import { useState } from "react";
import { useLeaveGuard } from "@/hooks/useLeaveGuard";
import { mockRequest } from "@/lib/mockApi";
import { removeWithUndo, insertAt } from "@/lib/undo";
import { Field, useFieldValidation } from "@/components/kit/Field";
import { TableEmpty } from "@/components/kit/EmptyState";
import { exportVisibleTable } from "@/lib/exportCsv";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SortableTableHead } from "@/components/tables/SortableTableHead";
import { useTableSortPin } from "@/components/tables/sortRows";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { mockQueries } from "@/data/mockAMC";
import { Plus, Play, MoreHorizontal, Calendar, Clock } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { toast } from "@/lib/toast";
import { format } from "date-fns";
import { AppTaskbar } from "@/components/layout/AppTaskbar";

const statusColors: Record<string, string> = {
  active: "bg-success/10 text-success",
  draft: "bg-warning/10 text-warning",
  archived: "bg-muted text-muted-foreground",
};

type QueryTab = "default" | "custom";


const breadcrumbItems = [
  { label: "AMC", href: "/amc/queries" },
  { label: "Queries" },
];
export default function AMCQueries() {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<QueryTab>("default");
  const [queryTitle, setQueryTitle] = useState("");
  const [description, setDescription] = useState("");
  const [selectedDate, setSelectedDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [selectedTime, setSelectedTime] = useState(format(new Date(), "HH:mm"));
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [queryToDelete, setQueryToDelete] = useState<string | null>(null);

  const [queries, setQueries] = useState(mockQueries);
  const t = useTableSortPin(["name", "status", "lastRun", "createdBy", "sqlPreview"]);
  const matchingQueries = queries.filter((q) =>
    q.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    q.createdBy.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const filteredQueries = t.sort(matchingQueries);

  // Errors sit beside the field and say the fix; checked once the field is left or on submit (§11).
  const v = useFieldValidation({
    title: (x) => (x.trim() ? null : "Give the request a short title, like “New-to-brand by campaign”"),
    description: (x) => (x.trim().length >= 10 ? null : x.trim() ? "Add a little more detail — what should the query answer?" : "Describe what you want the query to answer"),
  });
  const [sending, setSending] = useState(false);
  useLeaveGuard(activeTab === "custom" && Boolean(queryTitle.trim() || description.trim()), "Your custom query request hasn't been sent and will be cleared if you leave.");
  const handleSubmitRequest = async () => {
    if (!v.validateAll({ title: queryTitle, description })) return;
    setSending(true);
    try {
      await mockRequest();
      toast.success("Request sent to the Anarix team", { description: `We'll reach out around ${selectedDate} ${selectedTime}.` });
      setQueryTitle("");
      setDescription("");
      v.clear();
      setSelectedDate(format(new Date(), "yyyy-MM-dd"));
      setSelectedTime(format(new Date(), "HH:mm"));
    } catch {
      toast.error("Request wasn't sent", { description: "Your details are still here — try again." });
    } finally {
      setSending(false);
    }
  };

  const handleEdit = (queryId: string) => {
    toast.info("Opening query editor...");
  };

  const handleDuplicate = (queryId: string) => {
    const index = queries.findIndex((q) => q.id === queryId);
    const src = queries[index];
    if (!src) return;
    const copy = { ...src, id: `${src.id}-copy-${Date.now().toString(36)}`, name: `${src.name} (copy)` };
    setQueries((prev) => insertAt(prev, index + 1, copy));
    toast.success("Query duplicated", { description: copy.name });
  };

  // Deleting a saved query is reversible here, so it happens at once with an Undo (§23) — no confirm needed.
  const handleDeleteClick = (queryId: string) => {
    const index = queries.findIndex((q) => q.id === queryId);
    const item = queries[index];
    if (!item) return;
    removeWithUndo({
      label: "Query deleted",
      detail: item.name,
      remove: () => setQueries((prev) => prev.filter((q) => q.id !== queryId)),
      restore: () => setQueries((prev) => insertAt(prev, index, item)),
      restoredLabel: "Query restored",
    });
  };

  const handleConfirmDelete = () => {
    if (queryToDelete) {
      toast.success("Query deleted successfully");
      setQueryToDelete(null);
    }
    setDeleteDialogOpen(false);
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Queries"
          subtitle="Ask Amazon Marketing Cloud the questions reports can't answer"
        />
        <AppTaskbar />

        {/* Tabs */}
        <div className="flex items-center gap-6 border-b border-border">
          <button
            onClick={() => setActiveTab("default")}
            className={`pb-3 text-sm font-medium transition-colors relative ${
              activeTab === "default"
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Default Queries
            {activeTab === "default" && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary rounded-full" />
            )}
          </button>
          <button
            onClick={() => setActiveTab("custom")}
            className={`pb-3 text-sm font-medium transition-colors relative ${
              activeTab === "custom"
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Custom Queries
            {activeTab === "custom" && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary rounded-full" />
            )}
          </button>
        </div>

        {activeTab === "default" ? (
          <div className="space-y-2">
            <DataTableToolbar
              searchValue={searchQuery}
              onSearchChange={setSearchQuery}
              searchPlaceholder="Search queries..."
              primaryAction={{ label: "Create custom query", onClick: () => setActiveTab("custom") }}
              onDownload={() => exportVisibleTable(null, "queries.csv", "queries")}
            />
            <div data-table-frame className="rounded-lg border border-border bg-card">
            <Table>
              <TableHeader>
                <TableRow className="bg-card hover:bg-card">
                  <SortableTableHead field="name" {...t.sp} {...t.pin("name", undefined, true)}>Query Name</SortableTableHead>
                  <SortableTableHead field="status" {...t.sp} {...t.pin("status", undefined, true)}>Status</SortableTableHead>
                  <SortableTableHead field="lastRun" {...t.sp} {...t.pin("lastRun", undefined, true)}>Last Run</SortableTableHead>
                  <SortableTableHead field="createdBy" {...t.sp} {...t.pin("createdBy", undefined, true)}>Created By</SortableTableHead>
                  <SortableTableHead field="sqlPreview" {...t.sp} {...t.pin("sqlPreview", undefined, true)}>SQL Preview</SortableTableHead>
                  <TableHead className="w-[80px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredQueries.map(q => (
                  <TableRow key={q.id} className="group">
                    <TableCell {...t.pin("name", "font-medium")}>{q.name}</TableCell>
                    <TableCell {...t.pin("status")}><Badge className={statusColors[q.status]}>{q.status}</Badge></TableCell>
                    <TableCell {...t.pin("lastRun", "text-muted-foreground")}>{q.lastRun}</TableCell>
                    <TableCell {...t.pin("createdBy", "text-muted-foreground")}>{q.createdBy}</TableCell>
                    <TableCell {...t.pin("sqlPreview", "text-muted-foreground text-xs font-mono max-w-[200px] truncate")}>{q.sqlPreview}</TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" title="Actions"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => toast.info("Running query...")}><Play className="h-4 w-4 mr-2" />Run</DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleEdit(q.id)}>Edit</DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleDuplicate(q.id)}>Duplicate</DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleDeleteClick(q.id)} className="text-destructive">Delete</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
                {filteredQueries.length === 0 && (
                  (searchQuery ? (
                  <TableEmpty colSpan={6} kind="no-results" query={searchQuery} action={{ label: "Clear search", onClick: () => setSearchQuery("") }} />
                ) : (
                  <TableEmpty colSpan={6} title="No saved queries yet" tip="Create a query to start exploring your AMC data." />
                ))
                )}
              </TableBody>
            </Table>
          </div>
          </div>
        ) : (
          <div className="rounded-lg border border-border bg-card">
            <div className="border-b border-border px-6 py-5">
              <h2 className="text-base font-semibold text-foreground">Custom Queries</h2>
              <p className="text-sm text-muted-foreground mt-1">
                Provide custom query details, and the Anarix team will reach out to you shortly for assistance.
              </p>
            </div>

            <div className="px-6 py-5 space-y-6">
              <div className="flex items-center gap-2 text-sm">
                <span className="text-muted-foreground">Email ID :</span>
                <span className="font-medium text-foreground">tech@anarix.ai</span>
              </div>

              <div className="border-t border-border pt-5">
                <h3 className="text-sm font-semibold text-foreground mb-5">Send Request</h3>

                <div className="space-y-4 max-w-xl">
                  <Field label="Query title" error={v.error("title")}>
                    <Input
                      placeholder="e.g. New-to-brand sales by campaign"
                      value={queryTitle}
                      onChange={(e) => setQueryTitle(e.target.value)}
                      className="h-10"
                      {...v.bind("title", queryTitle)}
                    />
                  </Field>

                  <Field label="Description" hint="What should the query answer, and over which period?" error={v.error("description")}>
                    <Textarea
                      placeholder="e.g. Which campaigns bring the most first-time buyers in the last 90 days?"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      rows={4}
                      className="resize-none"
                      onBlur={v.bind("description", description).onBlur}
                      onInput={v.bind("description", description).onInput}
                    />
                  </Field>

                  <div className="space-y-1.5">
                    <Label className="text-sm font-medium text-foreground">
                      Select Your Available Time and Date <span className="text-destructive">*</span>
                    </Label>
                    <div className="flex gap-3">
                      <div className="relative flex-1">
                        <DateField value={selectedDate} onChange={setSelectedDate} className="h-10" aria-label="Date" />
                      </div>
                      <div className="relative flex-1">
                        <Clock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                        <Input
                          type="time"
                          value={selectedTime}
                          onChange={(e) => setSelectedTime(e.target.value)}
                          className="pl-10 h-10"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="pt-2">
                    <Button onClick={handleSubmitRequest} loading={sending} className="h-10">
                      Send request
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Query</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this query? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmDelete} className="bg-destructive hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
</AppLayout>
  );
}

import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { CampaignTypeMark } from "@/components/advertising/CampaignTypeMark";
import { StepFooter } from "@/components/kit";
import { SearchField } from "@/components/bars";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Filter, Plus, Trash2, X } from "lucide-react";
import { mockCampaigns } from "@/data/mockCampaigns";
import { Campaign } from "@/types/campaign";
import { cn } from "@/lib/utils";
import { HoldButton } from "@/components/motion/HoldButton";
import { AnimatePresence, motion } from "framer-motion";
import { itemMotion } from "@/components/kit/AnimatedList";
import { EmptyState } from "@/components/kit/EmptyState";
import { DisabledReason, useRequirementFocus } from "@/components/kit/DisabledReason";
import { StepIndicator } from "@/components/kit/StepIndicator";
import { removeWithUndo } from "@/lib/undo";
import { mockRequest } from "@/lib/mockApi";

interface RuleCampaignSelectorProps {
  onBack: () => void;
  onSaveDraft: () => void;
  onApplyRule: () => void;
  ruleName: string;
  isEdit?: boolean;
}

export function RuleCampaignSelector({ onBack, onSaveDraft: _onSaveDraft, onApplyRule, ruleName, isEdit = false }: RuleCampaignSelectorProps) {
  const [leftSearch, setLeftSearch] = useState("");
  const [rightSearch, setRightSearch] = useState("");
  const [addedIds, setAddedIds] = useState<Set<string>>(new Set());
  const [selectedLeft, setSelectedLeft] = useState<Set<string>>(new Set());
  const [selectedRight, setSelectedRight] = useState<Set<string>>(new Set());
  const [statusFilter, setStatusFilter] = useState<"active" | "all">("active");

  const availableCampaigns = useMemo(() => {
    return mockCampaigns.filter(
      (c) =>
        !addedIds.has(c.id) &&
        (statusFilter === "all" || c.status === "live") &&
        (c.name.toLowerCase().includes(leftSearch.toLowerCase()) ||
          c.id.toLowerCase().includes(leftSearch.toLowerCase()))
    );
  }, [leftSearch, addedIds, statusFilter]);

  const addedCampaigns = useMemo(() => {
    return mockCampaigns.filter(
      (c) =>
        addedIds.has(c.id) &&
        (c.name.toLowerCase().includes(rightSearch.toLowerCase()) ||
          c.id.toLowerCase().includes(rightSearch.toLowerCase()))
    );
  }, [rightSearch, addedIds]);

  const toggleLeftSelect = (id: string) => {
    setSelectedLeft((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleRightSelect = (id: string) => {
    setSelectedRight((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleAllLeft = () => {
    if (selectedLeft.size === availableCampaigns.length) {
      setSelectedLeft(new Set());
    } else {
      setSelectedLeft(new Set(availableCampaigns.map((c) => c.id)));
    }
  };

  const toggleAllRight = () => {
    if (selectedRight.size === addedCampaigns.length) {
      setSelectedRight(new Set());
    } else {
      setSelectedRight(new Set(addedCampaigns.map((c) => c.id)));
    }
  };

  const addSelected = () => {
    setAddedIds((prev) => {
      const next = new Set(prev);
      selectedLeft.forEach((id) => next.add(id));
      return next;
    });
    setSelectedLeft(new Set());
  };

  const nameOf = (id: string) => mockCampaigns.find((c) => c.id === id)?.name;
  // Removing is reversible: do it, and offer Undo (§23).
  const removeIds = (ids: string[]) =>
    removeWithUndo({
      label: ids.length === 1 ? "Campaign removed" : `${ids.length} campaigns removed`,
      detail: ids.length === 1 ? nameOf(ids[0]) : undefined,
      remove: () => {
        setAddedIds((prev) => { const next = new Set(prev); ids.forEach((id) => next.delete(id)); return next; });
        setSelectedRight((prev) => { const next = new Set(prev); ids.forEach((id) => next.delete(id)); return next; });
      },
      restore: () => setAddedIds((prev) => { const next = new Set(prev); ids.forEach((id) => next.add(id)); return next; }),
      restoredLabel: ids.length === 1 ? "Campaign added back" : `${ids.length} campaigns added back`,
    });
  const removeSelected = () => removeIds(Array.from(selectedRight));
  const point = useRequirementFocus();

  const typeBadge = (type: Campaign["type"]) => (
    <CampaignTypeMark type={type} />
  );

  return (
    <div className="space-y-4">
      {/* Header bar (Back lives in the footer, as in the Campaign Creator) */}
      <div className="flex items-center justify-between gap-4">
        <StepIndicator current={2} total={2} label="Choose campaigns" className="w-56" />
        <span className="text-xs text-muted-foreground">
          Applying rule: <span className="font-medium text-foreground">{ruleName || "Untitled Rule"}</span>
        </span>
      </div>

      {/* Dual pane */}
      <div className="grid grid-cols-2 gap-4">
        {/* Left: All Campaigns */}
        <div className="rounded-lg border border-border bg-card flex flex-col">
          <div className="flex items-center justify-between px-4 pt-4 pb-2">
            <div className="flex items-center gap-2">
              <h3 className="font-heading text-sm font-semibold text-foreground">All Campaigns</h3>
              <Badge variant="secondary" className="text-xs">{availableCampaigns.length}</Badge>
            </div>
            <div className="flex items-center gap-2">
              <DisabledReason id="rcs-add-why" reason={selectedLeft.size === 0 && availableCampaigns.length > 0 ? "Tick campaigns to add them" : null} />
              <Button
                variant="default"
                size="sm"
                className="h-7 text-xs gap-1"
                onClick={addSelected}
                disabled={selectedLeft.size === 0}
                aria-describedby={selectedLeft.size === 0 ? "rcs-add-why" : undefined}
              >
                <Plus className="h-3 w-3" />
                Add{selectedLeft.size > 0 ? ` (${selectedLeft.size})` : ""}
              </Button>
            </div>
          </div>

          <div className="px-4 pb-2 space-y-2">
            <SearchField
              size="fill"
              ariaLabel="Search all campaigns"
              placeholder="Search by Campaign name / ID"
              value={leftSearch}
              onChange={setLeftSearch}
            />
            <div className="inline-flex items-center rounded-md border border-border p-0.5 text-2xs">
              {(["active", "all"] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setStatusFilter(opt)}
                  className={cn(
                    "px-2.5 py-1 rounded-sm capitalize transition-colors",
                    statusFilter === opt
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {opt === "active" ? "Active" : "All"}
                </button>
              ))}
            </div>
          </div>


          {/* Column header */}
          <div className="flex items-center gap-3 px-4 py-2 border-y border-border bg-muted/30">
            <Checkbox
              checked={availableCampaigns.length > 0 && selectedLeft.size === availableCampaigns.length}
              onCheckedChange={toggleAllLeft}
              className="h-3.5 w-3.5"
            />
            <span className="text-xs font-medium text-muted-foreground flex-1">Campaigns</span>
            <span className="text-xs font-medium text-muted-foreground">Type</span>
          </div>

          <ScrollArea className="flex-1 max-h-[400px]">
            {availableCampaigns.length === 0 ? (
              leftSearch ? (
                <EmptyState compact kind="no-results" query={leftSearch} tip="Try part of the name, or the campaign ID." action={{ label: "Clear search", onClick: () => setLeftSearch("") }} />
              ) : statusFilter === "active" ? (
                <EmptyState compact kind="filtered" title="No active campaigns left" tip="Every active campaign is already added. Show paused ones too?" action={{ label: "Show all", onClick: () => setStatusFilter("all") }} />
              ) : (
                <EmptyState compact title="Every campaign is added" tip="All your campaigns are on the right." />
              )
            ) : (
              availableCampaigns.map((campaign) => (
                <div
                  key={campaign.id}
                  className={cn(
                    "flex items-center gap-3 px-4 py-2.5 border-b border-border/50 cursor-pointer hover:bg-hover transition-colors",
                    selectedLeft.has(campaign.id) && "bg-primary/[0.08]"
                  )}
                  onClick={() => toggleLeftSelect(campaign.id)}
                >
                  <Checkbox
                    checked={selectedLeft.has(campaign.id)}
                    onCheckedChange={() => toggleLeftSelect(campaign.id)}
                    onClick={(e) => e.stopPropagation()} // the row toggles too; don't toggle twice
                    className="h-3.5 w-3.5"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-foreground truncate">{campaign.name}</p>
                    <p className="text-2xs text-muted-foreground">Campaign ID: {campaign.id}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Badge variant="outline" className="text-2xs px-1.5 py-0 h-5 font-medium">SP</Badge>
                    {typeBadge(campaign.type)}
                  </div>
                </div>
              ))
            )}
          </ScrollArea>
        </div>

        {/* Right: Added Campaigns */}
        <div className="rounded-lg border border-border bg-card flex flex-col">
          <div className="flex items-center justify-between px-4 pt-4 pb-2">
            <div className="flex items-center gap-2">
              <h3 className="font-heading text-sm font-semibold text-foreground">Added Campaigns</h3>
              <Badge variant="secondary" className="text-xs">{addedIds.size}</Badge>
            </div>
            <HoldButton onConfirm={removeSelected} disabled={selectedRight.size === 0} aria-label="Hold to remove the selected campaigns">
              <Trash2 className="h-3 w-3" />
              Remove ({selectedRight.size})
            </HoldButton>
          </div>

          <div className="px-4 pb-2 space-y-2">
            <SearchField
              size="fill"
              ariaLabel="Search added campaigns"
              placeholder="Search by Campaign name / ID"
              value={rightSearch}
              onChange={setRightSearch}
            />
          </div>

          {/* Column header */}
          <div className="flex items-center gap-3 px-4 py-2 border-y border-border bg-muted/30">
            <Checkbox
              checked={addedCampaigns.length > 0 && selectedRight.size === addedCampaigns.length}
              onCheckedChange={toggleAllRight}
              className="h-3.5 w-3.5"
            />
            <span className="text-xs font-medium text-muted-foreground flex-1">Campaigns</span>
          </div>

          <ScrollArea className="flex-1 max-h-[400px]">
            {addedCampaigns.length === 0 ? (
              rightSearch ? (
                <EmptyState compact kind="no-results" query={rightSearch} action={{ label: "Clear search", onClick: () => setRightSearch("") }} />
              ) : (
                <EmptyState compact icon={<Filter className="h-5 w-5" />} title="No campaigns added yet" tip="Tick campaigns on the left and press Add — the rule runs only on these." />
              )
            ) : (
              <AnimatePresence initial={false}>
              {addedCampaigns.map((campaign) => (
                <motion.div
                  {...itemMotion}
                  key={campaign.id}
                  className={cn(
                    "flex items-center gap-3 px-4 py-2.5 border-b border-border/50 cursor-pointer hover:bg-hover transition-colors",
                    selectedRight.has(campaign.id) && "bg-destructive/5"
                  )}
                  onClick={() => toggleRightSelect(campaign.id)}
                >
                  <Checkbox
                    checked={selectedRight.has(campaign.id)}
                    onCheckedChange={() => toggleRightSelect(campaign.id)}
                    onClick={(e) => e.stopPropagation()}
                    className="h-3.5 w-3.5"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-foreground truncate">{campaign.name}</p>
                    <p className="text-2xs text-muted-foreground">Campaign ID: {campaign.id}</p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 shrink-0 text-muted-foreground hover:text-destructive"
                    aria-label={`Remove ${campaign.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      removeIds([campaign.id]);
                    }}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </motion.div>
              ))}
              </AnimatePresence>
            )}
          </ScrollArea>
        </div>
      </div>

      {/* Flow footer, as in the Campaign Creator */}
      <StepFooter
        onBack={onBack}
        backLabel="Back to rule"
        onNext={onApplyRule}
        nextDisabled={addedIds.size === 0}
        reason="Add at least one campaign to apply this rule"
        onPointReason={() => point('input[aria-label="Search all campaigns"]')}
        nextAction={() => mockRequest()}
        nextLabel={isEdit ? "Update Campaigns" : "Apply Rule"}
        nextMorph={isEdit ? { working: "Updating", done: "Updated" } : { working: "Activating", done: "Activated" }}
      />
    </div>
  );
}

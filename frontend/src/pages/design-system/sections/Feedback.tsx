import { useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { Group, Specimen } from "@/components/design-system/Specimen";
import { noop } from "@/components/design-system/samples";
import { BarIconButton } from "@/components/bars";
import { EmptyState, JourneySteps, ReasonMark, StepFooter, StepIndicator, WithReason, type JourneyStep } from "@/components/kit";
import { AnxFilter } from "@/components/icons";
import { HoldButton } from "@/components/motion/HoldButton";
import { NameCell, StatusBadge, StatusLine, ToneMark } from "@/components/status/StatusBadge";
import { LiquidToast } from "@/components/toast/LiquidToaster";
import { AlertDialog, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { LeaveQuestion } from "@/hooks/useLeaveGuard";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { ToastItem } from "@/lib/toast/store";

function Status() {
  return (
    <Group title="Status">
      <Specimen name="Pills">
        <div className="flex flex-wrap items-center gap-2">
          {(["live", "paused", "scheduled", "out_of_budget", "completed", "archived"] as const).map((s) => <StatusBadge key={s} status={s} />)}
        </div>
      </Specimen>
      <Specimen name="Marks" note="Quiet, for the line under a name">
        <div className="flex flex-wrap items-center gap-4">
          {["active", "failed", "partial", "scheduled", "paused", "archived"].map((s) => <ToneMark key={s} status={s} />)}
        </div>
      </Specimen>
      <Specimen name="Campaign line"><StatusLine status="out_of_budget" extra={["Sponsored Products", "Manual"]} /></Specimen>
      <Specimen name="Name with its status"><div className="w-64 text-sm"><NameCell name="Brand Awareness · Q1 2026" status="active" extra={["SKU-1204", "$24.50"]} /></div></Specimen>
      <Specimen name="Status pill · Tooltip" tips><StatusBadge status="out_of_budget" /></Specimen>
    </Group>
  );
}

function Hints() {
  return (
    <Group title="Tooltips and reasons">
      <Specimen name="Tool tooltip" tips><BarIconButton icon={AnxFilter} label="Filter" hint="2 applied" /></Specimen>
      <Specimen name="Why a button is disabled" note="The mark sits in the button; hovering says what's missing" tips>
        <WithReason reason="Pick at least one campaign to continue"><Button size="xs" disabled><ReasonMark show />Continue</Button></WithReason>
      </Specimen>
    </Group>
  );
}

function Dialogs() {
  return (
    <Group title="Dialogs" note="The page behind is dimmed while one is open.">
      <Specimen name="Form dialog" open="button" surfaceOnly className="w-[512px]">
        <Dialog>
          <DialogTrigger asChild><Button size="xs">Rename</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Rename campaign</DialogTitle><DialogDescription>The new name shows in every report.</DialogDescription></DialogHeader>
            <Input defaultValue="Brand Awareness Q1" className="text-xs" />
            <DialogFooter><Button size="xs" variant="text">Cancel</Button><Button size="xs">Save</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </Specimen>
      <Specimen name="Alert" note="Closes only when the question is answered" open="button" surfaceOnly className="w-[384px]">
        <AlertDialog>
          <AlertDialogTrigger asChild><Button size="xs">Leave</Button></AlertDialogTrigger>
          <LeaveQuestion message="Your changes to this campaign will be lost." onLeave={noop} />
        </AlertDialog>
      </Specimen>
      <Specimen name="Hold to confirm" note="For deleting and archiving: press and hold until it fills"><HoldButton size="xs" onConfirm={noop}>Archive</HoldButton></Specimen>
    </Group>
  );
}

const TOASTS: Partial<ToastItem>[] = [
  { kind: "success", title: "Campaign saved", description: "Brand Awareness Q1 is live." },
  { kind: "error", title: "That didn't go through", description: "Nothing was changed. Try again.", details: "Row 14: Missing required column 'campaignId'" },
  { kind: "warning", title: "86 COGS rows applied, 4 conflicts", description: "Open the file's card for the rows that need fixing." },
  { kind: "info", title: "Export started", description: "We'll email you the file.", link: { label: "Open Logs", to: "/settings/logs" } },
  { kind: "loading", title: "Syncing your data", description: "This takes about a minute." },
  { kind: "notification", title: "ROAS dropped 18% on Summer Sale", description: "It's below the target you set.", meta: "Just now" },
  { kind: "default", title: "Campaign archived", action: { label: "Undo", onClick: noop } },
];
const STILL = { x: 0, top: 0, bellX: 0, vw: 1600, vh: 900, island: false };

function Toasts() {
  const name: Record<string, string> = { success: "Success", error: "Error, with details", warning: "Warning", info: "Information, with a link", loading: "Loading", notification: "Notification", default: "Plain, with an action" };
  return (
    <Group title="Toasts" note="They come out of the action island.">
      {TOASTS.map((t) => (
        <Specimen key={t.kind} name={name[t.kind!]}>
          <LiquidToast t={{ id: `ds-${t.kind}`, version: 1, duration: Infinity, origin: "island", createdAt: 0, ...t } as ToastItem} offset={0} anchor={STILL} onHeight={noop} />
        </Specimen>
      ))}
    </Group>
  );
}

function Empty() {
  return (
    <Group title="Empty, loading and error">
      {([
        ["Nothing yet", <EmptyState key="1" compact title="No automations yet" tip="Create one and it runs on its own." action={{ label: "Create automation", onClick: noop }} />],
        ["Search found nothing", <EmptyState key="2" compact kind="no-results" query="vegan" secondary={{ label: "Clear search", onClick: noop }} />],
        ["Filters hide everything", <EmptyState key="3" compact kind="filtered" action={{ label: "Clear filters", onClick: noop }} />],
        ["Didn't load", <EmptyState key="4" compact kind="error" action={{ label: "Try again", onClick: noop }} />],
      ] as [string, ReactNode][]).map(([name, node]) => (
        <Specimen key={name} name={name} className="w-[340px]"><div className="rounded-lg bg-card shadow-card">{node}</div></Specimen>
      ))}
      <Specimen name="Placeholder while loading"><div className="w-64 space-y-2 rounded-lg bg-card p-4 shadow-card"><Skeleton className="h-3 w-24" /><Skeleton className="h-6 w-40" /><Skeleton className="h-3 w-full" /></div></Specimen>
      <Specimen name="Button while it works"><Button size="xs"><Loader2 className="animate-spin" /> Saving…</Button></Specimen>
    </Group>
  );
}

const STEPS: JourneyStep[] = [
  { id: "1", label: "Products", state: "done", eyebrow: "Products", value: "4 products", onClick: noop },
  { id: "2", label: "Structure", state: "done", eyebrow: "Structure", value: "Standard", onClick: noop, issue: true },
  { id: "3", label: "Targeting", state: "active" },
  { id: "4", label: "Budget", state: "ahead", visited: true, onClick: noop },
  { id: "5", label: "Review", state: "locked" },
];

function Flows() {
  const [step] = useState({ current: 2, total: 4, label: "Choose campaigns" });
  return (
    <Group title="Steps and footers">
      <Specimen wide name="Journey steps" note="Done, done with a problem, current, visited, not reached yet"><JourneySteps ariaLabel="Example" steps={STEPS} /></Specimen>
      <Specimen name="Step count"><StepIndicator {...step} /></Specimen>
      <Specimen wide name="Step footer" note="Back, where you are, save a draft, and the next step"><StepFooter onBack={noop} step={step} draft={{ onSave: noop }} nextLabel="Next: Schedule" onNext={noop} /></Specimen>
      <Specimen wide name="Step footer · Can't continue yet"><StepFooter onBack={noop} step={step} nextLabel="Next: Schedule" nextDisabled reason="Pick at least one campaign to continue" onNext={noop} /></Specimen>
    </Group>
  );
}

export default function Feedback() {
  return (
    <>
      <Status />
      <Hints />
      <Dialogs />
      <Toasts />
      <Empty />
      <Flows />
    </>
  );
}

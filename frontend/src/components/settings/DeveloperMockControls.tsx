import type { ReactNode } from "react";
import { Bell, CheckCircle2, Info, Loader2, Trash2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BarSegmented } from "@/components/bars";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import {
  pushMockNotification,
  setNotificationPreviewMode,
  useNotificationPreview,
  type NotificationPreview,
} from "@legacy/shell/notifications-bridge";

/**
 * Developer mock controls: force any notification or toast state, to look at it without waiting for the real thing.
 *
 * Two kinds of toast reach the user:
 *  - notifications, which come out of the bell and land in the notification centre;
 *  - system toasts, which come out of the island in three moods: blue information, green success, red failure.
 *    A failure can carry the full story behind "Show details" and a text link to the page where it can be fixed.
 */

const ACTIVITY = "/advertising/campaign-creator?view=activity";

const SYSTEM: { group: string; items: { label: string; tone: "info" | "success" | "error" | "neutral"; fire: () => void }[] }[] = [
  {
    group: "Information",
    items: [
      {
        label: "Sync started",
        tone: "info",
        fire: () => toast.info("Syncing your Walmart store", { description: "New numbers appear in a few minutes. You can keep working." }),
      },
      {
        label: "With a link",
        tone: "info",
        fire: () =>
          toast.info("2 creation runs are still in progress", {
            description: "Campaign Creator keeps going in the background.",
            link: { label: "Open Creation activity", to: ACTIVITY },
          }),
      },
    ],
  },
  {
    group: "Success",
    items: [
      { label: "Saved", tone: "success", fire: () => toast.success("Changes saved", { description: "3 campaigns updated." }) },
      {
        label: "Campaigns created",
        tone: "success",
        fire: () =>
          toast.success("12 campaigns created", {
            description: "They go live on the marketplace within a few minutes.",
            link: { label: "Open Campaign Manager", to: "/advertising/campaigns" },
          }),
      },
    ],
  },
  {
    group: "Failure",
    items: [
      {
        label: "Run timed out",
        tone: "error",
        fire: () =>
          toast.error("Campaign creation failed", {
            description: "Spring launch · 18 campaigns weren't created.",
            details:
              "The marketplace timed out after 30 seconds while creating ad groups.\n\nCreated before it stopped: 4 of 18 campaigns, 9 of 36 ad groups.\nNothing was charged. Retrying runs the same request again from where it stopped.\n\nRequest ID: cc-7f31-9b2e",
            link: { label: "Open Creation activity", to: ACTIVITY },
          }),
      },
      {
        label: "Budget rejected",
        tone: "error",
        fire: () =>
          toast.error("Walmart rejected a campaign setting", {
            description: "Holiday SP · Budget rejected.",
            details:
              "The marketplace rejected $25 as the daily budget for “Holiday SP — Exact”. Walmart needs at least $40 a day for this campaign type.\n\nRetry reopens the creator on the Objectives step with your plan saved, so you only change the budget.",
            link: { label: "Fix in Campaign Creator", to: ACTIVITY },
          }),
      },
      {
        label: "Upload failed",
        tone: "error",
        fire: () =>
          toast.error("Bulk upload failed", {
            description: "campaign-budgets.csv · 3 rows couldn't be read.",
            details: "Row 14: “Daily budget” is empty.\nRow 27: “$1,2O0” isn't a number (there's a letter O).\nRow 31: Campaign ID 88213 doesn't exist in this store.\n\nThe other 46 rows weren't applied either — fix the 3 rows and upload the file again.",
            link: { label: "Open Campaign Manager", to: "/advertising/campaigns" },
          }),
      },
    ],
  },
  {
    group: "Flows",
    items: [
      {
        label: "Loading → success",
        tone: "neutral",
        fire: () =>
          toast.promise(new Promise((r) => setTimeout(r, 1800)), { loading: "Saving changes…", success: "Changes saved", error: "Couldn't save" }),
      },
      {
        label: "Loading → failure",
        tone: "neutral",
        fire: () =>
          toast.promise(new Promise((_, rej) => setTimeout(rej, 1800)), { loading: "Exporting report…", success: "Report ready", error: "Export failed" }),
      },
    ],
  },
];

const TONE: Record<string, { icon: ReactNode; cls: string }> = {
  info: { icon: <Info className="h-3.5 w-3.5" />, cls: "text-info-500" },
  success: { icon: <CheckCircle2 className="h-3.5 w-3.5" />, cls: "text-success" },
  error: { icon: <XCircle className="h-3.5 w-3.5" />, cls: "text-destructive" },
  neutral: { icon: <Loader2 className="h-3.5 w-3.5" />, cls: "text-muted-foreground" },
};

function Group({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-xl border border-border bg-card p-4">
      <div>
        <h3 className="text-sm font-medium text-foreground">{title}</h3>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
      {children}
    </section>
  );
}

export function DeveloperMockControls() {
  const preview = useNotificationPreview();
  return (
    <div className="space-y-4">
      <p className="rounded-lg border border-dashed border-border bg-muted/40 px-3 py-2 font-mono text-2xs text-muted-foreground">
        Developer mock controls — force states to look at them. Nothing here changes real data.
      </p>

      <Group title="Notifications" hint="Come out of the bell and land in the notification centre.">
        <div className="flex flex-wrap items-center gap-3">
          <span className="w-28 text-xs text-muted-foreground">Centre shows</span>
          <BarSegmented<NotificationPreview>
            value={preview}
            onChange={setNotificationPreviewMode}
            aria-label="Notification centre state"
            items={[
              { value: "empty", label: "Empty" },
              { value: "normal", label: "Normal" },
              { value: "incoming", label: "Incoming" },
            ]}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="w-28 text-xs text-muted-foreground">Trigger</span>
          <Button variant="outline" size="xs" className="gap-1.5" onClick={pushMockNotification}>
            <Bell className="h-3.5 w-3.5" /> Send a notification
          </Button>
        </div>
      </Group>

      <Group title="System toasts" hint="Come out of the island: blue information, green success, red failure. Failures expand to say what happened.">
        <div className="space-y-2.5">
          {SYSTEM.map((g) => (
            <div key={g.group} className="flex flex-wrap items-center gap-2">
              <span className="w-28 shrink-0 text-xs text-muted-foreground">{g.group}</span>
              {g.items.map((it) => (
                <Button key={it.label} variant="outline" size="xs" className="gap-1.5" onClick={it.fire}>
                  <span className={cn(TONE[it.tone].cls)}>{TONE[it.tone].icon}</span>
                  {it.label}
                </Button>
              ))}
            </div>
          ))}
          <div className="flex items-center gap-2 border-t border-border pt-2.5">
            <span className="w-28 shrink-0 text-xs text-muted-foreground">Clear</span>
            <Button variant="ghost" size="xs" className="gap-1.5 text-muted-foreground" onClick={() => toast.dismiss()}>
              <Trash2 className="h-3.5 w-3.5" /> Dismiss all toasts
            </Button>
          </div>
        </div>
      </Group>
    </div>
  );
}

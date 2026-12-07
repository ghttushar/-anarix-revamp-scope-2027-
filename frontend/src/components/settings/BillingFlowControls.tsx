import type { ReactNode } from "react";
import { Switch } from "@/components/ui/switch";
import { useTrial } from "@/contexts/TrialContext";
import { useMaintenance } from "@/contexts/MaintenanceContext";
import { setPageMock, usePageMock } from "@/lib/mockStates";

/** One mock state: a label, what it shows, and an on/off switch. */
export function MockStateRow({ title, hint, checked, onChange }: { title: string; hint: ReactNode; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 p-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground">{title}</p>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} aria-label={title} />
    </label>
  );
}

/**
 * Developer tab: every mock state as one switch. On forces the state and keeps it there; off returns to normal.
 * Preferences itself is never covered by any of them, so they can always be switched off again.
 */
export function BillingFlowControls() {
  const { trial, holdState } = useTrial();
  const { maintenanceMode, setMaintenanceMode } = useMaintenance();
  const pageMock = usePageMock();

  return (
    <section className="space-y-3 rounded-xl border border-border bg-card p-4">
      <div>
        <h3 className="text-sm font-medium text-foreground">Mock states</h3>
        <p className="text-xs text-muted-foreground">Switch a state on to see its screen anywhere in the app. Preferences always stays open.</p>
      </div>
      <div className="divide-y divide-border rounded-lg border border-border">
        <MockStateRow
          title="Data syncing"
          hint="The first-sync screen a new store sees while its data comes in."
          checked={trial === "syncing"}
          onChange={(on) => holdState(on ? "syncing" : null)}
        />
        <MockStateRow
          title="Plan expired"
          hint="The trial / plan has lapsed; pages show the expired screen."
          checked={trial === "expired"}
          onChange={(on) => holdState(on ? "expired" : null)}
        />
        <MockStateRow
          title="Maintenance mode"
          hint="Pages show the under-maintenance screen."
          checked={maintenanceMode}
          onChange={(on) => setMaintenanceMode(on)}
        />
        <MockStateRow
          title="Loading state"
          hint="Pages show their loading skeletons."
          checked={pageMock === "loading"}
          onChange={(on) => setPageMock(on ? "loading" : null)}
        />
        <MockStateRow
          title="Empty state"
          hint="Pages show the empty state, as if there were no data yet."
          checked={pageMock === "empty"}
          onChange={(on) => setPageMock(on ? "empty" : null)}
        />
      </div>
    </section>
  );
}

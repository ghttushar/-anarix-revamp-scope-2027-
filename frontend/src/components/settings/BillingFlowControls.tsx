import type { ReactNode } from "react";
import { Switch } from "@/components/ui/switch";
import { useTrial } from "@/contexts/TrialContext";
import { useMaintenance } from "@/contexts/MaintenanceContext";
import { useBilling, type DevBillingState } from "@/contexts/BillingContext";
import { setPageMock, usePageMock } from "@/lib/mockStates";
import { Button } from "@/components/ui/button";
import { resetSessionStorage } from "@/contexts/SessionContext";
import { ONBOARDING_DRAFT_KEY } from "@/components/onboarding/OnboardingFlow";
import { setSurfaceShadows, useSurfaceShadows } from "@/lib/surfaceShadows";
import { setSoftPage, useSoftPage } from "@/lib/softPage";
import { setPreviewPages, usePreviewPages } from "@/lib/previewPages";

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
  const { devState, setDevState } = useBilling();
  const billingRow = (s: DevBillingState) => ({ checked: devState === s, onChange: (on: boolean) => setDevState(on ? s : "normal") });

  return (
    <section className="space-y-3 rounded-xl border border-border bg-card p-4">
      <div>
        <h3 className="text-sm font-medium text-foreground">Mock states</h3>
        <p className="text-xs text-muted-foreground">Switch a state on to see its screen anywhere in the app. Preferences always stays open.</p>
      </div>
      <div className="divide-y divide-border rounded-lg border border-border">
        <MockStateRow
          title="Data syncing"
          hint="Every page is blocked by the first-sync screen until it's switched off."
          checked={trial === "syncing"}
          onChange={(on) => holdState(on ? "syncing" : null)}
        />
        <MockStateRow
          title="Plan expired"
          hint="Every page shows the renew screen, whatever is picked in the nav."
          checked={trial === "expired"}
          onChange={(on) => holdState(on ? "expired" : null)}
        />
        <MockStateRow
          title="Maintenance mode"
          hint="Every page shows the tune-up screen; Ann invites you to a round of tic-tac-toe."
          checked={maintenanceMode}
          onChange={(on) => setMaintenanceMode(on)}
        />
        <MockStateRow
          title="Loading state"
          hint="Keeps the loading state on (it also plays briefly on every refresh). Pages work, Ann chats, a toast stays up."
          checked={pageMock === "loading"}
          onChange={(on) => setPageMock(on ? "loading" : null)}
        />
        <MockStateRow
          title="Empty state"
          hint="No account connected: pages work, data areas ask you to connect an account."
          checked={pageMock === "empty"}
          onChange={(on) => setPageMock(on ? "empty" : null)}
        />
        <MockStateRow
          title="Partial data"
          hint="Some charts, tables and numbers have data; the rest say they couldn't find any for the range."
          checked={pageMock === "partial"}
          onChange={(on) => setPageMock(on ? "partial" : null)}
        />
        <MockStateRow
          title="Error 404"
          hint="Every page shows the not-found screen, with a way back."
          checked={pageMock === "notFound"}
          onChange={(on) => setPageMock(on ? "notFound" : null)}
        />
        <MockStateRow title="Billing · payment failed" hint="The last invoice failed: Billing shows Pay now and the card to update." {...billingRow("past_due")} />
        <MockStateRow title="Billing · cancel scheduled" hint="The App plan ends at the period end: Billing shows Resume plan." {...billingRow("cancel_scheduled")} />
        <MockStateRow title="Billing · low credits" hint="About 50 Ann credits left: Billing nudges a top-up or a bigger Ann Plus." {...billingRow("low_credits")} />
        <MockStateRow title="Billing · monthly plan" hint="The App plan is billed monthly: Billing offers yearly savings." {...billingRow("monthly")} />
      </div>
      <div className="flex items-center gap-4 rounded-lg border border-border px-3 py-2.5">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-foreground">Restart onboarding</p>
          <p className="text-2xs text-muted-foreground">Signs out, removes every connected account and starts again at sign-up.</p>
        </div>
        <Button size="xs" variant="outline" onClick={restartOnboarding}>
          Restart
        </Button>
      </div>
    </section>
  );
}

/** Back to the very start: no session, no accounts, no saved onboarding draft. A full reload resets every context. */
function restartOnboarding() {
  resetSessionStorage();
  ["anarix_accounts", "anarix_onboarding_complete", "anarix_current_account", "anarix_current_store", ONBOARDING_DRAFT_KEY].forEach((k) => localStorage.removeItem(k));
  Object.keys(localStorage)
    .filter((k) => k.startsWith(ONBOARDING_DRAFT_KEY + ":"))
    .forEach((k) => localStorage.removeItem(k));
  window.location.assign("/signup");
}

/** Developer tab: how the page's own surfaces look (not a mock state, so it lives apart from them). */
export function DisplayControls() {
  const shadows = useSurfaceShadows();
  const softPage = useSoftPage();
  const previewPages = usePreviewPages();
  return (
    <section className="space-y-3 rounded-xl border border-border bg-card p-4">
      <div>
        <h3 className="text-sm font-medium text-foreground">Display</h3>
        <p className="text-xs text-muted-foreground">Applies in light and dark mode, on this browser.</p>
      </div>
      <div className="divide-y divide-border rounded-lg border border-border">
        <MockStateRow
          title="Soft page background"
          hint="Grey page behind the cards and nav. Cards lose their outline; fields and search keep a soft one. Corners are squircles."
          checked={softPage}
          onChange={setSoftPage}
        />
        <MockStateRow
          title="Surface shadows"
          hint="Shadows under tables, charts, KPI and section cards on the page. Menus, popups, dialogs and toasts always keep theirs."
          checked={shadows}
          onChange={setSurfaceShadows}
        />
        <MockStateRow
          title="Preview pages"
          hint="Geographical Data and Creative Lab. Off for everyone by default: they're hidden from the nav, search and links until this is on."
          checked={previewPages}
          onChange={setPreviewPages}
        />
      </div>
    </section>
  );
}

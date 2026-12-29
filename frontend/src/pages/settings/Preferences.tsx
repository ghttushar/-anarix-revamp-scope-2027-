import { lazy, Suspense, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { ThemeSwitcher } from "@/components/settings/ThemeSwitcher";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCurrency, CURRENCIES } from "@/contexts/CurrencyContext";
import { Globe, Keyboard } from "lucide-react";
import { ShortcutEditor } from "@/features/shortcuts/ShortcutEditor";
import { UnderlineTabs } from "@/components/advertising/UnderlineTabs";
import { DeveloperMockControls } from "@/components/settings/DeveloperMockControls";
import { BillingFlowControls, DisplayControls } from "@/components/settings/BillingFlowControls";
import { ColourModeSetting, InterfaceSizeSetting, TableSetting } from "@/components/settings/DisplaySettings";
import { ColourVisionPreview } from "@/components/settings/ColourVisionPreview";
import { SecondaryColourSetting } from "@/components/settings/SecondaryColourPicker";
import { AutomationSettings } from "@/components/settings/AutomationSettings";
import { usePersistentState } from "@/hooks/usePersistentState";
import { cn } from "@/lib/utils";

// every component in the app: loaded only when its tab is opened
const DesignSystemTab = lazy(() => import("@/components/settings/DesignSystemTab"));

type PrefsTab = "general" | "automation" | "developer" | "design-system";
const TABS: { value: PrefsTab; label: string }[] = [
  { value: "general", label: "General" },
  { value: "automation", label: "Automation" },
  { value: "developer", label: "Developer" },
  { value: "design-system", label: "Design system" },
];

/** ?tab=… or the old #edit-alerts deep link picks the tab on arrival. */
function tabFromUrl(): PrefsTab | null {
  if (typeof window === "undefined") return null;
  if (window.location.hash === "#edit-alerts") return "automation";
  const t = new URLSearchParams(window.location.search).get("tab");
  return TABS.some((x) => x.value === t) ? (t as PrefsTab) : null;
}

export default function Preferences() {
  const [tab, setTab] = usePersistentState<PrefsTab>("prefs:tab", tabFromUrl() ?? "general");
  const [, setParams] = useSearchParams();
  const { displayCurrency, setDisplayCurrency, exchangeRate, lastUpdated } = useCurrency();
  const currencyList = Object.values(CURRENCIES);

  useEffect(() => {
    const t = tabFromUrl();
    if (t) setTab(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // each tab has its own address, so it can be linked to
  const pickTab = (v: string) => {
    setTab(v as PrefsTab);
    setParams({ tab: v }, { replace: true });
  };

  return (
    <AppLayout>
      <div className={cn("mx-auto space-y-8", tab !== "design-system" && "max-w-3xl")}>

        <UnderlineTabs sticky tabs={TABS} value={tab} onChange={pickTab} />

        {tab === "developer" && (
          <div className="space-y-4">
            <SecondaryColourSetting />
            <DisplayControls />
            <ColourVisionPreview />
            <BillingFlowControls />
            <DeveloperMockControls />
          </div>
        )}

        {tab === "automation" && <AutomationSettings />}

        {tab === "design-system" && <Suspense fallback={null}><DesignSystemTab /></Suspense>}

        {tab === "general" && (
          <>
            {/* Theme */}
            <section className="space-y-4">
              <div>
                <h2 className="font-heading text-base font-medium text-foreground">Theme</h2>
                <p className="text-sm text-muted-foreground">Select your preferred color scheme</p>
              </div>
              <ThemeSwitcher />
            </section>

            <Separator />
            <InterfaceSizeSetting />

            <Separator />
            <TableSetting />

            <Separator />
            <ColourModeSetting />

            <Separator />

            {/* Currency Display */}
            <section className="space-y-4">
              <div className="flex items-center gap-2">
                <Globe className="h-5 w-5 text-muted-foreground" />
                <h2 className="font-heading text-base font-medium text-foreground">Currency Display</h2>
              </div>
              <div className="rounded-lg border border-border bg-card p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-foreground">Display Currency</p>
                    <p className="text-xs text-muted-foreground">All monetary values will be converted to this currency</p>
                  </div>
                  <Select value={displayCurrency} onValueChange={setDisplayCurrency}>
                    <SelectTrigger className="w-[200px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {currencyList.map((c) => (
                        <SelectItem key={c.code} value={c.code}>
                          {c.symbol} {c.code} — {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {displayCurrency !== "USD" && (
                  <>
                    <Separator />
                    <div className="rounded-md bg-muted/70 p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-foreground font-medium">Current Rate</span>
                        <span className="text-sm font-mono text-foreground">
                          1 USD = {exchangeRate.toFixed(2)} {displayCurrency}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-muted-foreground">Last Updated</span>
                        <span className="text-xs text-muted-foreground">
                          {lastUpdated.toLocaleDateString()} {lastUpdated.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </div>
                    </div>
                  </>
                )}

                <Separator />
                <div className="rounded-md border border-border bg-muted/30 p-3">
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Exchange rates are calculated according to international market rates in realtime.
                    All underlying data is stored in the marketplace's base currency (USD).
                    The conversion is for display purposes only and does not affect actual billing or reporting values.
                  </p>
                </div>
              </div>
            </section>

            <Separator />

            {/* Keyboard Shortcuts */}
            <section className="space-y-4" id="shortcuts">
              <div>
                <div className="flex items-center gap-2">
                  <Keyboard className="h-5 w-5 text-muted-foreground" />
                  <h2 className="font-heading text-base font-medium text-foreground">Keyboard Shortcuts</h2>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  Click any key combination to record a new one. Press{" "}
                  <kbd className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">?</kbd> anywhere to see them all.
                </p>
              </div>
              <ShortcutEditor />
            </section>
          </>
        )}
      </div>
    </AppLayout>
  );
}

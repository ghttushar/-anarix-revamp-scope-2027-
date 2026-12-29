import { useRef, type ReactNode } from "react";
import { InlineKPIStrip } from "@/components/advertising/InlineKPIStrip";
import { PerformanceChart } from "@/components/charts/PerformanceChart";
import { AanProvider } from "@/components/aan/AanContext";
import { Frame, Group, Specimen, type Step } from "@/components/design-system/Specimen";
import { noop, PREVIOUS, RANGE } from "@/components/design-system/samples";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { KeyboardShortcutsDialog } from "@/components/shortcuts/KeyboardShortcutsDialog";
import { DataVeil } from "@/components/states/DataVeil";
import { MaintenanceStage } from "@/components/states/MaintenanceStage";
import { NotFoundStage } from "@/components/states/NotFoundStage";
import { PlanExpiredStage } from "@/components/states/PlanExpiredStage";
import { EmptyBanner } from "@/components/states/StateGate";
import { SyncingStage } from "@/components/states/SyncingStage";
import { ImpactTable } from "@/components/tables/ImpactTable";
import { SidebarProvider } from "@/components/ui/sidebar";
import { ActivePanelProvider } from "@/contexts/ActivePanelContext";
import { TagsProvider } from "@/contexts/TagsContext";
import { mockChartData } from "@/data/mockCampaigns";
import { mockImpactCampaigns } from "@/data/mockImpactData";
import { FloatingActionIsland } from "@/features/creative/FloatingActionIsland";
import { CommandPalette, useCommandPalette } from "@/features/creative/CommandPalette";
import type { PageMock } from "@/lib/mockStates";
import NotificationEmpty from "@legacy/app/components/notifications/notification-empty";
import { LegacyNotificationsDrawer } from "@legacy/shell/notifications-bridge";
import { KPIS, METRICS } from "../kpiSamples";

const Own = ({ children }: { children: ReactNode }) => (
  <ActivePanelProvider><AanProvider>{children}</AanProvider></ActivePanelProvider>
);

function Nav({ open = true, wide = open }: { open?: boolean; wide?: boolean }) {
  return (
    <Own>
      <Frame width={wide ? 252 : 74} height={900}>
        <SidebarProvider defaultOpen={open} className="!min-h-0 h-full w-auto"><AppSidebar /></SidebarProvider>
      </Frame>
    </Own>
  );
}

function Navigation() {
  const at = "/profitability/dashboard";
  return (
    <Group title="Nav">
      <Specimen name="Pinned open" note="Up to two groups stay open" at={at} open='[data-sidebar="group"]:nth-child(3) [data-sidebar="group-label"]'><Nav /></Specimen>
      <Specimen name="Folded" note="An icon rail" at={at}><Nav open={false} /></Specimen>
      <Specimen name="Folded · Under the pointer" note="Opens over the page; the pin keeps it open" at={at} open={{ hover: "[data-app-sidebar]" }}><Nav open={false} wide /></Specimen>
      <Specimen name="Folded · Icon tooltip" surfaceOnly at={at} open={{ tip: 'a[href="/glance"]' }}><Nav open={false} /></Specimen>
      <Specimen name="Marketplaces open" note="Unfolds while the pointer is on the section" at={at} open={{ hover: "[data-app-sidebar] .uppercase" }}><Nav /></Specimen>
      <Specimen name="Accounts of a marketplace" surfaceOnly className="w-[260px]" at={at} open={{ hover: "[data-mp-trigger]" }}><Nav /></Specimen>
      <Specimen name="Accounts · None connected" surfaceOnly className="w-[260px]" at={at} open={{ hover: "div:nth-child(3) > div > [data-mp-trigger]" }}><Nav /></Specimen>
      <Specimen name="Profile menu" surfaceOnly className="w-[280px]" at={at} open="[data-sidebar-foot] button"><Nav /></Specimen>
      <Specimen name="Profile menu · From the folded nav" surfaceOnly className="w-[280px]" at={at} open="[data-sidebar-foot] button"><Nav open={false} /></Specimen>
    </Group>
  );
}

const STATUS = [{ value: "all", label: "All" }, { value: "active", label: "Active" }, { value: "paused", label: "Paused" }];

function Bars() {
  const search = { value: "", onChange: noop, placeholder: "Search campaigns" };
  const date = { showDateRange: true, dateRangeOverride: RANGE, onDateRangeOverrideChange: noop };
  const filters = [{ key: "status", label: "Status", value: "all", options: STATUS, onChange: noop }];
  return (
    <Group title="Page bar" note="At the top of every page: search, date range, this page's settings, then the store. It pins to the top as the page scrolls.">
      <Specimen wide name="Search, dates and settings"><AppTaskbar search={search} {...date} showFrequency filters={filters} showAdType /></Specimen>
      <Specimen wide name="Dates only"><AppTaskbar {...date} /></Specimen>
      <Specimen wide name="A level inside another page"><AppTaskbar breadcrumbs={[{ label: "Campaign Manager", href: "/advertising/campaigns" }, { label: "Brand Awareness · Q1 2026" }]} {...date} showAdType /></Specimen>
      <Specimen name="Store menu" surfaceOnly className="w-[300px]" open='[aria-label^="Store:"]'><AppTaskbar {...date} /></Specimen>
      <Specimen name="Store tooltip" surfaceOnly open={{ tip: '[aria-label^="Store:"]' }}><AppTaskbar {...date} /></Specimen>
      <Specimen name="Frequency" surfaceOnly open="text=Frequency"><AppTaskbar showFrequency /></Specimen>
      <Specimen name="Ad type" surfaceOnly open="text=Ad type"><AppTaskbar showAdType /></Specimen>
    </Group>
  );
}

const Island = () => <Own><Frame width={440} height={96}><FloatingActionIsland /></Frame></Own>;

function Actions() {
  const at = "/profitability/dashboard";
  const tip = (name: string, label: string) => <Specimen name={name} surfaceOnly at={at} open={{ tip: `[data-glide-tip="${label}"]` }}><Island /></Specimen>;
  return (
    <Group title="Action island" note="Floats at the bottom of every page and can be dragged. Toasts come out of it.">
      <Specimen name="Rest" at={at}><Island /></Specimen>
      <Specimen name="Hover" note="It glows" at={at} open={{ hover: "[data-island]" }}><Island /></Specimen>
      {tip("Tooltip · Notifications", "Notifications")}
      {tip("Tooltip · Refresh", "Refresh")}
      {tip("Tooltip · Keyboard shortcuts", "Keyboard shortcuts")}
    </Group>
  );
}

function Notifications() {
  const drawer = <LegacyNotificationsDrawer open onClose={noop} />;
  const Drawer = ({ name, note, open }: { name: string; note?: string; open?: Step | Step[] }) => <Specimen name={name} note={note} className="w-[420px]" surfaceOnly open={open}>{drawer}</Specimen>;
  return (
    <Group title="Notifications" note="A drawer from the right, over a blurred page.">
      <Specimen name="All" className="w-[420px]" surfaceOnly>{drawer}</Specimen>
      <NotificationStates Drawer={Drawer} />
      <Specimen name="Nothing yet"><div className="np-scope w-[420px] rounded-lg border border-border bg-card"><NotificationEmpty tab="all" /></div></Specimen>
      <Specimen name="All read"><div className="np-scope w-[420px] rounded-lg border border-border bg-card"><NotificationEmpty tab="unread" /></div></Specimen>
      <Specimen name="Nothing that day"><div className="np-scope w-[420px] rounded-lg border border-border bg-card"><NotificationEmpty tab="all" filtered /></div></Specimen>
    </Group>
  );
}

function NotificationStates({ Drawer }: { Drawer: (p: { name: string; note?: string; open?: Step | Step[] }) => ReactNode }) {
  return (
    <>
      {Drawer({ name: "Two opened", note: "At most two stay open", open: ["li:nth-child(1) [aria-expanded]", "li:nth-child(3) [aria-expanded]"] })}
      {Drawer({ name: "Unread", open: '[role="tab"]:nth-child(2)' })}
      {Drawer({ name: "What's new", open: '[role="tab"]:nth-child(3)' })}
    </>
  );
}

/** Opens the command menu the way the app does. */
function OpenMenu() {
  const { open } = useCommandPalette();
  return <button type="button" onClick={open}>Open</button>;
}

function Keyboard() {
  return (
    <Group title="Keyboard">
      <Specimen name="Command menu" note="⌘K" surfaceOnly className="w-[560px]" open="button"><CommandPalette><OpenMenu /></CommandPalette></Specimen>
      <Specimen name="Command menu · Searching" surfaceOnly className="w-[560px]" open={["button", { type: "[cmdk-input]", value: "camp" }]}><CommandPalette><OpenMenu /></CommandPalette></Specimen>
      <Specimen name="Command menu · No results" surfaceOnly className="w-[560px]" open={["button", { type: "[cmdk-input]", value: "qqqq" }]}><CommandPalette><OpenMenu /></CommandPalette></Specimen>
      <Specimen name="Shortcuts" className="w-[740px]"><KeyboardShortcutsDialog open onOpenChange={noop} /></Specimen>
    </Group>
  );
}

/** A small page (metrics, a chart, a table) whose data regions take the state. */
function Veiled({ mode }: { mode: PageMock }) {
  const root = useRef<HTMLDivElement>(null);
  return (
    <div ref={root} data-st-mode={mode} className="space-y-4">
      {mode === "empty" && <EmptyBanner />}
      <div data-kpi-chart className="overflow-hidden rounded-lg border border-border bg-card">
        <InlineKPIStrip items={KPIS} availableMetrics={METRICS} onMetricChange={noop} />
        <PerformanceChart data={mockChartData} selectedMetrics={["adSpend", "adSales"]} className="rounded-none border-0 border-t" />
      </div>
      <TagsProvider><ImpactTable data={mockImpactCampaigns} level="campaigns" previous={PREVIOUS} impact={RANGE} hideSelection /></TagsProvider>
      <DataVeil root={root} mode={mode} />
    </div>
  );
}

const Stage = ({ children, height = 640 }: { children: ReactNode; height?: number }) => <div className="flex" style={{ minHeight: height }}>{children}</div>;

function States() {
  return (
    <Group title="Page states" note="The page keeps its layout, headings and controls; only what has no data yet changes. The full-page ones replace it.">
      <Specimen wide name="Loading"><Veiled mode="loading" /></Specimen>
      <Specimen wide name="No account connected"><Veiled mode="empty" /></Specimen>
      <Specimen wide name="Some data missing"><Veiled mode="partial" /></Specimen>
      <Specimen wide name="First sync"><Stage><SyncingStage /></Stage></Specimen>
      <Specimen wide name="Plan expired"><Stage><PlanExpiredStage /></Stage></Specimen>
      <Specimen wide name="Maintenance" open={[{ wait: 1800 }]}><Stage height={760}><MaintenanceStage /></Stage></Specimen>
      <Specimen wide name="Maintenance · Playing" open={[{ wait: 1500 }, "text=Let's play"]}><Stage height={760}><MaintenanceStage /></Stage></Specimen>
      <Specimen wide name="Page not found"><Stage><NotFoundStage path="/advertising/campaings" /></Stage></Specimen>
    </Group>
  );
}

export default function Shell() {
  return (
    <>
      <Navigation />
      <Bars />
      <Actions />
      <Notifications />
      <Keyboard />
      <States />
    </>
  );
}

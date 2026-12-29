import { useEffect, useRef, type ReactNode } from "react";
import { AanArtifactViewer } from "@/components/aan/AanArtifactViewer";
import { AanProvider, useAan, type AanDraft } from "@/components/aan/AanContext";
import { AanConversation } from "@/components/aan/AanConversation";
import { AanCopilotPanel } from "@/components/aan/AanCopilotPanel";
import { AanGlyph } from "@/components/aan/AanGlyph";
import { AanInput } from "@/components/aan/AanInput";
import { AanLogo } from "@/components/aan/AanLogo";
import { AanMascot, type AanMascotState } from "@/components/aan/AanMascot";
import { AanOutlineIcon } from "@/components/aan/AanOutlineIcon";
import { AanPresenceProvider } from "@/components/aan/AanPresenceContext";
import { AanPresencePortal } from "@/components/aan/AanPresencePortal";
import { AanWorkspaceSidebar } from "@/components/aan/AanWorkspaceSidebar";
import { ArtifactCard } from "@/components/aan/ArtifactCard";
import { AskAanButton } from "@/components/aan/AskAanButton";
import { Frame, Group, Specimen, StateRow } from "@/components/design-system/Specimen";
import { noop } from "@/components/design-system/samples";
import { ActivePanelProvider } from "@/contexts/ActivePanelContext";
import AanWorkspacePage from "@/pages/aan/Workspace";

type Ann = ReturnType<typeof useAan>;

function Seed({ run }: { run: (ann: Ann) => void }) {
  const ann = useAan();
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    run(ann);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

/** An Ann of its own for each sample, put in a state once it's drawn. */
function OwnAnn({ seed, children }: { seed?: (ann: Ann) => void; children: ReactNode }) {
  return (
    <ActivePanelProvider>
      <AanProvider>
        {children}
        {seed && <Seed run={seed} />}
      </AanProvider>
    </ActivePanelProvider>
  );
}

const REPORT: AanDraft = {
  id: "ds-report", type: "report", status: "pending", title: "Last 7 Days Campaign Performance", description: "Amazon · Performance overview with charts",
  changes: [{ field: "Total Ad Spend", before: "N/A", after: "$10,973.60" }, { field: "Total Ad Sales", before: "N/A", after: "$36,955.24" }, { field: "Overall ROAS", before: "N/A", after: "3.37x" }],
};
const BIDS: AanDraft = {
  id: "ds-bids", type: "bid_change", status: "pending", title: "Keyword Bid Optimization", description: "Raise bids on keywords that convert, for the evening hours.",
  changes: [{ field: "wireless earbuds", before: "$1.35", after: "$1.65" }, { field: "bluetooth headphones", before: "$1.15", after: "$1.45" }, { field: "smart home devices", before: "$1.25", after: "$1.50" }],
};
const CARDS: AanDraft[] = [
  BIDS,
  { ...REPORT, status: "approved" },
  { ...REPORT, id: "ds-audit", type: "audit", status: "rejected", title: "Account Health Audit", description: "Health score 78/100", changes: REPORT.changes.slice(0, 2) },
  { ...BIDS, id: "ds-campaign", type: "campaign_edit", status: "editing", title: "Move budget to Brand Defense", description: "Shift $40 a day from two campaigns under target.", changes: BIDS.changes.slice(0, 2) },
  { ...BIDS, id: "ds-rule", type: "rule", title: "Pause keywords above 45% ACOS", description: "Runs daily, looks at the last 14 days.", changes: BIDS.changes.slice(0, 1) },
];

/** The parts Ann's mascot travels between, with the mascot. */
const Presence = ({ children }: { children: ReactNode }) => (
  <AanPresenceProvider>{children}<AanPresencePortal /></AanPresenceProvider>
);

const Panel = ({ seed }: { seed?: (ann: Ann) => void }) => (
  <OwnAnn seed={(a) => { a.openCopilot(); seed?.(a); }}>
    <div className="flex h-[820px] w-fit overflow-hidden rounded-lg border border-l-0 border-border"><AanCopilotPanel /></div>
  </OwnAnn>
);

const Input = ({ seed }: { seed?: (ann: Ann) => void }) => (
  <OwnAnn seed={seed}><Presence><AanInput /></Presence></OwnAnn>
);

const Talk = ({ seed }: { seed: (ann: Ann) => void }) => (
  <OwnAnn seed={(a) => { a.startNewConversation("Sample", "Looking at your last 7 days."); seed(a); }}>
    <Presence><div className="rounded-lg border border-border bg-surface"><AanConversation /></div></Presence>
  </OwnAnn>
);

const Page = ({ seed }: { seed?: (ann: Ann) => void }) => (
  <Frame width="100%" height={900}><OwnAnn seed={seed}><AanWorkspacePage /></OwnAnn></Frame>
);

const SideList = () => (
  <OwnAnn><div className="flex h-[640px] w-fit overflow-hidden rounded-lg border border-border bg-background"><AanWorkspaceSidebar /></div></OwnAnn>
);

const STATES: [AanMascotState, string][] = [["idle", "Resting"], ["listening", "Listening"], ["thinking", "Thinking"], ["working", "Working"], ["speaking", "Speaking"], ["anchor", "Beside a message"]];

export default function AnnSection() {
  return (
    <>
      <Group title="Ann" note="The shape is the state. At larger sizes the eyes follow the pointer.">
        <StateRow name="Mascot" states={STATES.map(([state, label]) => ({ state: label, node: <AanMascot state={state} size={64} /> }))} />
        <StateRow name="Marks" states={[
          { state: "Logo", node: <AanLogo /> },
          { state: "Icon", node: <AanOutlineIcon className="h-6 w-6" /> },
          { state: "Glyph", node: <AanGlyph size={24} staticEyes /> },
        ]} />
        <StateRow name="Ask Ann button" states={[
          { state: "Rest", node: <AskAanButton /> },
          { state: "Hover", open: { hover: "button" }, node: <AskAanButton /> },
          { state: "Focus", open: { focus: "button" }, node: <AskAanButton /> },
        ]} />
      </Group>

      <Group title="Ask Ann" note="The side panel. It opens from the action island and every Ask Ann button, with the page it was opened from as its context.">
        <Specimen name="Conversation" note="With a report to open"><Panel /></Specimen>
        <Specimen name="Opened about one thing" note="Page, subject and date range in the context bar">
          <Panel seed={(a) => { a.setContext({ page: "Campaign Manager", detail: "Brand Awareness · Q1 2026", dateRange: "Dec 1 – Dec 14" }); a.startNewConversation("Brand Awareness", "I'm looking at **Brand Awareness · Q1 2026** with you. What would you like to know?"); a.addMessage("Which keywords should I raise?", "user"); a.addMessage("Three keywords convert well and lose the evening auctions. Here's a draft:", "assistant", BIDS); }} />
        </Specimen>
        <Specimen name="Answering" note="The input is locked and Send becomes Stop">
          <Panel seed={(a) => { a.startNewConversation("Sample", "Hello! How can I help you today?"); a.addMessage("Compare this week with last week", "user"); a.setReplyPhase("thinking"); }} />
        </Specimen>
      </Group>

      <Group title="Message box" note="The same box in the side panel and on Ann's page.">
        <Specimen name="Rest" note="Ann waits beside a suggestion" className="w-[560px]"><Input /></Specimen>
        <Specimen name="Focused" className="w-[560px]" open={{ focus: "textarea" }}><Input /></Specimen>
        <Specimen name="Typed" className="w-[560px]" open={{ type: "textarea", value: "Which keywords should I pause?" }}><Input /></Specimen>
        <Specimen name="With files" className="w-[560px]" open={{ attach: 'input[type="file"]', files: [["bid-changes.csv", 18], ["december-plan.pdf", 1240]] }}><Input /></Specimen>
        <Specimen name="Answering" className="w-[560px]"><Input seed={(a) => a.setReplyPhase("working")} /></Specimen>
        <Specimen name="Model menu" surfaceOnly className="w-[300px]" open="text=Gemini 3 Flash"><Input /></Specimen>
      </Group>

      <Group title="While Ann answers">
        <Specimen name="Thinking" className="w-[480px]"><Talk seed={(a) => a.setReplyPhase("thinking")} /></Specimen>
        <Specimen name="Working" className="w-[480px]"><Talk seed={(a) => a.setReplyPhase("working")} /></Specimen>
        <Specimen name="Writing a report" className="w-[480px]"><Talk seed={(a) => a.setGenerationState(true, "report", 40)} /></Specimen>
        <Specimen name="Running an audit" className="w-[480px]"><Talk seed={(a) => a.setGenerationState(true, "audit", 40)} /></Specimen>
      </Group>

      <Group title="Reports, audits and drafts" note="A card under the message. Every kind and every status once; a click opens it beside the conversation.">
        {CARDS.map((c) => <Specimen key={c.id + c.status} name={`${{ bid_change: "Bid change", report: "Report", audit: "Audit", campaign_edit: "Campaign edit", rule: "Automation" }[c.type]} · ${c.status}`} className="w-[360px]"><ArtifactCard artifact={c} onClick={noop} /></Specimen>)}
        <Specimen name="Card under the pointer" className="w-[360px]" open={{ hover: "button" }}><ArtifactCard artifact={BIDS} onClick={noop} /></Specimen>
        <Specimen name="Opened · Report"><div className="flex h-[760px] w-[720px] [&>*]:!w-full"><AanArtifactViewer artifact={REPORT} onClose={noop} /></div></Specimen>
        <Specimen name="Opened · Changes"><div className="flex h-[760px] w-[720px] [&>*]:!w-full"><AanArtifactViewer artifact={BIDS} onClose={noop} /></div></Specimen>
        <Specimen name="Version menu" surfaceOnly open="text=v1"><AanArtifactViewer artifact={BIDS} onClose={noop} /></Specimen>
      </Group>

      <Group title="Ann's page" note="/aan. Expanding the side panel brings its conversation here.">
        <Specimen wide name="New chat"><Page seed={(a) => a.startNewConversation()} /></Specimen>
        <Specimen wide name="Conversation"><Page /></Specimen>
        <Specimen wide name="With a report open"><Page seed={(a) => window.setTimeout(() => a.viewArtifact(REPORT), 0)} /></Specimen>
        <Specimen name="Chats list"><SideList /></Specimen>
        <Specimen name="Chats list · Folded" open='[aria-label="Unpin sidebar"]'><SideList /></Specimen>
        <Specimen name="Chats list · Searching" open='[aria-label="Search history"]'><SideList /></Specimen>
        <Specimen name="Sub-account menu" surfaceOnly open='[aria-label^="Sub-account"]'><SideList /></Specimen>
      </Group>
    </>
  );
}

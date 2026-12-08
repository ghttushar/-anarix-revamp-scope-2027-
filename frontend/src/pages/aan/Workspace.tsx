import { useEffect } from "react";
import { useAan } from "@/components/aan/AanContext";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AanWorkspaceSidebar } from "@/components/aan/AanWorkspaceSidebar";
import { AanConversation } from "@/components/aan/AanConversation";
import { AanInput } from "@/components/aan/AanInput";
import { AanArtifactViewer } from "@/components/aan/AanArtifactViewer";
import { AanPresenceProvider } from "@/components/aan/AanPresenceContext";
import { AanPresencePortal } from "@/components/aan/AanPresencePortal";
import { StateGate } from "@/components/states/StateGate";

export default function AanWorkspacePage() {
  const { viewingArtifact, closeArtifactView, openWorkspace, setMode } = useAan();

  // The full page owns Aan while it is open (it continues the side panel's conversation); leaving hands it back.
  useEffect(() => {
    openWorkspace();
    return () => setMode("closed");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const showArtifactPanel = !!viewingArtifact;
  return (
    <AanPresenceProvider>
      <div className="fixed inset-0 z-[60] flex bg-background">
        {/* the app's own left nav (expand / collapse, marketplace, groups, profile), starting collapsed to give the chat
            room; on this page it sits on the page grey like Aan's rail */}
        <SidebarProvider defaultOpen={false} className="!min-h-0 h-full w-auto shrink-0 [&_[data-sidebar=sidebar]]:!bg-background">
          <AppSidebar />
        </SidebarProvider>
        <div className="relative flex min-w-0 flex-1 flex-col overflow-auto">
        <StateGate fullBleed>
        <div className="flex-1 flex min-w-0 overflow-hidden">
          <AanWorkspaceSidebar />
          {/* full-page Aan swaps the shell colours: the left rails sit on the page grey, the chat on the white */}
          <main className="flex-1 flex flex-col overflow-hidden min-w-0 bg-sidebar">
            <AanConversation />
            <AanInput />
          </main>
          {showArtifactPanel && viewingArtifact && (
            <AanArtifactViewer artifact={viewingArtifact} onClose={closeArtifactView} />
          )}
        </div>
        </StateGate>
        </div>
        <AanPresencePortal />
      </div>
    </AanPresenceProvider>
  );
}

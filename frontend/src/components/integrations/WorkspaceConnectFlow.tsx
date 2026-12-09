import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { HoldButton } from "@/components/motion/HoldButton";
import { useIntegrations } from "@/contexts/IntegrationsContext";
import { toast } from "@/lib/toast";
import { WORKSPACE_APPS, WorkspaceStack, type WorkspaceApp } from "./BrandLogos";

import { AanWord } from "@/components/aan/AanWord";
import { withAanWord } from "@/components/aan/AanWord";
/** Connecting is a mock: it waits a moment and the workspace counts as connected. */
const CONNECT_DELAY_MS = 700;

function WorkspaceRow({ app, connected, onConnect, onDisconnect }: {
  app: WorkspaceApp;
  connected: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const { Logo } = app;
  const connect = () => {
    if (busy) return;
    setBusy(true);
    window.setTimeout(() => {
      setBusy(false);
      onConnect();
    }, CONNECT_DELAY_MS);
  };
  return (
    <li className="rounded-xl border border-border bg-card p-4 flex items-center gap-3">
      <span className="h-10 w-10 rounded-lg bg-muted/70 flex items-center justify-center shrink-0">
        <Logo size={22} />
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground">{app.name}</p>
        {connected ? (
          <p className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-success">
            <span className="h-1.5 w-1.5 rounded-full bg-success" />
            Connected
          </p>
        ) : (
          <p className="mt-0.5 text-xs text-muted-foreground">{withAanWord(app.desc)}</p>
        )}
      </div>
      {connected ? (
        <HoldButton size="sm" onConfirm={onDisconnect} aria-label={`Hold to disconnect ${app.name}`}>
          Disconnect
        </HoldButton>
      ) : (
        <Button variant="outline" size="sm" onClick={connect} disabled={busy} aria-label={`Connect ${app.name}`} className="min-w-[84px]">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Connect"}
        </Button>
      )}
    </li>
  );
}

/** Workspace AI: Aan as a bot in the chat tools a team already uses. Opens as a right side panel. */
export function WorkspaceConnectFlow({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { workspaces, setWorkspaceConnected } = useIntegrations();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[88vh] w-[600px] max-w-[calc(100vw-2rem)] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="p-5 border-b border-border space-y-3">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center">
              <WorkspaceStack size={10} />
            </div>
            <div>
              <DialogTitle className="text-base">Connect a workspace</DialogTitle>
              <DialogDescription className="text-xs">
                Bring <AanWord /> into the tools your team already chats in. You can connect more than one.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <ScrollArea className="flex-1 min-h-0">
          <ul className="p-5 space-y-2">
            {WORKSPACE_APPS.map((app) => (
              <WorkspaceRow
                key={app.id}
                app={app}
                connected={workspaces.includes(app.id)}
                onConnect={() => {
                  setWorkspaceConnected(app.id, true);
                  toast.success(`${app.name} connected`, { description: "Aan can now post alerts and answer questions there." });
                }}
                onDisconnect={() => {
                  setWorkspaceConnected(app.id, false);
                  toast.success(`${app.name} disconnected`);
                }}
              />
            ))}
          </ul>
        </ScrollArea>

        <div className="border-t border-border p-4 flex items-center justify-end">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

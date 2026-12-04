import { X, Calendar, Maximize2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useAan } from "./AanContext";
import { AanConversation } from "./AanConversation";

import { AanInput } from "./AanInput";
import { AanLogo } from "./AanLogo";
import { ScrollArea } from "@/components/ui/scroll-area";
import { AanPresenceProvider } from "./AanPresenceContext";
import { AanPresencePortal } from "./AanPresencePortal";

export function AanCopilotPanel() {
  const { mode, closeAan, openWorkspace, context } = useAan();

  const navigate = useNavigate();
  const isOpen = mode === "copilot";

  // Expand: the full /aan page takes over the same conversation; the side panel steps aside.
  const expand = () => {
    openWorkspace();
    navigate("/aan");
  };

  return (
    <AanPresenceProvider>
      <div
        data-app-panel="copilot"
        className={cn(
          "h-full shrink-0 flex flex-col border-l border-border bg-surface transition-all duration-200 ease-out overflow-hidden relative",
          isOpen ? "w-[28rem] opacity-100" : "w-0 opacity-0 border-l-0"
        )}
      >
        {isOpen && (
          <>
          {/* Header with Aan gradient */}
          <div className="border-b border-border shrink-0">
            <div className="flex items-center justify-between gap-2 px-3 py-3">
              <AanLogo />
              <div className="flex shrink-0 items-center">
                <Button variant="ghost" size="icon" onClick={expand} className="h-8 w-8" title="Open full Aan page" aria-label="Open full Aan page">
                  <Maximize2 className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" onClick={closeAan} className="h-8 w-8" aria-label="Close Aan">
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Context Bar */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border/50 bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
              <div className="flex min-w-0 max-w-full items-center gap-1.5" title={context.detail ? `${context.page} · ${context.detail}` : context.page}>
                <span className="shrink-0 font-medium">Context:</span>
                <span className="shrink-0">{context.page}</span>
                {context.detail && (
                  <>
                    <span className="shrink-0 text-muted-foreground/60">·</span>
                    <span className="min-w-0 truncate text-foreground/80">{context.detail}</span>
                  </>
                )}
              </div>
              {context.dateRange && (
                <div className="flex items-center gap-1.5">
                  <Calendar className="h-3 w-3" />
                  <span>{context.dateRange}</span>
                </div>
              )}
            </div>
          </div>

          {/* Conversation Area - independent scroll. Radix wraps the content in a display:table div that grows to the
              content's width; making it a block keeps messages inside the panel so they wrap. */}
          <ScrollArea className="flex-1 min-h-0 [&_[data-radix-scroll-area-viewport]>div]:!block">
            <AanConversation />
          </ScrollArea>

          {/* Draft preview removed - drafts are now shown inline in the conversation */}

          {/* Input Area */}
          <div className="shrink-0">
            <AanInput />
          </div>
          </>
        )}
        <AanPresencePortal />
      </div>
    </AanPresenceProvider>
  );
}

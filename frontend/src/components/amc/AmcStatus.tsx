import { StatusDot } from "@/components/kit/StatusDot";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { AnxInfo } from "@/components/icons";
import { amcStatusLabel, amcStatusTone } from "@/lib/amc/format";

/** An AMC run / audience / request status: the kit's status mark, with the reason (why it failed) on an info icon. */
export function AmcStatus({ status, reason }: { status: string; reason?: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <StatusDot tone={amcStatusTone(status)} label={amcStatusLabel(status)} />
      {reason && (
        <Tooltip>
          <TooltipTrigger asChild>
            <button type="button" className="text-muted-foreground hover:text-foreground" aria-label={`Why: ${reason}`}>
              <AnxInfo className="h-3.5 w-3.5" />
            </button>
          </TooltipTrigger>
          <TooltipContent className="max-w-xs">{reason}</TooltipContent>
        </Tooltip>
      )}
    </span>
  );
}

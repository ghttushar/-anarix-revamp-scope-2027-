import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { AmcTag } from "@/data/mockAMC";
import { AMC_TAG_LABEL } from "@/data/mockAMC";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/**
 * One AMC query (or audience query) in the library: its ad-type tags, title and description, and one action — Run for
 * a query, Create for an audience. A custom request has no action yet, only where it stands (`status`).
 */
export function QueryCard({ title, description, tags, actionLabel, onAction, status }: {
  title: string;
  description: string;
  tags?: AmcTag[];
  actionLabel?: string;
  onAction?: () => void;
  status?: ReactNode;
}) {
  return (
    <article className="flex min-h-[176px] flex-col rounded-lg border border-border bg-card p-4 transition-colors hover:border-primary/30">
      {tags && tags.length > 0 ? (
        <div className="mb-2 flex flex-wrap gap-1">
          {tags.map((t) => (
            <Tooltip key={t}>
              <TooltipTrigger asChild>
                <span className="rounded bg-muted px-1.5 py-0.5 text-2xs font-medium tracking-wide text-muted-foreground">{t}</span>
              </TooltipTrigger>
              <TooltipContent>{AMC_TAG_LABEL[t]}</TooltipContent>
            </Tooltip>
          ))}
        </div>
      ) : (
        <div className="mb-2">
          <span className="rounded bg-muted px-1.5 py-0.5 text-2xs font-medium tracking-wide text-muted-foreground">REQUEST</span>
        </div>
      )}
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-muted-foreground">{description}</p>
      <div className="mt-auto flex items-center justify-between pt-4">
        {status ?? <span />}
        {actionLabel && onAction && (
          <Button size="xs" variant="outline" onClick={onAction}>
            {actionLabel}
          </Button>
        )}
      </div>
    </article>
  );
}

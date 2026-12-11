import type { ReactNode } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/**
 * The technical part of a connection (API keys, a supplier ID, the partner steps) lives in here, opened only when
 * someone chooses to set that piece up, so the step itself stays a short, calm list.
 */
export function SetupDialog({
  open,
  onOpenChange,
  icon,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-w-[460px] flex-col gap-0 p-0">
        <DialogHeader className="space-y-1.5 border-b border-border px-5 pb-4 pt-5 text-left">
          {icon && <span className="mb-2 flex h-9 w-9 items-center justify-center rounded-full border border-border bg-background">{icon}</span>}
          <DialogTitle className="text-base">{title}</DialogTitle>
          {description && <DialogDescription className="text-xs">{description}</DialogDescription>}
        </DialogHeader>
        <div className="px-5 py-4">{children}</div>
      </DialogContent>
    </Dialog>
  );
}

/** Numbered "do this, then this" steps inside a setup dialog. */
export function HowSteps({ steps }: { steps: ReactNode[] }) {
  return (
    <ol className="space-y-2.5">
      {steps.map((s, i) => (
        <li key={i} className="flex items-start gap-2.5 text-xs text-muted-foreground">
          <span className="mt-px flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-medium text-primary-text">{i + 1}</span>
          <span>{s}</span>
        </li>
      ))}
    </ol>
  );
}

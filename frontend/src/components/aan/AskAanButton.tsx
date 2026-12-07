import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { AanMascot } from "./AanMascot";

import { AanWord } from "./AanWord";
interface AskAanButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  /** Defaults to "Ask Aan". */
  children?: ReactNode;
}

/**
 * The one in-page "Ask Aan" button: a mini version of the action island's pill. Every in-page Ask Aan uses it, and it
 * always opens the minimized Aan side panel (pass `onClick={() => openAan({ context, prompt })}`).
 */
export const AskAanButton = forwardRef<HTMLButtonElement, AskAanButtonProps>(function AskAanButton({ children = <>Ask <AanWord /></>, className, ...props }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      className={cn(
        "k-inset inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-border bg-card pl-0.5 pr-3 shadow-sm transition-all hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <AanMascot size={26} state="idle" interactive={false} />
      <span className="whitespace-nowrap text-xs font-medium text-foreground">{children}</span>
    </button>
  );
});

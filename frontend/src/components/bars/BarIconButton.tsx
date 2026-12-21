import { createContext, forwardRef, useContext, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import type { AnxIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useBarDensity } from "./density";
import { useInGlideGroup } from "@/components/motion/GlideTooltip";

interface Props extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  icon: LucideIcon | AnxIcon;
  /** The action's name: the tooltip and the accessible label. */
  label: string;
  /** Extra tooltip line, e.g. a shortcut or "3 filters applied". */
  hint?: ReactNode;
  /** On (a toggle like Delta) or open: tinted. */
  active?: boolean;
  /** A count (filters applied) or a dot (true) in the corner. */
  badge?: number | boolean;
  tone?: "default" | "danger" | "success";
  tooltipSide?: "top" | "bottom" | "left" | "right";
  /** A short visible name next to the icon (the table toolbar names its actions); the tooltip keeps label + hint. */
  name?: string;
  /** What's chosen, shown after the name while active ("Group by · Units"). */
  value?: string;
}

/** Inside this, every BarIconButton spells out its name (the label, unless it has a shorter `name`): the table
 *  toolbar's tool dock. */
export const BarNamesContext = createContext(false);

/**
 * An icon-only bar action (h-8 square) with its name in a tooltip. Bars never spell actions out in text; the only labelled
 * button in a bar is its primary action (Run, Create…).
 */
export const BarIconButton = forwardRef<HTMLButtonElement, Props>(function BarIconButton(
  { icon: Icon, label, hint, active, badge, tone = "default", tooltipSide = "bottom", name: nameProp, value, className, ...props },
  ref,
) {
  const compact = useBarDensity() === "compact";
  const named = useContext(BarNamesContext);
  const name = nameProp ?? (named ? label : undefined);
  const glide = useInGlideGroup();
  const button = (
        <Button
          ref={ref}
          type="button"
          variant="ghost"
          size={name ? "xs" : "icon-sm"}
          aria-label={label}
          aria-pressed={active}
          data-glide-tip={label}
          data-glide-hint={typeof hint === "string" ? hint : undefined}
          className={cn(
            compact && (name ? "h-7 [&_svg]:size-3.5" : "h-7 w-7 [&_svg]:size-3.5"),
            name && "gap-1.5 px-2 text-xs font-medium",
            "relative text-muted-foreground hover:bg-hover hover:text-foreground data-[state=open]:bg-selected data-[state=open]:text-foreground",
            active && "bg-primary/10 text-primary-text hover:bg-primary/15 hover:text-primary-text",
            tone === "danger" && active && "bg-destructive/10 text-destructive hover:bg-destructive/15 hover:text-destructive",
            tone === "success" && active && "bg-success/10 text-success hover:bg-success/15 hover:text-success",
            className,
          )}
          {...props}
        >
          <Icon />
          {name && (
            <span className="whitespace-nowrap">
              {/* like the page bar's chips: the tool's name in grey, what's chosen in primary */}
              <span className={cn(active && value && "text-muted-foreground")}>{name}</span>
              {active && value && <span className="font-semibold text-primary-text"> {value}</span>}
            </span>
          )}
          {!(name && value) && badge !== undefined && badge !== false && badge !== 0 && (
            <span
              className={cn(
                "absolute -right-0.5 -top-0.5 flex items-center justify-center rounded-full bg-primary text-2xs font-bold leading-none text-primary-foreground ring-2 ring-card",
                typeof badge === "number" ? "h-3.5 min-w-[14px] px-1" : "h-2 w-2",
              )}
            >
              {typeof badge === "number" ? badge : null}
            </span>
          )}
        </Button>
  );
  // In a GlideTooltipGroup one shared tooltip glides from button to button instead of each having its own.
  if (glide) return button;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent side={tooltipSide} className="text-xs">
        <p className="font-medium">{label}</p>
        {hint && <p className="text-muted-foreground">{hint}</p>}
      </TooltipContent>
    </Tooltip>
  );
});

/** A thin divider between groups of bar controls. */
export function BarDivider({ className }: { className?: string }) {
  return <div aria-hidden className={cn("mx-1 h-5 w-px shrink-0 bg-border", className)} />;
}

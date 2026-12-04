import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-[color,background-color,border-color,box-shadow,transform,filter] duration-press ease-ui active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "k-primary bg-primary text-primary-foreground hover:brightness-95",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline: "border border-input bg-field hover:bg-hover hover:text-foreground",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost: "hover:bg-hover hover:text-foreground",
        link: "text-primary underline-offset-4 hover:underline",
        /** Text button: Cancel / Back everywhere. No fill, no edge; quiet ink that darkens on hover. */
        text: "bg-transparent text-muted-foreground hover:text-foreground active:scale-100",
        /** Primary-outline ghost: a transparent button with a primary edge and text (the page bar's store switcher). */
        "primary-ghost": "border border-primary/55 bg-transparent text-primary hover:bg-primary/[0.07] hover:border-primary data-[state=open]:bg-primary/10 data-[state=open]:border-primary",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 rounded-md px-3",
        /** The bars (page bar, table toolbar, chart bar): every control there is h-8. */
        xs: "h-[var(--k-control-h)] rounded-md px-3 text-xs [&_svg]:size-3.5",
        lg: "h-11 rounded-md px-8",
        icon: "h-10 w-10",
        "icon-sm": "h-[var(--k-control-h)] w-[var(--k-control-h)] [&_svg]:size-4",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  /** Async work in flight: a spinner replaces the label (the width stays), clicks are blocked, aria-busy is set. */
  loading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading = false, children, disabled, onClick, ...props }, ref) => {
    if (asChild) return <Slot className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props}>{children}</Slot>;
    return (
      <button
        className={cn(buttonVariants({ variant, size, className }), loading && "relative")}
        ref={ref}
        disabled={disabled}
        aria-busy={loading || undefined}
        onClick={loading ? (e) => e.preventDefault() : onClick}
        {...props}
      >
        {loading ? (
          <>
            {/* keep the label's width so the button never jumps */}
            <span className="invisible inline-flex items-center gap-[inherit]">{children}</span>
            <span className="absolute inset-0 flex items-center justify-center">
              <Loader2 className="animate-spin" aria-hidden />
            </span>
          </>
        ) : (
          children
        )}
      </button>
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };

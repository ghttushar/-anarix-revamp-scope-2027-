import { forwardRef } from "react";
import { ArrowLeft } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * The one Back control: primary-coloured text with a ← arrow, no border, in footers too. ("Cancel" is a plain `<Button variant="text">`.)
 * Children default to "Back"; pass e.g. "Back to alerts".
 */
export const BackButton = forwardRef<HTMLButtonElement, ButtonProps>(function BackButton({ children = "Back", className, size = "sm", ...props }, ref) {
  return (
    <Button ref={ref} variant="text" size={size} className={cn("gap-1.5 px-2", "text-primary-text hover:text-primary-text hover:underline", className)} {...props}>
      <ArrowLeft className="h-3.5 w-3.5" />
      {children}
    </Button>
  );
});

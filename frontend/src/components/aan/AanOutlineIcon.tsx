import { cn } from "@/lib/utils";

/**
 * AanOutlineIcon - Aan's small mark: the coral square the Aan chat shows at small sizes (AanMascot's micro tier), so
 * every inline Aan mark matches the chat. Size it with h-/w- classes; it ignores text colour (Aan is always coral).
 * (It used to be a line drawing of the diamond; the name stays so existing call sites keep working.)
 */
export function AanOutlineIcon({ className }: { className?: string; strokeWidth?: number }) {
  return (
    <span
      aria-hidden
      data-aan-mascot
      className={cn("inline-block h-4 w-4 shrink-0", className)}
      style={{
        borderRadius: "30%",
        background: "linear-gradient(140deg, #f88a93 0%, #f46d76 60%, #f05e6a 100%)",
        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.25)",
      }}
    />
  );
}

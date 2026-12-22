import { cn } from "@/lib/utils";

/**
 * AanOutlineIcon - Ann's small mark: a coral diamond (a rounded square turned 45°), the same body as Ann's mascot
 * without the eyes. Size it with h-/w- classes; the diamond fits inside that box. It ignores text colour: Ann is
 * coral, or the colour mode's own accent (--ann in styles/colour-modes.css). (It used to be a line drawing; the name stays so existing call sites keep working.)
 */
export function AanOutlineIcon({ className }: { className?: string; strokeWidth?: number }) {
  return (
    <span aria-hidden data-aan-mark className={cn("relative inline-flex h-4 w-4 shrink-0 items-center justify-center", className)}>
      <span
        className="block h-[76%] w-[76%] rotate-45"
        style={{
          borderRadius: "34%",
          background: "linear-gradient(95deg, var(--ann-light, #f88a93) 0%, var(--ann, #f46d76) 60%, var(--ann-deep, #f05e6a) 100%)",
          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.25)",
        }}
      />
    </span>
  );
}

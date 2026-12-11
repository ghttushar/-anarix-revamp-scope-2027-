import { useRef, useState } from "react";
import { MoveHorizontal } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface Props {
  value: number | undefined;
  onChange: (v: number | undefined) => void;
  step?: number;
  min?: number;
  max?: number;
  /** Pixels of drag per step. */
  pxPerStep?: number;
  placeholder?: string;
  className?: string;
  "aria-label"?: string;
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
}

/**
 * A number field you can scrub (like the "Gap / Opacity" inspector): drag the handle left or right to change the value
 * step by step (Shift for 10× steps), or type into it as usual. Arrow keys on the handle nudge it.
 */
export function ScrubInput({ value, onChange, step = 1, min, max, pxPerStep = 6, placeholder, className, ...rest }: Props) {
  const [dragging, setDragging] = useState(false);
  const from = useRef({ x: 0, v: 0 });
  const decimals = (String(step).split(".")[1] ?? "").length;
  const clamp = (v: number) => {
    let n = Math.round(v / step) * step;
    if (min !== undefined) n = Math.max(min, n);
    if (max !== undefined) n = Math.min(max, n);
    return parseFloat(n.toFixed(decimals));
  };

  return (
    <div className={cn("relative flex items-center", className)}>
      <button
        type="button"
        tabIndex={0}
        aria-label={`Scrub ${rest["aria-label"] ?? "value"}`}
        title="Drag to change · Shift for bigger steps"
        className={cn(
          "absolute left-1 z-[1] flex h-5 w-4 cursor-ew-resize items-center justify-center rounded text-faint transition-colors hover:bg-hover hover:text-primary-text",
          dragging && "bg-primary/10 text-primary-text"
        )}
        onPointerDown={(e) => {
          e.preventDefault();
          (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
          from.current = { x: e.clientX, v: value ?? 0 };
          setDragging(true);
          document.body.style.cursor = "ew-resize";
        }}
        onPointerMove={(e) => {
          if (!dragging) return;
          const steps = Math.round((e.clientX - from.current.x) / pxPerStep) * (e.shiftKey ? 10 : 1);
          const next = clamp(from.current.v + steps * step);
          if (next !== value) onChange(next);
        }}
        onPointerUp={() => {
          setDragging(false);
          document.body.style.cursor = "";
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowUp") { e.preventDefault(); onChange(clamp((value ?? 0) + step * (e.shiftKey ? 10 : 1))); }
          if (e.key === "ArrowLeft" || e.key === "ArrowDown") { e.preventDefault(); onChange(clamp((value ?? 0) - step * (e.shiftKey ? 10 : 1))); }
        }}
      >
        <MoveHorizontal className="h-3 w-3" />
      </button>
      <Input
        type="number"
        value={value ?? ""}
        placeholder={placeholder}
        step={step}
        aria-label={rest["aria-label"]}
        id={rest.id}
        aria-describedby={rest["aria-describedby"]}
        aria-invalid={rest["aria-invalid"]}
        onChange={(e) => onChange(e.target.value === "" ? undefined : parseFloat(e.target.value))}
        className={cn("h-8 pl-6 text-xs tabular-nums transition-colors", dragging && "border-primary/50 ring-2 ring-primary/15")}
      />
    </div>
  );
}

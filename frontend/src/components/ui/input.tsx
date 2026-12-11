import * as React from "react";

import { cn } from "@/lib/utils";

const BASE =
  "flex h-10 w-full rounded-md border border-input bg-field px-3 py-2 text-base ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:border-primary/60 focus-visible:ring-1 focus-visible:ring-primary/25 focus-visible:ring-offset-0 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm aria-[invalid=true]:border-destructive aria-[invalid=true]:bg-destructive/[0.04] aria-[invalid=true]:focus-visible:ring-destructive/60";

/** Width / layout classes belong on the stepper's wrapper (so it sizes like the input would have); the rest stay on the input. */
const WRAPPER_CLASS = /^(?:[a-z]+:)*(?:w-|min-w-|max-w-|flex-|basis-|shrink|grow|self-|justify-self-|col-|row-|m[trblxy]?-|-m[trblxy]?-|ml-auto|mr-auto|mx-auto)/;

/**
 * A number field with the app's own stepper (the browser's spinner is hidden everywhere, see index.css): two slim
 * triangles at the right edge, quiet until hover or focus. They step like the arrow keys and fire the input's
 * onChange / onInput as if typed, so controlled and uncontrolled callers both just work.
 */
const NumberField = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(({ className, ...props }, ref) => {
  const inner = React.useRef<HTMLInputElement | null>(null);
  const setRef = (node: HTMLInputElement | null) => {
    inner.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) ref.current = node;
  };
  const parts = (className ?? "").split(/\s+/).filter(Boolean);
  const wrap = parts.filter((c) => WRAPPER_CLASS.test(c)).join(" ");
  const own = parts.filter((c) => !WRAPPER_CLASS.test(c)).join(" ");
  const step = (dir: 1 | -1) => {
    const el = inner.current;
    if (!el || el.disabled || el.readOnly) return;
    if (el.value === "") el.value = "0";
    if (dir === 1) el.stepUp();
    else el.stepDown();
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.focus();
  };
  const btn =
    "flex h-1/2 w-4 items-center justify-center text-muted-foreground transition-colors duration-press hover:bg-hover hover:text-foreground active:text-primary-text";
  return (
    <span className={cn("group/num relative flex w-full", wrap)} data-number-field>
      <input type="number" ref={setRef} className={cn(BASE, "pr-6", own)} {...props} />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-[3px] right-[3px] flex flex-col overflow-hidden rounded-[calc(var(--radius)-4px)] opacity-0 transition-opacity duration-press group-hover/num:pointer-events-auto group-hover/num:opacity-100 group-focus-within/num:pointer-events-auto group-focus-within/num:opacity-100"
      >
        <button type="button" tabIndex={-1} className={btn} onMouseDown={(e) => e.preventDefault()} onClick={(e) => { e.stopPropagation(); step(1); }}>
          <svg viewBox="0 0 8 5" className="h-1.5 w-2" fill="currentColor"><path d="M4 .5 7.5 4.5H.5z" /></svg>
        </button>
        <button type="button" tabIndex={-1} className={btn} onMouseDown={(e) => e.preventDefault()} onClick={(e) => { e.stopPropagation(); step(-1); }}>
          <svg viewBox="0 0 8 5" className="h-1.5 w-2" fill="currentColor"><path d="M4 4.5 .5.5h7z" /></svg>
        </button>
      </span>
    </span>
  );
});
NumberField.displayName = "NumberField";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    if (type === "number") return <NumberField ref={ref} className={className} {...props} />;
    return <input type={type} className={cn(BASE, className)} ref={ref} {...props} />;
  },
);
Input.displayName = "Input";

export { Input };

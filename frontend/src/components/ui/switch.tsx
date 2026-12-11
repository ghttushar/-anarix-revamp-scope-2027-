import * as React from "react";
import * as SwitchPrimitives from "@radix-ui/react-switch";
import { useAnimate, useReducedMotion } from "framer-motion";

import { cn } from "@/lib/utils";

/*
  The elastic switch (from the reference "elastic toggles").
  One animation per toggle, run imperatively so nothing competes (no re-render driven keyframes):
  - the knob slides on a soft spring (a little overshoot, no wobble);
  - at the same time its width swells and settles, so it stretches while it travels and keeps round ends;
  - pressing only squishes it slightly (scale), never moves it, so a click never jumps.
  Sizes are in rem: a 1.375rem × 0.75rem track and a 0.625rem knob that travels 0.625rem (half the old switch, app-wide).
*/
const KNOB = 0.625; // rem
const TRAVEL = 0.625; // rem
const STRETCH = 0.85; // rem, the widest the knob gets mid-travel

const Switch = React.forwardRef<
  React.ElementRef<typeof SwitchPrimitives.Root>,
  React.ComponentPropsWithoutRef<typeof SwitchPrimitives.Root>
>(({ className, checked, defaultChecked, onCheckedChange, onPointerDown, onPointerUp, onPointerLeave, ...props }, ref) => {
  const reduce = useReducedMotion();
  const [scope, animate] = useAnimate<HTMLSpanElement>();
  const [inner, setInner] = React.useState(!!defaultChecked);
  const isOn = checked ?? inner;
  const first = React.useRef(true);

  React.useLayoutEffect(() => {
    const el = scope.current;
    if (!el) return;
    const toX = `${isOn ? TRAVEL : 0}rem`;
    if (first.current || reduce) {
      first.current = false;
      // place it instantly, through framer-motion so the next slide starts from the real spot
      animate(el, { x: toX, width: `${KNOB}rem` }, { duration: 0 });
      return;
    }
    // slide on a spring, and stretch + settle over the same moment
    animate(el, { x: toX }, { type: "spring", stiffness: 380, damping: 28, mass: 0.9 });
    animate(el, { width: [`${KNOB}rem`, `${STRETCH}rem`, `${KNOB}rem`] }, { duration: 0.34, times: [0, 0.45, 1], ease: ["easeOut", [0.34, 1.3, 0.64, 1]] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOn]);

  const press = (down: boolean) => {
    if (reduce || !scope.current || props.disabled) return;
    animate(scope.current, { scaleX: down ? 1.12 : 1, scaleY: down ? 0.9 : 1 }, { type: "spring", stiffness: 600, damping: 30 });
  };

  return (
    <SwitchPrimitives.Root
      className={cn(
        "peer inline-flex h-3 w-[1.375rem] shrink-0 cursor-pointer items-center rounded-full border border-transparent transition-colors duration-200 data-[state=checked]:bg-primary data-[state=unchecked]:bg-input focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      checked={checked}
      defaultChecked={defaultChecked}
      onCheckedChange={(v) => {
        if (checked === undefined) setInner(v);
        onCheckedChange?.(v);
      }}
      onPointerDown={(e) => {
        press(true);
        onPointerDown?.(e);
      }}
      onPointerUp={(e) => {
        press(false);
        onPointerUp?.(e);
      }}
      onPointerLeave={(e) => {
        press(false);
        onPointerLeave?.(e);
      }}
      {...props}
      ref={ref}
    >
      <SwitchPrimitives.Thumb asChild>
        <span
          ref={scope}
          className="pointer-events-none block h-[0.625rem] rounded-full bg-surface shadow-[0_1px_2px_rgb(16_20_40/0.25)] ring-0 will-change-transform"
          style={{ width: `${KNOB}rem` }}
        />
      </SwitchPrimitives.Thumb>
    </SwitchPrimitives.Root>
  );
});
Switch.displayName = SwitchPrimitives.Root.displayName;

export { Switch };

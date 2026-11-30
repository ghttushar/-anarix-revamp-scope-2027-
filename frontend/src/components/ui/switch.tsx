import * as React from "react";
import * as SwitchPrimitives from "@radix-ui/react-switch";
import { motion, useReducedMotion } from "framer-motion";

import { cn } from "@/lib/utils";

/*
  The elastic switch (from the reference "elastic toggles"):
  1. the knob slides instead of jumping;
  2. while it travels it stretches both ways — the leading edge runs ahead, the trailing edge catches up — and it keeps
     its round ends (its width changes, it is never scaled);
  3. it lands with a little spring;
  4. pressing squishes it a touch toward where it's going, before it lets go.
  Sizes are in rem so the knob fits the 2.75rem × 1.5rem track exactly.
*/
const KNOB = 1.25; // rem
const TRAVEL = 1.25; // rem
const STRETCH = 1.8; // rem, the widest the knob gets mid-travel
const PRESS = 1.5; // rem, the knob while pressed

const Switch = React.forwardRef<
  React.ElementRef<typeof SwitchPrimitives.Root>,
  React.ComponentPropsWithoutRef<typeof SwitchPrimitives.Root>
>(({ className, checked, defaultChecked, onCheckedChange, onPointerDown, onPointerUp, onPointerLeave, ...props }, ref) => {
  const reduce = useReducedMotion();
  const [inner, setInner] = React.useState(!!defaultChecked);
  const isOn = checked ?? inner;
  const [pressed, setPressed] = React.useState(false);
  const first = React.useRef(true);
  const [moving, setMoving] = React.useState(false);

  React.useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setMoving(true);
  }, [isOn]);

  const rem = (n: number) => `${n}rem`;
  // at rest / pressed: where the knob sits and how wide it is
  const rest =
    pressed && !props.disabled
      ? { x: rem(isOn ? TRAVEL - (PRESS - KNOB) : 0), width: rem(PRESS) }
      : { x: rem(isOn ? TRAVEL : 0), width: rem(KNOB) };

  // the travel: stretch toward the new side, then the trailing edge catches up (landing with a hair of overshoot)
  const travel = isOn
    ? { x: [rem(0), rem(0), rem(TRAVEL)], width: [rem(KNOB), rem(STRETCH), rem(KNOB)] }
    : { x: [rem(TRAVEL), rem(TRAVEL + KNOB - STRETCH), rem(0)], width: [rem(KNOB), rem(STRETCH), rem(KNOB)] };

  return (
    <SwitchPrimitives.Root
      className={cn(
        "peer inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-300 data-[state=checked]:bg-primary data-[state=unchecked]:bg-input focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      checked={checked}
      defaultChecked={defaultChecked}
      onCheckedChange={(v) => {
        if (checked === undefined) setInner(v);
        onCheckedChange?.(v);
      }}
      onPointerDown={(e) => {
        setPressed(true);
        onPointerDown?.(e);
      }}
      onPointerUp={(e) => {
        setPressed(false);
        onPointerUp?.(e);
      }}
      onPointerLeave={(e) => {
        setPressed(false);
        onPointerLeave?.(e);
      }}
      {...props}
      ref={ref}
    >
      <SwitchPrimitives.Thumb asChild>
        <motion.span
          className="pointer-events-none block h-5 rounded-full bg-surface shadow-[0_1px_3px_rgb(16_20_40/0.25)] ring-0"
          initial={false}
          animate={reduce ? { x: rem(isOn ? TRAVEL : 0), width: rem(KNOB) } : moving ? travel : rest}
          transition={
            moving && !reduce
              ? { duration: 0.36, times: [0, 0.42, 1], ease: [0.34, 1.4, 0.64, 1] }
              : { type: "spring", stiffness: 520, damping: 30 }
          }
          onAnimationComplete={() => setMoving(false)}
        />
      </SwitchPrimitives.Thumb>
    </SwitchPrimitives.Root>
  );
});
Switch.displayName = SwitchPrimitives.Root.displayName;

export { Switch };

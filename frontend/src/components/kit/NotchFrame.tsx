import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { cn } from "@/lib/utils";

/**
 * The notched corner: a card whose top-right corner is scooped out around its close button, with soft fillets where
 * the scoop meets the edges (the close button sits in the scoop as a small disc). Used app-wide by popups (Dialog),
 * toasts and floating panels, so every close button looks the same.
 *
 * The shape is drawn as an SVG behind the card's content (fill + 1px border), sized to the card with a ResizeObserver,
 * so the border follows the curve. The card itself goes transparent and borderless.
 */

export interface NotchGeometry {
  /** Corner radius of the other three corners. */
  radius: number;
  /** Radius of the close-button disc. */
  disc: number;
  /** Gap between the disc and the scoop. */
  gap: number;
  /** Disc centre's distance from the top and right edges. */
  offset: number;
  /** Fillet radius where the scoop meets the top / right edges. */
  fillet: number;
}

/** Popups: a 28px disc. */
export const NOTCH_POPUP: NotchGeometry = { radius: 10, disc: 14, gap: 4, offset: 14, fillet: 7 };
/** Toasts: a 22px disc. */
export const NOTCH_TOAST: NotchGeometry = { radius: 14, disc: 11, gap: 3.5, offset: 11, fillet: 5 };

const f2 = (n: number) => Math.round(n * 100) / 100;

/** The card outline with the scooped top-right corner, inset by half the stroke so the border isn't clipped. */
export function notchPath(W: number, H: number, g: NotchGeometry, inset = 0.5): string {
  const R = g.radius;
  const r = g.disc + g.gap;
  const f = g.fillet;
  const cx = W - g.offset;
  const cy = g.offset;
  const L = inset;
  const T = inset;
  const Rt = W - inset;
  const B = H - inset;
  // Top fillet: tangent to the top edge, touching the scoop from outside.
  const dyTop = cy - (T + f);
  const x1 = cx - Math.sqrt(Math.max(0, (r + f) ** 2 - dyTop ** 2));
  const F1 = { x: x1, y: T + f };
  const P1 = { x: cx + ((F1.x - cx) * r) / (r + f), y: cy + ((F1.y - cy) * r) / (r + f) };
  // Right fillet: tangent to the right edge.
  const dxRight = Rt - f - cx;
  const y2 = cy + Math.sqrt(Math.max(0, (r + f) ** 2 - dxRight ** 2));
  const F2 = { x: Rt - f, y: y2 };
  const P2 = { x: cx + ((F2.x - cx) * r) / (r + f), y: cy + ((F2.y - cy) * r) / (r + f) };
  // The scoop runs from P1 round the far side of the disc to P2 (counter-clockwise on screen).
  const a1 = Math.atan2(P1.y - cy, P1.x - cx);
  const a2 = Math.atan2(P2.y - cy, P2.x - cx);
  const span = (((a1 - a2) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const large = span > Math.PI ? 1 : 0;
  return [
    `M ${f2(L + R)} ${f2(T)}`,
    `H ${f2(x1)}`,
    `A ${f} ${f} 0 0 1 ${f2(P1.x)} ${f2(P1.y)}`,
    `A ${f2(r)} ${f2(r)} 0 ${large} 0 ${f2(P2.x)} ${f2(P2.y)}`,
    `A ${f} ${f} 0 0 1 ${f2(Rt)} ${f2(y2)}`,
    `V ${f2(B - R)}`,
    `A ${R} ${R} 0 0 1 ${f2(Rt - R)} ${f2(B)}`,
    `H ${f2(L + R)}`,
    `A ${R} ${R} 0 0 1 ${f2(L)} ${f2(B - R)}`,
    `V ${f2(T + R)}`,
    `A ${R} ${R} 0 0 1 ${f2(L + R)} ${f2(T)}`,
    "Z",
  ].join(" ");
}

/**
 * The notched card shape, drawn behind its parent's content. The parent needs `relative isolate` (any positioned
 * element works) and no background / border of its own. `tintClassName` adds a tint clipped to the same shape.
 */
export function NotchFrame({
  geometry = NOTCH_POPUP,
  fill = "hsl(var(--surface))",
  stroke = "hsl(var(--border))",
  tintClassName,
  className,
}: {
  geometry?: NotchGeometry;
  fill?: string;
  stroke?: string;
  tintClassName?: string;
  className?: string;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const host = ref.current?.parentElement;
    if (!host) return;
    const measure = () => setSize((s) => (s.w === host.offsetWidth && s.h === host.offsetHeight ? s : { w: host.offsetWidth, h: host.offsetHeight }));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(host);
    return () => ro.disconnect();
  }, []);
  const d = size.w > 0 ? notchPath(size.w, size.h, geometry) : "";
  return (
    <>
      <svg ref={ref} aria-hidden data-notch-frame className={cn("pointer-events-none absolute inset-0 -z-10 h-full w-full", className)} width={size.w} height={size.h}>
        {d && <path d={d} fill={fill} stroke={stroke} strokeWidth={1} />}
      </svg>
      {tintClassName && d && <span aria-hidden className={cn("pointer-events-none absolute inset-0 -z-10", tintClassName)} style={{ clipPath: `path('${d}')` } as CSSProperties} />}
    </>
  );
}

/** Where the close disc sits (top / right of its box) and its size, for a geometry. */
export const notchDisc = (g: NotchGeometry): CSSProperties => ({ top: g.offset - g.disc, right: g.offset - g.disc, width: g.disc * 2, height: g.disc * 2 });

/** The close disc's look: a small round button in the scoop. */
export const NOTCH_DISC_CLASS =
  "absolute z-10 flex items-center justify-center rounded-full border border-border bg-surface text-muted-foreground shadow-sm transition-colors duration-press hover:bg-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none";

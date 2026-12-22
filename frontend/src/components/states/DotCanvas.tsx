import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

/**
 * The family's signature texture: one canvas of dots that reacts to the cursor (dots near it brighten and lean away)
 * and moves in a pattern per state:
 *  - wave:   a diagonal pulse (loading, generic)
 *  - flow:   rings pulsing inward to the centre (data syncing: everything flows to Ann)
 *  - stars:  a dim night sky with random twinkles (plan expired: Ann is asleep)
 *  - hazard: diagonal bands sliding past, like caution tape (maintenance)
 *  - drift:  a sparse, slow breathing field (empty)
 * DPR-aware; draws one still frame under reduced motion; rAF stops on its own in hidden tabs.
 */
export type FieldMode = "wave" | "flow" | "stars" | "hazard" | "drift";
export type FieldTone = "primary" | "coral" | "muted";

const TONE_VAR: Record<FieldTone, string> = { primary: "--primary", coral: "--highlight", muted: "--muted-foreground" };

function readColors(tone: FieldTone) {
  const s = getComputedStyle(document.documentElement);
  const fg = s.getPropertyValue("--foreground").trim() || "0 0% 50%";
  const accent = s.getPropertyValue(TONE_VAR[tone]).trim() || fg;
  return { fg, accent };
}

export function DotCanvas({
  mode = "wave",
  tone = "primary",
  gap = 26,
  className,
}: {
  mode?: FieldMode;
  tone?: FieldTone;
  gap?: number;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let colors = readColors(tone);
    let raf = 0;
    const pointer = { x: -9999, y: -9999, on: false };
    const start = performance.now();
    type Dot = { x: number; y: number; s: number };
    let dots: Dot[] = [];

    const layout = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = r.width;
      h = r.height;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const g = mode === "drift" ? gap * 1.35 : gap;
      dots = [];
      const ox = ((w % g) + g) / 2;
      const oy = ((h % g) + g) / 2;
      for (let y = oy; y < h; y += g)
        for (let x = ox; x < w; x += g) {
          // a stable pseudo-random seed per dot
          const s = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
          dots.push({ x, y, s });
        }
    };

    const draw = (now: number) => {
      const t = reduce ? 0 : (now - start) / 1000;
      ctx.clearRect(0, 0, w, h);
      const cx = w / 2;
      const cy = h * 0.42;
      const maxD = Math.hypot(w, h) / 2;
      for (const d of dots) {
        let glow = 0; // 0..1, how much accent the dot takes
        let base = 0.06;
        let r = 1.1;
        if (mode === "wave") {
          glow = Math.pow(Math.max(0, Math.sin(t * 1.2 - (d.x + d.y) / 140)), 8) * 0.35;
        } else if (mode === "flow") {
          const dist = Math.hypot(d.x - cx, d.y - cy);
          glow = Math.pow(Math.max(0, Math.sin(dist / 52 + t * 2)), 12) * (1 - dist / maxD) * 0.45;
          base = 0.04 + (1 - dist / maxD) * 0.04;
        } else if (mode === "stars") {
          base = 0.03 + d.s * 0.04;
          glow = Math.pow(Math.max(0, Math.sin(t * (0.3 + d.s * 0.6) + d.s * 40)), 24) * (d.s > 0.7 ? 0.5 : 0);
          if (d.s > 0.985) { r = 1.6; base = 0.14; }
        } else if (mode === "hazard") {
          const band = Math.sin((d.x - d.y) / 34 - t * 1.4);
          glow = band > 0.7 ? (band - 0.7) / 0.3 * 0.3 : 0;
          base = 0.05;
        } else {
          glow = Math.pow(Math.max(0, Math.sin(t * 0.5 + d.s * 6.28)), 10) * 0.25;
          base = 0.05;
        }
        let x = d.x;
        let y = d.y;
        if (pointer.on && !reduce) {
          const dx = d.x - pointer.x;
          const dy = d.y - pointer.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 100) {
            const k = 1 - dist / 100;
            glow = Math.max(glow, k * 0.4);
            x += (dx / (dist || 1)) * k * 4;
            y += (dy / (dist || 1)) * k * 4;
            r += k * 0.4;
          }
        }
        ctx.beginPath();
        ctx.arc(x, y, r + glow * 0.5, 0, Math.PI * 2);
        ctx.fillStyle = glow > 0.02 ? `hsl(${colors.accent} / ${Math.min(0.6, base + glow * 0.6)})` : `hsl(${colors.fg} / ${base})`;
        ctx.fill();
      }
      if (!reduce) raf = requestAnimationFrame(draw);
    };

    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      pointer.x = e.clientX - r.left;
      pointer.y = e.clientY - r.top;
      pointer.on = pointer.x > -60 && pointer.y > -60 && pointer.x < r.width + 60 && pointer.y < r.height + 60;
    };
    const onLeave = () => { pointer.on = false; };

    layout();
    draw(performance.now()); // paint once right away, even in a background tab
    const ro = new ResizeObserver(() => { layout(); if (reduce) draw(performance.now()); });
    ro.observe(canvas);
    // theme switches change the CSS variables
    const mo = new MutationObserver(() => { colors = readColors(tone); if (reduce) draw(performance.now()); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-theme", "data-colour-mode", "data-contrast"] });
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      mo.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
    };
  }, [mode, tone, gap, reduce]);

  return <canvas ref={ref} aria-hidden className={cn("pointer-events-none absolute inset-0 h-full w-full [mask-image:radial-gradient(ellipse_70%_65%_at_50%_42%,black_20%,transparent_85%)]", className)} />;
}

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { FileText } from "lucide-react";
import { AnxUpload } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { RollingNumber } from "./RollingNumber";
import { cn } from "@/lib/utils";

/*
  The upload box from the reference video, in four moments:
  1. Drop  — a dotted field; while files are dragged over it the dots around the pointer swell and darken, and a
             little file chip follows the pointer. "Release to upload / or click to browse".
  2. Upload — the field collapses into a compact card: "Uploading 3 files", time left, a rolling percentage, a thin bar
             filling, "1 of 3 · name" and Cancel.
  3. Process — "Processing 3 files" / "Making previews": the full bar with a bulge travelling along it.
  4. Done  — "3 files uploaded": a dot pops off the end of the bar, arcs up to the corner, shrinks and draws a tick;
             "Added to …" and "Upload more".
*/

export type UploadPhase = "drop" | "uploading" | "processing" | "done";

interface Props {
  phase: UploadPhase;
  /** 0–100 while uploading. */
  percent: number;
  files: string[];
  /** Which file is uploading now (1-based) and seconds left, while uploading. */
  current?: number;
  secondsLeft?: number;
  /** "Added to …" line when done. */
  doneNote?: string;
  accept?: string;
  hint?: string;
  onFiles: (files: File[]) => void;
  onCancel: () => void;
  onMore: () => void;
}

/** The dotted drop field: dots near the pointer grow and darken (drawn on a canvas so it stays smooth). */
function DotField({ active, point }: { active: boolean; point: { x: number; y: number } | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const cur = useRef<{ x: number; y: number; k: number }>({ x: -999, y: -999, k: 0 });

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    let raf = 0;
    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = c.clientWidth;
      const h = c.clientHeight;
      if (c.width !== w * dpr) { c.width = w * dpr; c.height = h * dpr; }
      const ctx = c.getContext("2d")!;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      // ease the spotlight toward the pointer, and in/out with the drag
      const target = point ?? { x: cur.current.x, y: cur.current.y };
      cur.current.x += (target.x - cur.current.x) * 0.25;
      cur.current.y += (target.y - cur.current.y) * 0.25;
      cur.current.k += ((active && point ? 1 : 0) - cur.current.k) * 0.18;
      const color = getComputedStyle(c).color;
      const gap = 14;
      for (let y = gap / 2; y < h; y += gap) {
        for (let x = gap / 2; x < w; x += gap) {
          const d = Math.hypot(x - cur.current.x, y - cur.current.y);
          const f = Math.max(0, 1 - d / 90) * cur.current.k;
          ctx.globalAlpha = 0.28 + f * 0.62;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(x, y, 0.9 + f * 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [active, point]);

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full text-muted-foreground" />;
}

export function UploadMorph({ phase, percent, files, current = 1, secondsLeft, doneNote = "Added to your uploads", accept, hint = "CSV only, up to 10 MB", onFiles, onCancel, onMore }: Props) {
  const reduce = useReducedMotion();
  const zoneRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState<{ x: number; y: number; n: number } | null>(null);
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null);
  const n = files.length;
  const plural = n === 1 ? "file" : "files";

  const local = (e: React.DragEvent | React.PointerEvent) => {
    const r = zoneRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const spring = reduce ? { duration: 0 } : { type: "spring" as const, stiffness: 300, damping: 32 };

  return (
    <motion.div layout transition={spring} className="overflow-hidden rounded-xl border border-border bg-card" data-upload-morph data-phase={phase}>
      <AnimatePresence mode="popLayout" initial={false}>
        {phase === "drop" ? (
          <motion.div
            key="drop"
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduce ? undefined : { opacity: 0, transition: { duration: 0.15 } }}
            role="button"
            tabIndex={0}
            onClick={() => inputRef.current?.click()}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && inputRef.current?.click()}
            onPointerMove={(e) => setHover(local(e))}
            onPointerLeave={() => setHover(null)}
            onDragOver={(e) => {
              e.preventDefault();
              const p = local(e);
              setDrag({ ...p, n: e.dataTransfer.items?.length || 1 });
            }}
            onDragLeave={() => setDrag(null)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(null);
              const list = Array.from(e.dataTransfer.files);
              if (list.length) onFiles(list);
            }}
            className={cn("relative flex h-[188px] cursor-pointer flex-col items-center justify-center gap-1 text-center outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring", drag && "bg-hover/40")}
          >
            {/* measuring box (a ref on the presence child itself trips framer-motion's popLayout) */}
            <div ref={zoneRef} aria-hidden className="pointer-events-none absolute inset-0" />
            <DotField active={!!drag || !!hover} point={drag ?? hover} />
            <div className="relative flex flex-col items-center gap-1">
              {/* a soft, blurred card-coloured plate so the swelling dots never cover the text */}
              <span
                aria-hidden
                className={cn(
                  "pointer-events-none absolute -inset-x-5 -inset-y-3 rounded-full bg-card blur-md transition-opacity duration-300",
                  drag || hover ? "opacity-90" : "opacity-60",
                )}
              />
              <span className="relative mb-1 flex h-8 w-8 items-center justify-center rounded-full bg-card text-foreground shadow-sm ring-1 ring-border">
                <AnxUpload className="h-4 w-4" />
              </span>
              <p className="relative text-sm font-medium text-foreground">{drag ? "Release to upload" : "Drop files to upload"}</p>
              <p className="relative text-xs text-muted-foreground">or click to browse, {hint}</p>
            </div>
            {/* the file chip that follows the pointer while dragging */}
            <AnimatePresence>
              {drag && (
                <motion.span
                  key="chip"
                  className="pointer-events-none absolute left-0 top-0 inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2 py-1 text-2xs font-medium text-foreground shadow-md"
                  initial={{ opacity: 0, scale: 0.8, x: drag.x + 10, y: drag.y + 10 }}
                  animate={{ opacity: 1, scale: 1, x: drag.x + 10, y: drag.y + 10 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ type: "spring", stiffness: 600, damping: 40 }}
                >
                  <FileText className="h-3 w-3 text-muted-foreground" />
                  {drag.n} {drag.n === 1 ? "file" : "files"}
                </motion.span>
              )}
            </AnimatePresence>
            <input
              ref={inputRef}
              type="file"
              accept={accept}
              multiple
              className="hidden"
              onChange={(e) => {
                const list = Array.from(e.target.files ?? []);
                e.target.value = "";
                if (list.length) onFiles(list);
              }}
            />
          </motion.div>
        ) : (
          <motion.div
            key="progress"
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="relative px-4 pb-3.5 pt-3.5"
          >
            {/* title row */}
            <div className="flex items-center gap-3 text-sm">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={phase}
                  className="font-medium text-foreground"
                  initial={reduce ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduce ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.22 }}
                >
                  {phase === "uploading" ? `Uploading ${n} ${plural}` : phase === "processing" ? `Processing ${n} ${plural}` : `${n} ${plural} uploaded`}
                </motion.span>
              </AnimatePresence>
              <span className="ml-auto flex items-center gap-3 tabular-nums">
                {phase === "uploading" && secondsLeft !== undefined && <span className="text-xs text-muted-foreground">{secondsLeft}s left</span>}
                {phase === "uploading" && (
                  <span className="font-medium text-foreground">
                    <RollingNumber value={Math.round(percent)} />%
                  </span>
                )}
                {/* the tick lands here when done */}
                {phase === "done" && (
                  <svg viewBox="0 0 16 16" className="h-4 w-4 text-foreground" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-label="Done">
                    <motion.path d="M3.5 8.4l2.9 2.8 6.1-6.6" initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: reduce ? 0 : 0.62, duration: 0.28, ease: "easeOut" }} />
                  </svg>
                )}
              </span>
            </div>

            {/* the bar */}
            <div className="relative mt-3 h-[5px] rounded-full bg-track">
              <motion.div
                className="absolute inset-y-0 left-0 rounded-full bg-foreground"
                initial={false}
                animate={{ width: phase === "uploading" ? `${Math.max(2, percent)}%` : "100%" }}
                transition={{ type: "spring", stiffness: 120, damping: 24 }}
              />
              {/* processing: a bulge travels along the full bar */}
              {phase === "processing" && !reduce && (
                <motion.span
                  aria-hidden
                  className="absolute top-1/2 h-[11px] w-[32%] -translate-y-1/2 rounded-full bg-foreground"
                  initial={{ left: "-32%" }}
                  animate={{ left: ["-32%", "100%"] }}
                  transition={{ duration: 1.1, ease: [0.45, 0, 0.55, 1], repeat: Infinity }}
                  style={{ clipPath: "inset(0 0 0 0 round 999px)" }}
                />
              )}
              {/* done: a dot pops off the end of the bar and arcs up to where the tick draws */}
              {phase === "done" && !reduce && (
                <motion.span
                  aria-hidden
                  className="absolute right-0 top-1/2 h-3 w-3 -translate-y-1/2 rounded-full bg-foreground"
                  initial={{ x: 4, y: 0, scale: 1.1, opacity: 1 }}
                  animate={{ x: [4, 6, 2], y: [0, -26, -24], scale: [1.1, 0.8, 0.15], opacity: [1, 1, 0] }}
                  transition={{ duration: 0.62, times: [0, 0.55, 1], ease: ["easeOut", "easeIn"] }}
                />
              )}
            </div>

            {/* footer */}
            <div className="mt-3 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="min-w-0 flex-1 truncate">
                {phase === "uploading" ? (
                  <>
                    <span className="tabular-nums">{Math.min(current, n)} of {n}</span>
                    <span className="ml-2 text-foreground/80">{files[Math.min(current, n) - 1]}</span>
                  </>
                ) : phase === "processing" ? (
                  "Making previews"
                ) : (
                  doneNote
                )}
              </span>
              {phase === "done" ? (
                <Button variant="outline" size="xs" onClick={onMore}>Upload more</Button>
              ) : (
                <Button variant="text" size="xs" onClick={onCancel}>Cancel</Button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

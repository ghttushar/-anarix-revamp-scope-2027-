/**
 * Plays the motion samples: click one to run it, and the endless ones (spinners, pulses) run while they're on screen.
 * It reads everything from the page, so the standalone file uses this same function (its source is copied in).
 * Keep it free of imports.
 */
export function installMotionPlayer(root: HTMLElement): () => void {
  const running = new WeakMap<Element, Animation[]>();
  const stop = (stage: Element) => {
    running.get(stage)?.forEach((a) => a.cancel());
    running.delete(stage);
  };
  const play = (stage: HTMLElement) => {
    const spec = JSON.parse(stage.dataset.motion ?? "{}");
    stop(stage);
    const shapes = Array.from(stage.querySelectorAll<HTMLElement>("[data-motion-shape]"));
    const all = shapes.map((el, i) =>
      el.animate(spec.keyframes, {
        duration: spec.duration,
        easing: spec.easing || "linear",
        delay: Array.isArray(spec.stagger) ? (spec.stagger[i] ?? 0) : (spec.stagger ?? 0) * i,
        iterations: spec.loop ? Infinity : 1,
        fill: "both",
      }),
    );
    running.set(stage, all);
    // things that leave stay gone for a moment, then come back so they can be played again
    if (!spec.loop) Promise.all(all.map((a) => a.finished)).then(() => setTimeout(() => running.get(stage) === all && stop(stage), 600), () => undefined);
  };
  const click = (e: Event) => {
    const stage = (e.target as Element).closest<HTMLElement>("[data-motion]");
    if (stage && root.contains(stage)) play(stage);
  };
  root.addEventListener("click", click);
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const seen = new IntersectionObserver((entries) => {
    entries.forEach((entry) => (entry.isIntersecting && !calm ? play(entry.target as HTMLElement) : stop(entry.target)));
  });
  root.querySelectorAll("[data-motion-loop]").forEach((el) => seen.observe(el));
  return () => {
    root.removeEventListener("click", click);
    seen.disconnect();
    root.querySelectorAll("[data-motion]").forEach(stop);
  };
}

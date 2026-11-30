/**
 * The "Duplicate" moment: a ghost copy of an element lifts off and slides to where the new copy lands (by default,
 * just below the original), then fades — the new item appears underneath it. No-op with reduced motion.
 */
export function cloneFlight(source: HTMLElement | null, opts: { dy?: number; dx?: number } = {}) {
  if (!source || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const r = source.getBoundingClientRect();
  const ghost = source.cloneNode(true) as HTMLElement;
  Object.assign(ghost.style, {
    position: "fixed",
    left: `${r.left}px`,
    top: `${r.top}px`,
    width: `${r.width}px`,
    height: `${r.height}px`,
    margin: "0",
    zIndex: "80",
    pointerEvents: "none",
    boxShadow: "0 18px 40px -18px rgb(16 20 40 / 0.45)",
    borderRadius: getComputedStyle(source).borderRadius,
    background: getComputedStyle(source).backgroundColor === "rgba(0, 0, 0, 0)" ? "hsl(var(--card))" : getComputedStyle(source).backgroundColor,
  });
  document.body.appendChild(ghost);
  const dy = opts.dy ?? r.height + 12;
  const dx = opts.dx ?? 0;
  const anim = ghost.animate(
    [
      { transform: "translate(0,0) scale(1)", opacity: 0.95 },
      { transform: "translate(6px,-6px) scale(1.02)", opacity: 1, offset: 0.25 },
      { transform: `translate(${dx}px,${dy}px) scale(1)`, opacity: 0.85, offset: 0.85 },
      { transform: `translate(${dx}px,${dy}px) scale(1)`, opacity: 0 },
    ],
    { duration: 620, easing: "cubic-bezier(0.22, 0.8, 0.3, 1)" }
  );
  anim.onfinish = () => ghost.remove();
}

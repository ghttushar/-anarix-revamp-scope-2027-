import { useEffect, type RefObject } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

/**
 * Keep a scroll area's position per URL (§15). Going Back (a POP) restores where you were — e.g. near campaign 42,
 * not the top; going forward to a new page starts at the top. Retries for a moment while async rows render.
 * AppLayout applies it to the main scroll area, so every page gets it.
 */
export function useScrollRestore(ref: RefObject<HTMLElement>, scope = "main") {
  const { pathname, search } = useLocation();
  const navType = useNavigationType();
  const key = `anx:scroll:${scope}:${pathname}${search}`;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let saved = 0;
    try {
      saved = Number(sessionStorage.getItem(key) || 0);
    } catch {
      /* ignore */
    }
    let raf = 0;
    let tries = 0;
    if (navType === "POP" && saved > 0) {
      // content may still be rendering: try for ~1s until the area is tall enough
      const restore = () => {
        el.scrollTop = saved;
        if (Math.abs(el.scrollTop - saved) > 2 && tries++ < 60) raf = requestAnimationFrame(restore);
      };
      raf = requestAnimationFrame(restore);
    } else {
      el.scrollTop = 0;
    }
    let t = 0;
    const onScroll = () => {
      window.clearTimeout(t);
      t = window.setTimeout(() => {
        try {
          sessionStorage.setItem(key, String(Math.round(el.scrollTop)));
        } catch {
          /* ignore */
        }
      }, 120);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(t);
      el.removeEventListener("scroll", onScroll);
    };
  }, [key, navType, ref]);
}

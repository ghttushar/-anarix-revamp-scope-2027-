import { useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, Home } from "lucide-react";
import { AanMascot } from "@/components/aan/AanMascot";
import { Button } from "@/components/ui/button";
import { Ink, StatePill, StateStage } from "./parts";

/**
 * Error 404: the page asked for isn't there. Aan stands in for the zero of "404", glancing around for it.
 * Used by the real catch-all route and by the "Error 404" mock state (Preferences › Developer).
 */
export function NotFoundStage({ path }: { path?: string }) {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const digit = "font-heading text-[88px] font-semibold leading-none tracking-tighter text-foreground/85 tabular-nums";
  return (
    <StateStage
      dots="primary"
      field="drift"
      pill={<StatePill tone="muted">Error 404</StatePill>}
      hero={
        <div className="flex items-center gap-3" aria-label="404">
          <span aria-hidden className={digit}>4</span>
          <motion.span
            aria-hidden
            className="flex h-[88px] w-[72px] items-center justify-center"
            animate={reduce ? undefined : { x: [0, -6, 0, 6, 0], rotate: [0, -6, 0, 6, 0] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
          >
            <AanMascot state="thinking" size={64} />
          </motion.span>
          <span aria-hidden className={digit}>4</span>
        </div>
      }
      title={<>This page took a <Ink>wrong turn</Ink>.</>}
      body="We couldn't find what you were looking for. It may have moved, or the link might be off by a letter."
      actions={
        <>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-3.5 w-3.5" /> Go back
          </Button>
          <Button size="sm" className="gap-1.5" onClick={() => navigate("/")}>
            <Home className="h-3.5 w-3.5" /> Take me home
          </Button>
        </>
      }
      footnote={path ? <span className="font-mono">{path}</span> : undefined}
    />
  );
}

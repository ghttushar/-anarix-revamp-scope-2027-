import { Fragment, type ReactNode } from "react";
import "./journey-steps.css";

export type JourneyStepState = "done" | "active" | "ahead" | "locked";

export interface JourneyStep {
  id: string;
  /** The step's name: the open tile's title, and the chip / ahead tile label. */
  label: string;
  state: JourneyStepState;
  /** Done tiles: the small line above the summary. */
  eyebrow?: string;
  /** Done tiles: what was decided ("4 images"). Null shows the eyebrow alone, bold. */
  value?: string | null;
  /** A small picture of the step (a mark or a live graphic). */
  graphic?: ReactNode;
  /** A rejected setting lives on this step: a red cross instead of the tick. */
  issue?: boolean;
  /** Ahead tiles: whether the step was finished before (shows the tick). */
  visited?: boolean;
  /** Done and ahead tiles are buttons when given. */
  onClick?: () => void;
  ariaLabel?: string;
  /** The chip number of a locked step (defaults to its position). */
  number?: number;
  /** Hover text on a done tile. */
  title?: string;
}

const Tick = () => (
  <i className="ccd-jb-tick" aria-hidden><svg width="9" height="9" viewBox="0 0 16 16" fill="none"><path d="M3.5 8.4l3 3 6-6.4" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg></i>
);

const Cross = () => (
  <i className="ccd-jb-tick ccd-jb-cross" aria-hidden><svg width="8" height="8" viewBox="0 0 16 16" fill="none"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></svg></i>
);

/**
 * The app's journey stepper (Campaign Creator's journey bar, Creative Lab's footer). Steps already done are summary
 * tiles you can go back to, the open step is a dotted tile, steps reached before stay one click away, and the rest
 * are numbered chips. `compact` drops the frame for use inside a footer.
 */
export function JourneySteps({ steps, ariaLabel, compact = false, className }: {
  steps: JourneyStep[];
  ariaLabel: string;
  compact?: boolean;
  className?: string;
}) {
  const current = steps.findIndex((s) => s.state === "active");
  return (
    <nav className={`ccd-jb${compact ? " ccd-jb--compact" : ""}${className ? ` ${className}` : ""}`} aria-label={ariaLabel}>
      <ol>
        {steps.map((s, i) => (
          <Fragment key={s.id}>
            {i > 0 && <li className={`ccd-jb-rail${i <= current ? " is-done" : ""}`} aria-hidden />}
            <li className={`ccd-jb-li${s.state === "active" ? " is-active" : ""}`}>
              {s.state === "done" && (
                <button
                  type="button" className={`ccd-jb-tile${s.issue ? " is-issue" : ""}`} disabled={!s.onClick} onClick={s.onClick}
                  aria-label={s.ariaLabel ?? `${s.eyebrow ?? s.label}${s.value ? `: ${s.value}` : ""}. Go back to this step`}
                >
                  {s.graphic}
                  {s.value == null ? (
                    <span className="ccd-jb-copy ccd-jb-copy--name"><strong>{s.eyebrow ?? s.label}</strong></span>
                  ) : (
                    <span className="ccd-jb-copy" title={s.title ?? `${s.eyebrow ?? s.label}: ${s.value}`}><small>{s.eyebrow ?? s.label}</small><strong>{s.value}</strong></span>
                  )}
                  {s.issue ? <Cross /> : <Tick />}
                </button>
              )}
              {s.state === "active" && (
                <div className={`ccd-jb-active${s.issue ? " is-issue" : ""}`} aria-current="step">
                  {s.graphic}
                  <span className="ccd-jb-title">{s.label}</span>
                  {s.issue && <Cross />}
                </div>
              )}
              {s.state === "ahead" && (
                <button type="button" className="ccd-jb-tile ccd-jb-tile--ahead" onClick={s.onClick} disabled={!s.onClick} aria-label={s.ariaLabel ?? `${s.label}. Go forward to this step`}>
                  {s.graphic}
                  <span className="ccd-jb-copy ccd-jb-copy--name"><strong>{s.label}</strong></span>
                  {s.visited && <Tick />}
                </button>
              )}
              {s.state === "locked" && (
                <div className="ccd-jb-chip"><span className="ccd-jb-node">{s.number ?? i + 1}</span><span>{s.label}</span></div>
              )}
            </li>
          </Fragment>
        ))}
      </ol>
    </nav>
  );
}

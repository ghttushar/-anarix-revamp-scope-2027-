/** A solid calendar (filled in currentColor): rings on top, the header band cut from the body by a thin gap. */
export function AnxCalendarSolid({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className={className} fill="currentColor">
      <path d="M5.5 1.25a.75.75 0 0 1 .75.75v.75h3.5V2a.75.75 0 0 1 1.5 0v.75h.25a2.5 2.5 0 0 1 2.5 2.5v.75H2v-.75a2.5 2.5 0 0 1 2.5-2.5h.25V2a.75.75 0 0 1 .75-.75Z" />
      <path d="M2 7.25h12v4.25a2.5 2.5 0 0 1-2.5 2.5h-7A2.5 2.5 0 0 1 2 11.5V7.25Z" />
    </svg>
  );
}

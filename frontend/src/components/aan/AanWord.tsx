import { cn } from "@/lib/utils";

/**
 * The word "Aan" in its own cursive (Allura, like the full-page Aan headline), wherever it appears in running text.
 * Allura runs small, so it's set a size up and sits on the surrounding baseline without changing the line height.
 */
export function AanWord({ className }: { className?: string }) {
  return <span className={cn("font-aan inline-block text-[1.45em] leading-[0] align-[-0.06em] tracking-normal normal-case", className)}>Aan</span>;
}

/** A plain string with every "Aan" set in the Aan cursive. For copy that arrives as a string (labels, messages). */
export function withAanWord(text: string) {
  const parts = text.split(/\b(Aan)\b/g);
  if (parts.length === 1) return text;
  return parts.map((p, i) => (p === "Aan" ? <AanWord key={i} /> : p));
}

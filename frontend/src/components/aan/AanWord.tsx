import { cn } from "@/lib/utils";

/**
 * The word "Ann" in its own face (Righteous), wherever it appears in running text: same size as the text around it,
 * on its baseline, without changing the line height.
 */
export function AanWord({ className }: { className?: string }) {
  return <span className={cn("font-aan inline-block text-[1.05em] leading-none tracking-normal normal-case", className)}>Ann</span>;
}

/** A plain string with every "Ann" set in the Ann cursive. For copy that arrives as a string (labels, messages). */
export function withAanWord(text: string) {
  const parts = text.split(/\b(Ann)\b/g);
  if (parts.length === 1) return text;
  return parts.map((p, i) => (p === "Ann" ? <AanWord key={i} /> : p));
}


import { ReactNode, useEffect } from "react";

interface PageHeaderProps {
  title: string;
  /** A word appended to the title (Profitability pages; plain text). */
  accent?: string;
  subtitle?: string;
  actions?: ReactNode;
}

/**
 * Pages carry no visible heading: the breadcrumb in the page bar already says where you are. The title still names the
 * browser tab, and any page actions render as a right-aligned row. With no actions, nothing renders at all.
 */
export function PageHeader({ title, accent, actions }: PageHeaderProps) {
  const name = accent ? `${title} ${accent}` : title;
  useEffect(() => {
    const prev = document.title;
    document.title = `${name} · Anarix`;
    return () => {
      document.title = prev;
    };
  }, [name]);

  if (!actions) return null;
  return <div className="flex items-center justify-end gap-3">{actions}</div>;
}

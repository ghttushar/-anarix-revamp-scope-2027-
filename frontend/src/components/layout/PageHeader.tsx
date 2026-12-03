import { ReactNode } from "react";

interface PageHeaderProps {
  title: string;
  /** A word appended to the title (Profitability pages; plain text). */
  accent?: string;
  subtitle?: string;
  actions?: ReactNode;
}

/**
 * Pages carry no visible heading: the breadcrumb in the page bar already says where you are, and the browser tab
 * always reads just "Anarix". Any page actions render as a right-aligned row; with no actions, nothing renders.
 */
export function PageHeader({ actions }: PageHeaderProps) {
  if (!actions) return null;
  return <div className="flex items-center justify-end gap-3">{actions}</div>;
}

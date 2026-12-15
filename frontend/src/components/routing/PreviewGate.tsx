import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { usePreviewPages } from "@/lib/previewPages";

/** A preview page's route: shows the page only while preview pages are on (Preferences › Developer), else redirects. */
export function PreviewGate({ children, fallback }: { children: ReactNode; fallback: string }) {
  const on = usePreviewPages();
  return on ? <>{children}</> : <Navigate to={fallback} replace />;
}

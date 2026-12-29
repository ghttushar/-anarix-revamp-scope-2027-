import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useSpecimen } from "@/components/design-system/specimen-context";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

/*
  Unsaved changes (§12.3). A page with edits calls useLeaveGuard(dirty). While dirty:
  - closing or reloading the tab asks the browser's "Leave site?" (beforeunload);
  - clicking any in-app link (nav rail, breadcrumbs…) opens "Leave without saving?" — Stay / Leave;
  - programmatic navigations go through the returned guard(fn): guard(() => navigate(`/campaigns/${id}`)).
  With nothing unsaved, nothing asks. (The app uses BrowserRouter, so react-router's useBlocker isn't available.)
*/

interface Ctx {
  register: (id: string, dirty: boolean, message?: string) => void;
  confirm: (go: () => void) => void;
}
const LeaveCtx = createContext<Ctx | null>(null);

export function LeaveGuardProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const dirty = useRef(new Map<string, string | undefined>());
  const [pending, setPending] = useState<{ go: () => void; message?: string } | null>(null);

  const isDirty = () => dirty.current.size > 0;
  const message = () => Array.from(dirty.current.values()).find(Boolean);

  const register = useCallback((id: string, d: boolean, msg?: string) => {
    if (d) dirty.current.set(id, msg);
    else dirty.current.delete(id);
  }, []);

  const confirm = useCallback((go: () => void) => {
    if (!isDirty()) return go();
    setPending({ go, message: message() });
  }, []);

  // tab close / reload
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!isDirty()) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  // in-app links (captured before react-router's own handler)
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!isDirty() || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download") || a.dataset.leaveOk !== undefined) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      const to = url.pathname + url.search + url.hash;
      if (to === window.location.pathname + window.location.search + window.location.hash) return;
      e.preventDefault();
      e.stopPropagation();
      setPending({ go: () => navigate(to), message: message() });
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [navigate]);

  return (
    <LeaveCtx.Provider value={{ register, confirm }}>
      {children}
      <AlertDialog open={!!pending} onOpenChange={(o) => !o && setPending(null)}>
        <LeaveQuestion
          message={pending?.message}
          onLeave={() => {
            const go = pending?.go;
            dirty.current.clear();
            setPending(null);
            go?.();
          }}
        />
      </AlertDialog>
    </LeaveCtx.Provider>
  );
}

/** The question itself, inside an AlertDialog. */
export function LeaveQuestion({ message, onLeave }: { message?: string; onLeave: () => void }) {
  return (
    <AlertDialogContent className="max-w-sm">
      <AlertDialogHeader>
        <AlertDialogTitle>Leave without saving?</AlertDialogTitle>
        <AlertDialogDescription>{message ?? "Your unsaved changes will be lost if you leave this page."}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter className="sm:justify-between">
        <AlertDialogAction className="bg-transparent text-destructive shadow-none hover:bg-destructive/10" onClick={onLeave}>
          Leave
        </AlertDialogAction>
        <AlertDialogCancel autoFocus>Stay</AlertDialogCancel>
      </AlertDialogFooter>
    </AlertDialogContent>
  );
}

/**
 * Guard a page's unsaved changes. Returns guard(fn): runs fn now if nothing's unsaved, otherwise after "Leave".
 * `message` replaces the default dialog line (e.g. "Your edits to 4 campaigns will be lost.").
 */
export function useLeaveGuard(dirty: boolean, message?: string) {
  const guard = useContext(LeaveCtx);
  const ctx = useSpecimen() ? null : guard; // samples on the design system page never hold anyone back
  const id = useRef(`g${Math.random().toString(36).slice(2)}`).current;
  useEffect(() => {
    ctx?.register(id, dirty, message);
  }, [ctx, id, dirty, message]);
  useEffect(() => () => ctx?.register(id, false), [ctx, id]);
  return useCallback((go: () => void) => (ctx ? ctx.confirm(go) : go()), [ctx]);
}

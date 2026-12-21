import { isValidElement, type MouseEvent, type ReactNode } from "react";
import { toastMs } from "@/lib/motion";

/*
  The app's one toast system. Every toast — app, legacy pages, notifications — goes through here, so they all look the
  same and come out of the same place: the action island (LiquidToaster renders them).
  The API mirrors sonner's, so `toast.success("Saved", { description, action })` keeps working everywhere
  ("sonner" is aliased to this module in vite.config.ts).
*/

export type ToastKind = "default" | "success" | "error" | "info" | "warning" | "loading" | "notification";

/** A text link on the toast that takes you to the page it's about (e.g. "Open Creation activity"). */
export interface ToastLink {
  label: ReactNode;
  to: string;
}

export interface ToastAction {
  label: ReactNode;
  onClick: (event: MouseEvent<HTMLButtonElement>) => void;
}

export interface ExternalToast {
  id?: string | number;
  description?: ReactNode;
  /** ms; Infinity keeps it until dismissed. Default: reading time plus a beat (lib/motion toastMs). */
  duration?: number;
  action?: ToastAction | ReactNode;
  cancel?: ToastAction | ReactNode;
  icon?: ReactNode;
  onDismiss?: (t: ToastItem) => void;
  onAutoClose?: (t: ToastItem) => void;
  /** Where the drop comes out of the island: its middle, or the notification bell. */
  origin?: "island" | "bell";
  /** Clicking the card itself (notifications open the drawer). */
  onClick?: () => void;
  /** Small trailing meta, e.g. "just now". */
  meta?: ReactNode;
  /** What happened, in full: the toast shows a "Show details" toggle that expands it (failed uploads, runs…). */
  details?: ReactNode;
  /** A text link to the relevant page. */
  link?: ToastLink;
  /** A graphic under the text (What's new announcements show theirs). */
  media?: ReactNode;
  // sonner options the app may pass but which don't apply here
  position?: unknown;
  className?: string;
  style?: unknown;
  important?: boolean;
  dismissible?: boolean;
  closeButton?: boolean;
  unstyled?: boolean;
  classNames?: unknown;
  invert?: boolean;
  richColors?: boolean;
}

export interface ToastItem {
  id: string | number;
  kind: ToastKind;
  title: ReactNode;
  description?: ReactNode;
  duration: number;
  action?: ToastAction;
  icon?: ReactNode;
  origin: "island" | "bell";
  onClick?: () => void;
  meta?: ReactNode;
  details?: ReactNode;
  link?: ToastLink;
  media?: ReactNode;
  onDismiss?: (t: ToastItem) => void;
  onAutoClose?: (t: ToastItem) => void;
  /** Bumps when the same id is updated (loading → success), so the card restarts its timer. */
  version: number;
  createdAt: number;
}

type Listener = (items: ToastItem[]) => void;
let items: ToastItem[] = [];
const listeners = new Set<Listener>();
let seq = 0;

const emit = () => listeners.forEach((l) => l(items));
export const subscribe = (l: Listener) => {
  listeners.add(l);
  l(items);
  return () => void listeners.delete(l);
};
export const getToasts = () => items;

const text = (n: ReactNode): string => {
  if (n == null || typeof n === "boolean") return "";
  if (typeof n === "string" || typeof n === "number") return String(n);
  if (Array.isArray(n)) return n.map(text).join(" ");
  if (isValidElement(n)) return text((n.props as { children?: ReactNode }).children);
  return "";
};

const isAction = (a: unknown): a is ToastAction => !!a && typeof a === "object" && "onClick" in (a as object) && "label" in (a as object);

function upsert(kind: ToastKind, title: ReactNode, opts: ExternalToast = {}) {
  const id = opts.id ?? `t${++seq}`;
  const action = isAction(opts.action) ? opts.action : undefined;
  const words = `${text(title)} ${text(opts.description)}`;
  // A failure that explains itself stays until it's read and dismissed.
  const duration =
    opts.duration ??
    (kind === "loading" || (kind === "error" && opts.details) ? Infinity : kind === "error" ? Math.max(6000, toastMs(words)) : toastMs(words, !!action || !!opts.link));
  const prev = items.find((t) => t.id === id);
  const next: ToastItem = {
    id,
    kind,
    title,
    description: opts.description,
    duration,
    action,
    icon: opts.icon,
    origin: opts.origin ?? prev?.origin ?? "island",
    onClick: opts.onClick,
    meta: opts.meta,
    details: opts.details,
    link: opts.link,
    media: opts.media,
    onDismiss: opts.onDismiss,
    onAutoClose: opts.onAutoClose,
    version: (prev?.version ?? 0) + 1,
    createdAt: prev?.createdAt ?? Date.now(),
  };
  items = prev ? items.map((t) => (t.id === id ? next : t)) : [...items, next];
  emit();
  return id;
}

export function dismiss(id?: string | number) {
  const gone = id === undefined ? items : items.filter((t) => t.id === id);
  if (!gone.length) return id;
  items = id === undefined ? [] : items.filter((t) => t.id !== id);
  gone.forEach((t) => t.onDismiss?.(t));
  emit();
  return id;
}

/** Called by the toaster when a toast times out. */
export function expire(id: string | number) {
  const t = items.find((x) => x.id === id);
  if (!t) return;
  items = items.filter((x) => x.id !== id);
  t.onAutoClose?.(t);
  emit();
}

type Msg = ReactNode | (() => ReactNode);
const resolve = (m: Msg) => (typeof m === "function" ? (m as () => ReactNode)() : m);

interface PromiseMessages<T> {
  loading?: ReactNode;
  success?: ReactNode | ((data: T) => ReactNode);
  error?: ReactNode | ((err: unknown) => ReactNode);
  description?: ReactNode;
  finally?: () => void;
}

function base(message: Msg, opts?: ExternalToast) {
  return upsert("default", resolve(message), opts);
}

export const toast = Object.assign(base, {
  success: (m: Msg, o?: ExternalToast) => upsert("success", resolve(m), o),
  error: (m: Msg, o?: ExternalToast) => upsert("error", resolve(m), o),
  info: (m: Msg, o?: ExternalToast) => upsert("info", resolve(m), o),
  warning: (m: Msg, o?: ExternalToast) => upsert("warning", resolve(m), o),
  message: (m: Msg, o?: ExternalToast) => upsert("default", resolve(m), o),
  loading: (m: Msg, o?: ExternalToast) => upsert("loading", resolve(m), o),
  /** An incoming notification: comes out of the bell, opens the drawer on click. */
  notify: (m: Msg, o?: ExternalToast) => upsert("notification", resolve(m), { origin: "bell", meta: "just now", ...o }),
  custom: (render: (id: string | number) => ReactNode, o?: ExternalToast) => {
    const id = o?.id ?? `t${++seq}`;
    return upsert("default", render(id), { ...o, id });
  },
  promise: <T,>(p: Promise<T> | (() => Promise<T>), m: PromiseMessages<T>) => {
    const id = upsert("loading", m.loading ?? "Working…", { description: m.description });
    const run = typeof p === "function" ? p() : p;
    run
      .then((data) => upsert("success", typeof m.success === "function" ? (m.success as (d: T) => ReactNode)(data) : m.success ?? "Done", { id }))
      .catch((err) => upsert("error", typeof m.error === "function" ? (m.error as (e: unknown) => ReactNode)(err) : m.error ?? "Something went wrong", { id }))
      .finally(() => m.finally?.());
    return { unwrap: () => run, id };
  },
  dismiss,
  getHistory: () => items,
  getToasts: () => items,
});

/**
 * The app's toasts (one system, one place, one look). Import `toast` from here — "sonner" is aliased to this module
 * too, so older imports land here as well. <Toaster /> is the liquid toaster that grows them out of the action island.
 */
export { toast, dismiss, subscribe, getToasts, type ExternalToast, type ToastItem, type ToastKind, type ToastAction, type ToastLink } from "./store";
export { LiquidToaster as Toaster } from "@/components/toast/LiquidToaster";
export type ToasterProps = Record<string, unknown>;

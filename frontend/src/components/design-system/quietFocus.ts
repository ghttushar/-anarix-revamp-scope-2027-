import { dismiss, subscribe } from "@/lib/toast/store";

/**
 * Menus and dialogs focus themselves when they open. On the design system page dozens open on their own at once, which
 * would scroll the page around and leave a focus ring on something nobody chose. Until the visitor touches the page,
 * focus and scroll-into-view calls inside specimens are ignored, and the toasts they raise are taken back. Returns a function that puts the browser's own back.
 */
export function installQuietFocus() {
  const original = HTMLElement.prototype.focus;
  const originalScroll = Element.prototype.scrollIntoView;
  let touched = false;
  const touch = (e: Event) => {
    if (e.isTrusted) touched = true;
  };
  HTMLElement.prototype.focus = function (options?: FocusOptions) {
    if (!touched && this.closest("[data-ds-specimen]")) return;
    original.call(this, options);
  };
  Element.prototype.scrollIntoView = function (arg?: boolean | ScrollIntoViewOptions) {
    if (!touched && this.parentElement?.closest("[data-ds-specimen]")) return;
    originalScroll.call(this, arg);
  };
  window.addEventListener("pointerdown", touch, true);
  window.addEventListener("keydown", touch, true);
  const quiet = subscribe((items) => {
    if (!touched) items.forEach((t) => queueMicrotask(() => dismiss(t.id)));
  });
  return () => {
    quiet();
    HTMLElement.prototype.focus = original;
    Element.prototype.scrollIntoView = originalScroll;
    window.removeEventListener("pointerdown", touch, true);
    window.removeEventListener("keydown", touch, true);
  };
}

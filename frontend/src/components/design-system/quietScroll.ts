/**
 * Open menus, tables and popups listen to the page's scrolling to keep themselves in place. Samples don't move, and
 * with hundreds of them listening, scrolling the design system page would stutter. Only the page's own scrolling is
 * kept from them; boxes that scroll inside a sample work as usual. Returns a function that undoes it.
 */
export function installQuietScroll() {
  const stop = (e: Event) => {
    if (e.target === document) e.stopImmediatePropagation();
  };
  window.addEventListener("scroll", stop, true);
  return () => window.removeEventListener("scroll", stop, true);
}

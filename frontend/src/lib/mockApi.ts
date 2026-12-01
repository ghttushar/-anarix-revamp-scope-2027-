/**
 * The prototype has no backend: every write goes through here so the UI waits on a real promise (with network-like
 * latency) instead of fixed timers. Swap for the real API client later; callers already await it.
 * Set sessionStorage "anx-fail-next" = "1" to make the next request fail (to see error states).
 */
export function mockRequest<T = void>(result?: T, ms = 650): Promise<T> {
  return new Promise((resolve, reject) => {
    window.setTimeout(() => {
      let fail = false;
      try {
        fail = sessionStorage.getItem("anx-fail-next") === "1";
        if (fail) sessionStorage.removeItem("anx-fail-next");
      } catch {
        /* storage blocked */
      }
      if (fail) reject(new Error("The server didn't respond"));
      else resolve(result as T);
    }, ms);
  });
}

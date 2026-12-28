/**
 * PERF-5: a setInterval that only ticks while the tab is visible.
 *
 * The app's data pollers used to keep firing on a backgrounded tab forever —
 * network requests competing with scene streaming, root-level setStates
 * re-rendering a tree nobody was looking at, battery draining in a pocket.
 * This helper pauses the cadence while `document.visibilityState` is
 * "hidden" and, when the tab becomes visible again, runs the callback once
 * immediately (a catch-up refresh) before resuming the normal cadence — so
 * coming back to the app never shows a stale panel while it waits out the
 * rest of an interval.
 *
 * The callback is NOT invoked at setup: every caller already does its own
 * initial load, exactly as with a plain setInterval.
 *
 * Returns the cleanup function (clears the timer + the listener).
 */
export function setVisibleInterval(callback: () => void, ms: number): () => void {
  let timer: number | null = null;
  const start = () => {
    if (timer === null) timer = window.setInterval(callback, ms);
  };
  const stop = () => {
    if (timer !== null) {
      window.clearInterval(timer);
      timer = null;
    }
  };
  const onVisibilityChange = () => {
    if (document.visibilityState === "hidden") {
      stop();
    } else {
      callback();
      start();
    }
  };
  if (document.visibilityState !== "hidden") start();
  document.addEventListener("visibilitychange", onVisibilityChange);
  return () => {
    stop();
    document.removeEventListener("visibilitychange", onVisibilityChange);
  };
}

import { useEffect, useState } from "react";

const SETTLE_MS = 100;

const read = () => ({ width: window.innerWidth, height: window.innerHeight });

/**
 * The window's current size, updated once a resize settles. Trailing-debounced because
 * each change reallocates the WebGL drawing buffer and bloom targets — too costly to do
 * on every event of a window-edge drag.
 */
export function useWindowSize(): { width: number; height: number } {
  const [size, setSize] = useState(read);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const apply = () =>
      setSize((prev) => {
        const next = read();
        // A minimized window can report 0x0, which would give the camera a NaN aspect.
        if (!next.width || !next.height) return prev;
        return next.width === prev.width && next.height === prev.height ? prev : next;
      });
    const onResize = () => {
      clearTimeout(timer);
      timer = setTimeout(apply, SETTLE_MS);
    };
    apply(); // the window may have changed between first render and this effect
    window.addEventListener("resize", onResize);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return size;
}

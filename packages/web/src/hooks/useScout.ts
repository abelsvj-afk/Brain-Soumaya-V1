import { useCallback, useEffect, useState } from "react";
import type { ScoutView } from "@brain/shared";
import { getScout } from "../api/scout.js";
import { setVisibleInterval } from "../lib/visibleInterval.js";

/** Her scout's state, refreshed each minute while the app is on screen. */
export function useScout(enabled: boolean) {
  const [view, setView] = useState<ScoutView | null>(null);
  const refresh = useCallback(() => {
    void getScout().then((v) => v && setView(v));
  }, []);
  useEffect(() => {
    if (!enabled) {
      setView(null);
      return;
    }
    refresh();
    return setVisibleInterval(refresh, 60_000);
  }, [enabled, refresh]);
  return { view, setView, refresh };
}

/** Her banked Lumen for the HUD (owner, Dec 31: "next to the fuel as well"). Null until it has loaded once. */
import { useEffect, useState } from "react";
import { getGrowth } from "../api/growth.js";

/** HerGrowth announces a raise or undo with this, so the HUD follows at once. */
export const LUMEN_CHANGED = "soumaya:lumen-changed";
const REFRESH_MS = 2 * 60_000;

export function useLumen(spaceKey: string | null): number | null {
  const [lumen, setLumen] = useState<number | null>(null);
  useEffect(() => {
    setLumen(null);
    if (!spaceKey) return;
    let alive = true;
    const load = () =>
      void getGrowth().then((r) => {
        if (alive && r.view) setLumen(r.view.lumen);
      });
    const onChanged = (e: Event) => {
      const n = (e as CustomEvent<number>).detail;
      if (typeof n === "number") setLumen(n);
      else load();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") load();
    };
    load();
    const timer = window.setInterval(load, REFRESH_MS);
    window.addEventListener(LUMEN_CHANGED, onChanged);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener(LUMEN_CHANGED, onChanged);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [spaceKey]);
  return lumen;
}

/** What has come back from the Quiet and waits to be read (docs/specs/time-capsules-2026-12-31.md). */
import { useCallback, useEffect, useState } from "react";
import type { CapsuleWaiting } from "@brain/shared";
import { CAPSULES_CHANGED, capsulesWaiting } from "../api/capsules.js";

const AGAIN_AFTER_MS = 30 * 60_000;

export function useCapsules(spaceKey: string | null): { waiting: CapsuleWaiting[]; drop: (id: number) => void } {
  const [waiting, setWaiting] = useState<CapsuleWaiting[]>([]);
  useEffect(() => {
    setWaiting([]);
    if (!spaceKey) return;
    let alive = true;
    let at = 0;
    const load = () => {
      at = Date.now();
      void capsulesWaiting().then((w) => {
        if (alive && w) setWaiting(w);
      });
    };
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() - at > AGAIN_AFTER_MS) load();
    };
    load();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener(CAPSULES_CHANGED, load);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener(CAPSULES_CHANGED, load);
    };
  }, [spaceKey]);
  const drop = useCallback((id: number) => setWaiting((ws) => ws.filter((w) => w.id !== id)), []);
  return { waiting, drop };
}

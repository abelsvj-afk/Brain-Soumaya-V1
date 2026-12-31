/** The traces of her resting in this brain. Looked for when the brain opens, and again when the app comes back after a while. */
import { useCallback, useEffect, useState } from "react";
import type { MemoryTrace } from "@brain/shared";
import { getTraces } from "../api/traces.js";

const AGAIN_AFTER_MS = 30 * 60_000;

export function useTraces(spaceKey: string | null): { traces: MemoryTrace[]; drop: (id: number) => void } {
  const [traces, setTraces] = useState<MemoryTrace[]>([]);
  useEffect(() => {
    setTraces([]);
    if (!spaceKey) return;
    let alive = true;
    let at = 0;
    const load = () => {
      at = Date.now();
      void getTraces().then((t) => {
        if (alive && t) setTraces(t);
      });
    };
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() - at > AGAIN_AFTER_MS) load();
    };
    load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [spaceKey]);
  const drop = useCallback((id: number) => setTraces((ts) => ts.filter((t) => t.id !== id)), []);
  return { traces, drop };
}

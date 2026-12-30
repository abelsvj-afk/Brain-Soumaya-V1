/** Whether she is on the main screen. A device preference; shown unless he took her off. */
import { useSyncExternalStore } from "react";

const KEY = "soumaya.onHud";
const listeners = new Set<() => void>();
const read = (): boolean => localStorage.getItem(KEY) !== "0";

export function setOnHud(on: boolean): void {
  localStorage.setItem(KEY, on ? "1" : "0");
  listeners.forEach((l) => l());
}

export function useOnHud(): boolean {
  return useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), read, () => true);
}

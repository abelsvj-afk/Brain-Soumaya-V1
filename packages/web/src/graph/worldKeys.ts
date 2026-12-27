import { dragLook, NO_LOOK, zoomLook, type LookState } from "./worldLook.js";

/**
 * Keyboard control inside a world, matching what the mouse can do: arrows or A / D
 * turn, W / S (or + / −) move closer and back, F flies to the middle of the view,
 * R puts the view back. Shift+↑ / ↓ tilt.
 */
const TURN_PX_PER_SEC = 220; // dragLook speaks pixels: a full turn in about 5 seconds
const ZOOM_PER_SEC = 2.2;

const HELD: Readonly<Record<string, readonly [turn: number, tilt: number, zoom: number]>> = {
  arrowleft: [1, 0, 0], a: [1, 0, 0],
  arrowright: [-1, 0, 0], d: [-1, 0, 0],
  arrowup: [0, 0, 1], w: [0, 0, 1], "+": [0, 0, 1], "=": [0, 0, 1],
  arrowdown: [0, 0, -1], s: [0, 0, -1], "-": [0, 0, -1],
  "shift+arrowup": [0, 1, 0], "shift+arrowdown": [0, -1, 0],
};

/** The view after `seconds` with these keys held. */
export function lookWithKeys(look: LookState, held: Iterable<string>, seconds: number): LookState {
  let [turn, tilt, zoom] = [0, 0, 0];
  for (const k of held) {
    const m = HELD[k];
    if (m) { turn += m[0]; tilt += m[1]; zoom += m[2]; }
  }
  const px = TURN_PX_PER_SEC * seconds;
  const turned = turn || tilt ? dragLook(look, Math.sign(turn) * px, Math.sign(tilt) * px) : look;
  return zoom ? zoomLook(turned, Math.pow(ZOOM_PER_SEC, Math.sign(zoom) * seconds)) : turned;
}

/** Keys belong to whatever the person is using: a field, or a dialog open over the world (the world's own small cards don't count). */
function keysAreTaken(host: Element): boolean {
  const at = document.activeElement;
  if (at instanceof HTMLElement && (at.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(at.tagName))) return true;
  const world = host.closest(".worlds-surface") ?? host;
  return [...document.querySelectorAll("[role=dialog], [role=menu], .panel")].some(
    (d) => !d.contains(host) && !world.contains(d) && d.getClientRects().length > 0,
  );
}

export interface WorldKeysOptions {
  host: HTMLElement;
  /** False while the world is running its own camera move. */
  allowed: () => boolean;
  getLook: () => LookState;
  setLook: (look: LookState) => void;
  /** Fly to the middle of the view (absent where the world has no free flight). */
  fly?: () => void;
}

/** Starts listening; returns the cleanup. */
export function attachWorldKeys({ host, allowed, getLook, setLook, fly }: WorldKeysOptions): () => void {
  const held = new Set<string>();
  let frame = 0;
  let last = 0;
  const step = (now: number) => {
    if (held.size === 0) { frame = 0; return; }
    if (allowed()) setLook(lookWithKeys(getLook(), held, Math.min(0.1, (now - last) / 1000)));
    last = now;
    frame = requestAnimationFrame(step);
  };
  const onDown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || keysAreTaken(host)) return;
    const key = e.key.toLowerCase();
    const name = e.shiftKey && key.startsWith("arrow") && HELD[`shift+${key}`] ? `shift+${key}` : key;
    if (HELD[name]) {
      e.preventDefault(); // arrows would scroll the page behind
      held.add(name);
      if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); }
    } else if (!e.repeat && allowed()) {
      if (key === "r") setLook(NO_LOOK);
      else if (key === "f") fly?.();
    }
  };
  const onUp = (e: KeyboardEvent) => {
    const key = e.key.toLowerCase();
    held.delete(key);
    held.delete(`shift+${key}`);
    if (key === "shift") for (const k of [...held]) if (k.startsWith("shift+")) held.delete(k);
  };
  // Leaving the window swallows the key-up: without this the view would keep turning.
  const release = () => held.clear();
  window.addEventListener("keydown", onDown);
  window.addEventListener("keyup", onUp);
  window.addEventListener("blur", release);
  return () => {
    release();
    cancelAnimationFrame(frame);
    window.removeEventListener("keydown", onDown);
    window.removeEventListener("keyup", onUp);
    window.removeEventListener("blur", release);
  };
}

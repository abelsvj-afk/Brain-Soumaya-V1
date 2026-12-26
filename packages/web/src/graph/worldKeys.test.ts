// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { attachWorldKeys, lookWithKeys } from "./worldKeys.js";
import { NO_LOOK, type LookState } from "./worldLook.js";

let stop = () => {};
afterEach(() => { stop(); document.body.innerHTML = ""; });

function world(allowed = true) {
  const host = document.body.appendChild(document.createElement("div"));
  let look: LookState = NO_LOOK;
  const fly = vi.fn();
  stop = attachWorldKeys({ host, allowed: () => allowed, getLook: () => look, setLook: (l) => (look = l), fly });
  return { fly, look: () => look };
}
const press = (key: string, target: EventTarget = window) => target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
const frames = () => new Promise((r) => setTimeout(r, 80));

describe("world keys", () => {
  it("turns right, moves closer, and opposite keys cancel", () => {
    expect(lookWithKeys(NO_LOOK, ["arrowright"], 1).yaw).toBeGreaterThan(0); // + = camera to the right
    expect(lookWithKeys(NO_LOOK, ["w"], 1).zoom).toBeLessThan(1);
    expect(lookWithKeys(NO_LOOK, ["a", "d"], 1)).toEqual(NO_LOOK);
  });
  it("moves while a key is held and stops on release; R resets; F flies", async () => {
    const w = world();
    press("w"); await frames();
    expect(w.look().zoom).toBeLessThan(1);
    window.dispatchEvent(new KeyboardEvent("keyup", { key: "w" })); await frames();
    const rested = w.look().zoom; await frames();
    expect(w.look().zoom).toBe(rested);
    press("r"); expect(w.look()).toEqual(NO_LOOK);
    press("f"); expect(w.fly).toHaveBeenCalledOnce();
  });
  it("stays out of the way while typing", async () => {
    const w = world();
    const input = document.body.appendChild(document.createElement("input"));
    input.focus(); press("w", input); press("f", input); await frames();
    expect(w.look()).toEqual(NO_LOOK);
    expect(w.fly).not.toHaveBeenCalled();
  });
});

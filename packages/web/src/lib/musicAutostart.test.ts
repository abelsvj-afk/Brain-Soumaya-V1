import { afterEach, describe, expect, it } from "vitest";
import { autostartMusic, autostartTrack, musicWanted } from "./musicAutostart.js";
import { KEY_MUSIC_WANTED, TRACKS, type AmbientAudio } from "../graph/audio.js";

function fakeAudio(allow: () => boolean): AmbientAudio & { starts: number[] } {
  const a = {
    playing: false,
    index: 0,
    title: "",
    total: TRACKS.length,
    starts: [] as number[],
    toggle: () => false,
    next: () => {},
    playTrack: () => {},
    setAdaptive: () => {},
    start: async (i?: number) => {
      a.starts.push(i ?? -1);
      if (!allow()) return false;
      a.playing = true;
      return true;
    },
  };
  return a as unknown as AmbientAudio & { starts: number[] };
}
const flush = () => new Promise((r) => setTimeout(r, 0));

describe("music from the loading screen (opening sequence 2026-12-30)", () => {
  afterEach(() => localStorage.clear());

  it("plays at once when the browser allows it", async () => {
    const a = fakeAudio(() => true);
    autostartMusic(a, window);
    await flush();
    expect(a.playing).toBe(true);
  });

  it("when the browser refuses, the first tap anywhere starts it, then it stops listening", async () => {
    let allowed = false;
    const a = fakeAudio(() => allowed);
    autostartMusic(a, window);
    await flush();
    expect(a.playing).toBe(false);
    allowed = true;
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    await flush();
    expect(a.playing).toBe(true);
    const n = a.starts.length;
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    await flush();
    expect(a.starts.length).toBe(n);
  });

  it("a first tap on the music button is left to the button", async () => {
    const a = fakeAudio(() => false);
    autostartMusic(a, window);
    await flush();
    const btn = document.createElement("button");
    btn.setAttribute("aria-label", "Ambient music: click to play/pause");
    document.body.appendChild(btn);
    btn.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    await flush();
    expect(a.starts.length).toBe(1);
    btn.remove();
  });

  it("never starts by itself once the person turned it off", async () => {
    localStorage.setItem(KEY_MUSIC_WANTED, "off");
    expect(musicWanted()).toBe(false);
    const a = fakeAudio(() => true);
    autostartMusic(a, window);
    await flush();
    expect(a.starts).toHaveLength(0);
  });

  it("starts on a track that needs no unlock", () => {
    const i = autostartTrack(TRACKS.length - 1);
    expect(i).toBeGreaterThanOrEqual(0);
    expect(TRACKS[i]).toBeDefined();
    expect(autostartTrack(0)).toBe(0);
  });
});

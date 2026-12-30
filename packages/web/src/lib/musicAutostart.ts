/**
 * Music from the first moment (docs/specs/opening-sequence-2026-12-30.md §3b; owner: "it's playing during the loading
 * screen and playing when you actually get inside of the app, and then you just have the option to turn it off").
 *
 * Browsers only allow sound after a person has interacted with the page, except where they trust the site (Chrome does
 * for sites someone uses often). So: try at once; if the browser says no, start on the first tap or key anywhere. The
 * one shared player (graph/audio.ts) carries on into the app, where the music button turns it off — and "off" is
 * remembered, so it never starts by itself again until they turn it back on. Data Saver: never on its own (the track
 * is a 5 MB download).
 */
import { KEY_MUSIC_WANTED, TRACKS, sharedAmbientAudio, type AmbientAudio } from "../graph/audio.js";
import { firstAlwaysUnlockedTrackIndex, isTrackAlwaysUnlocked } from "../components/unlockables.js";

export function musicWanted(): boolean {
  try {
    return localStorage.getItem(KEY_MUSIC_WANTED) !== "off";
  } catch {
    return true;
  }
}

function saveData(): boolean {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return !!c?.saveData;
}

/** A track that needs no stats: the remembered one if it is always unlocked, otherwise the first that is. */
export function autostartTrack(currentIndex: number): number {
  const ids = TRACKS.map((t) => t.id);
  if (ids[currentIndex] && isTrackAlwaysUnlocked(ids[currentIndex]!)) return currentIndex;
  return Math.max(0, firstAlwaysUnlockedTrackIndex(ids));
}

const GESTURES = ["pointerdown", "keydown", "touchend"] as const;

/** Start the music now if allowed, else on the first gesture. Returns a function that stops waiting. */
export function autostartMusic(audio: AmbientAudio = sharedAmbientAudio(), win: Window = window): () => void {
  if (!musicWanted() || saveData()) return () => {};
  const track = autostartTrack(audio.index);
  let waiting = false;
  const stop = () => {
    if (!waiting) return;
    waiting = false;
    for (const g of GESTURES) win.removeEventListener(g, onGesture, true);
  };
  function onGesture(e: Event) {
    // A tap on the music button itself is the person choosing: let the button decide, don't race it.
    const t = e.target as Element | null;
    if (t && typeof t.closest === "function" && t.closest('[aria-label^="Ambient music"]')) {
      stop();
      return;
    }
    if (audio.playing || !musicWanted()) {
      stop();
      return;
    }
    // Called inside the gesture, so play() is allowed.
    void audio.start(track).then((ok) => {
      if (ok) stop();
    });
  }
  void audio.start(track).then((ok) => {
    if (ok || audio.playing) return;
    waiting = true;
    for (const g of GESTURES) win.addEventListener(g, onGesture, true);
  });
  return stop;
}

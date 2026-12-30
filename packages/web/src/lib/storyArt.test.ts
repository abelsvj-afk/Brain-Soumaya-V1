import { describe, expect, it } from "vitest";
import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { STORY } from "@brain/shared";
import { NEW_ART_ENTRIES, STORY_ART, _resetStoryArtPreloadForTests, preloadStoryArt } from "./storyArt.js";

describe("the Book's pictures", () => {
  const ids = new Set(STORY.entries.map((e) => e.id));
  it("only ever illustrate real entries, each with a describing alt text and a small web-sized file that exists", () => {
    for (const [id, art] of Object.entries(STORY_ART)) {
      expect(ids.has(id), id).toBe(true);
      expect(art.alt.length, id).toBeGreaterThan(30);
      const file = resolve(__dirname, "../../public", art.src.replace(/^\//, ""));
      expect(existsSync(file), `${id}: ${file}`).toBe(true);
      expect(statSync(file).size, id).toBeLessThan(150 * 1024); // web-sized, never the 2 MB originals
    }
  });
  it("never explains what a picture means in its alt text", () => {
    for (const [id, art] of Object.entries(STORY_ART)) expect(art.alt, id).not.toMatch(/\b(means|represents|symboli[sz]es|because)\b/i);
  });
  it("new art is always wired art: every NEW_ART_ENTRIES id has a STORY_ART row (and so a real file, checked above)", () => {
    for (const id of NEW_ART_ENTRIES) expect(STORY_ART[id], id).toBeDefined();
    expect(new Set(NEW_ART_ENTRIES).size).toBe(NEW_ART_ENTRIES.length); // no entry listed twice
  });
});

describe("warming the Book's paintings", () => {
  const fakeImage = (log: string[]) => () => {
    const img = { decoding: "", onload: null as null | (() => void), onerror: null as null | (() => void) } as unknown as HTMLImageElement;
    Object.defineProperty(img, "src", { set(v: string) { log.push(v); queueMicrotask(() => img.onload?.(new Event("load"))); } });
    return img;
  };
  it("fetches only found entries that have a painting, one after another, and never twice", async () => {
    _resetStoryArtPreloadForTests();
    const withArt = Object.keys(STORY_ART).slice(0, 2);
    const without = "an-entry-with-no-painting";
    const log: string[] = [];
    const started = preloadStoryArt([withArt[0]!, without, withArt[1]!], fakeImage(log));
    expect(started).toEqual(withArt.map((id) => STORY_ART[id]!.src));
    expect(log).toEqual([STORY_ART[withArt[0]!]!.src]); // the second waits for the first
    await new Promise((r) => setTimeout(r, 0));
    expect(log).toEqual(started);
    expect(preloadStoryArt(withArt, fakeImage(log))).toEqual([]); // reopening the Book downloads nothing again
  });
  it("downloads nothing on Data Saver", () => {
    _resetStoryArtPreloadForTests();
    const nav = globalThis.navigator as unknown as { connection?: unknown };
    const prev = Object.getOwnPropertyDescriptor(nav, "connection");
    Object.defineProperty(nav, "connection", { value: { saveData: true }, configurable: true });
    try {
      expect(preloadStoryArt(Object.keys(STORY_ART))).toEqual([]);
    } finally {
      if (prev) Object.defineProperty(nav, "connection", prev);
      else delete nav.connection;
    }
  });
});

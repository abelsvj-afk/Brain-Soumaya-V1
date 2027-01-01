import { describe, expect, it } from "vitest";
import { STRANDS, type StrandWeave } from "@brain/shared";
import {
  ECHO_BEATS_S,
  ECHO_REST_S,
  KNOT_AT,
  LOOP_AT,
  StrandWeaves,
  WEAVE_COUNTS,
  WEAVE_INDEX,
  echoBeat,
  missingBead,
  setWeaveClock,
  weaveProfile,
  weaveMode,
  WOVEN_PX,
  hushMist,
  HUSH_FROM,
  HUSH_FULL,
  HUSH_LIFT_S,
  HUSH_MIST_URL,
  FOG_PX,
  setShipForMist,
  clearShipForMist,
  drawOnSeconds,
  drawOnProgress,
  shouldDrawOn,
  DRAW_ON_MIN_S,
  DRAW_ON_MAX_S,
  DRAW_ON_WAITING_MAX,
  DRAW_ON_GIVE_UP_MS,
  trembleEnvelope,
  TREMBLE_SPREAD_S,
  TREMBLE_RING_S,
  TREMBLE_DELAY_MAX_S,
} from "./strandWeave";

const N = 2000;
const sample = (weave: StrandWeave, key: "b" | "a", t = 0, seed = 0): number[] =>
  Array.from({ length: N }, (_, i) => weaveProfile(weave, i / N, t, 0, seed)[key]);

/** Count separate bright features: runs above the midpoint between the sample's min and max. */
function features(xs: number[]): number {
  const lo = Math.min(...xs), hi = Math.max(...xs);
  if (hi - lo < 0.05) return 0;
  const mid = (lo + hi) / 2;
  let runs = 0, inRun = false;
  for (const x of xs) {
    if (x > mid && !inRun) runs++;
    inRun = x > mid;
  }
  return runs;
}

describe("strand weaves: each reads by its shape", () => {
  it("gives every weave its own shader index", () => {
    const weaves = Object.values(STRANDS).map((s) => s.weave);
    const idx = weaves.map((w) => WEAVE_INDEX[w]);
    expect(new Set(idx).size).toBe(8);
  });

  it("counts its features differently for every weave (shape, not colour)", () => {
    const counts: Record<StrandWeave, number> = {
      plain: features(sample("plain", "b")),
      braid: features(sample("braid", "b")),
      beads: features(sample("beads", "b")),
      "four-beat-pulse": features(sample("four-beat-pulse", "b", ECHO_BEATS_S + 1)),
      "two-tone-twist": features(sample("two-tone-twist", "b")),
      "closed-knot": features(sample("closed-knot", "b")),
      "loose-loop": features(sample("loose-loop", "b")),
      dotted: features(sample("dotted", "a")),
    };
    expect(counts).toEqual({
      plain: 0,
      braid: WEAVE_COUNTS.braid,
      beads: 8, // nine beads, one always missing
      "four-beat-pulse": 4,
      "two-tone-twist": WEAVE_COUNTS.twist * 2,
      "closed-knot": 1,
      "loose-loop": 2, // the loop's two rims
      dotted: WEAVE_COUNTS.dotted * 2, // a dash and a dot per unit
    });
  });

  it("misses one bead of a Provenance, the same one every time for that strand", () => {
    expect(missingBead(7)).toBe(missingBead(7));
    const seed = 4;
    const gone = missingBead(seed);
    const centre = (gone + 0.5) / 9;
    expect(weaveProfile("beads", centre, 0, 0, seed).b).toBeLessThan(0.4);
    const other = ((gone + 1) % 9 + 0.5) / 9;
    expect(weaveProfile("beads", other, 0, 0, seed).b).toBeGreaterThan(1.5);
  });

  it("beats the Echo four times in turn, then rests", () => {
    const beat = ECHO_BEATS_S / 4;
    for (let k = 0; k < 4; k++) {
      const t = beat * (k + 0.5);
      expect(echoBeat(k, t)).toBeCloseTo(1, 5);
      for (let j = 0; j < 4; j++) if (j !== k) expect(echoBeat(j, t)).toBe(0.5);
    }
    const resting = ECHO_BEATS_S + ECHO_REST_S / 2;
    expect([0, 1, 2, 3].map((k) => echoBeat(k, resting))).toEqual([0.5, 0.5, 0.5, 0.5]);
    // The cycle repeats.
    expect(echoBeat(2, beat * 2.5 + ECHO_BEATS_S + ECHO_REST_S)).toBeCloseTo(1, 5);
  });

  it("ties the Latch closed and leaves the Untied Knot open, its end fraying away", () => {
    // Latch: solid at its knot, and the strand runs on to its end.
    expect(weaveProfile("closed-knot", KNOT_AT).a).toBeCloseTo(1, 5);
    expect(weaveProfile("closed-knot", 1).a).toBeGreaterThan(0.8);
    // Untied Knot: the loop is hollow between its rims, and the end dissolves.
    const rim = weaveProfile("loose-loop", LOOP_AT - 0.06).b;
    const hollow = weaveProfile("loose-loop", LOOP_AT).b;
    expect(hollow).toBeLessThan(rim * 0.5);
    expect(weaveProfile("loose-loop", 1).a).toBeLessThan(0.45);
    // Both sit clear of the last fifth of the line, which is inside the memory's body.
    expect(KNOT_AT).toBeLessThan(0.8);
    expect(LOOP_AT + 0.06).toBeLessThan(0.8);
  });

  it("writes the Ink Line with real gaps", () => {
    const a = sample("dotted", "a");
    expect(a.filter((x) => x === 0).length).toBeGreaterThan(N * 0.3);
  });

  it("moves only the Line and the Echo; the others hold still", () => {
    for (const w of ["beads", "two-tone-twist", "closed-knot", "loose-loop", "dotted", "plain"] as StrandWeave[]) {
      expect(sample(w, "b", 0)).toEqual(sample(w, "b", 3.7));
    }
    expect(sample("braid", "b", 0)).not.toEqual(sample("braid", "b", 3));
    expect(sample("four-beat-pulse", "b", 0.3)).not.toEqual(sample("four-beat-pulse", "b", 0.9));
  });
});

describe("StrandWeaves materials", () => {
  it("keeps one material per link, picks the weave from the relationship, and survives the library's dispose", () => {
    const weaves = new StrandWeaves();
    const link = {};
    const m1 = weaves.materialFor(link, "is_analogous_to", { r: 255, g: 200, b: 100, a: 0.6 }, 3);
    const m2 = weaves.materialFor(link, "is_analogous_to", { r: 255, g: 200, b: 100, a: 0.6 }, 3);
    expect(m2).toBe(m1);
    expect(m1.uniforms.uWeave!.value).toBe(WEAVE_INDEX["four-beat-pulse"]);
    expect(weaves.materialFor({}, "summarizes", { r: 1, g: 1, b: 1, a: 1 }, 0).uniforms.uWeave!.value).toBe(
      WEAVE_INDEX.plain,
    );
    let disposed = false;
    m1.addEventListener("dispose", () => (disposed = true));
    m1.dispose();
    expect(disposed).toBe(false);
  });

  it("shares one clock, which stands still under reduced motion", () => {
    const weaves = new StrandWeaves();
    const a = weaves.materialFor({}, "builds_on", { r: 1, g: 1, b: 1, a: 1 }, 0);
    const b = weaves.materialFor({}, "contradicts", { r: 1, g: 1, b: 1, a: 1 }, 0);
    expect(a.uniforms.uTime).toBe(b.uniforms.uTime);
    setWeaveClock(42, false);
    expect(a.uniforms.uTime!.value).toBe(42);
    setWeaveClock(42, true);
    const still = a.uniforms.uTime!.value;
    setWeaveClock(99, true);
    expect(a.uniforms.uTime!.value).toBe(still);
  });
});

describe("weaveMode: which strands are woven", () => {
  it("weaves only the selected memory's strands while one is selected", () => {
    expect(weaveMode(5, 5, 9, "full", false, true)).toBe("selected");
    expect(weaveMode(5, 2, 5, undefined, true, true)).toBe("selected");
    expect(weaveMode(5, 2, 9, "full", false, true)).toBeNull();
  });
  it("weaves full lines near the camera when nothing is selected, never at the whole-galaxy view", () => {
    expect(weaveMode(null, 2, 9, "full", false, true)).toBe("near");
    expect(weaveMode(null, 2, 9, "full", true, true)).toBeNull();
    expect(weaveMode(null, 2, 9, undefined, false, true)).toBeNull(); // All mode / no Calm decision: no budget, no weave
    expect(weaveMode(null, 2, 9, "full", null, true)).toBeNull();
  });
  it("never weaves faint, hidden or undrawn lines", () => {
    expect(weaveMode(5, 5, 9, "faint", false, true)).toBeNull();
    expect(weaveMode(null, 2, 9, "hidden", false, true)).toBeNull();
    expect(weaveMode(5, 5, 9, "full", false, false)).toBeNull();
  });
  it("draws selected strands bigger than near ones, and both bigger than a plain line's 4 px", () => {
    expect(WOVEN_PX.selected.min).toBeGreaterThan(WOVEN_PX.near.min);
    expect(WOVEN_PX.near.min).toBeGreaterThan(4);
  });
});

describe("the Hush on resting strands", () => {
  it("gathers just before a strand rests, is full soon after, and never on a walked strand", () => {
    expect(hushMist(0)).toBe(0);
    expect(hushMist(HUSH_FROM)).toBe(0);
    expect(hushMist(0.7)).toBeGreaterThan(0.3); // resting starts at 0.7: the mist is plainly there
    expect(hushMist(HUSH_FULL)).toBe(1);
    expect(hushMist(Number.NaN)).toBe(0);
  });

  it("eases the mist off over the lift when a resting strand is walked, and at once under reduced motion", () => {
    const weaves = new StrandWeaves();
    const link = {};
    const c = { r: 1, g: 1, b: 1, a: 1 };
    setWeaveClock(10, false);
    const m = weaves.materialFor(link, "builds_on", c, 0, 1);
    expect(m.uniforms.uMistTo!.value).toBe(1);
    setWeaveClock(100, false);
    weaves.materialFor(link, "builds_on", c, 0, 0); // walked: rest back to 0
    expect(m.uniforms.uMistFrom!.value).toBe(1);
    expect(m.uniforms.uMistTo!.value).toBe(0);
    expect(m.uniforms.uMistAt!.value).toBe(100);
    expect(HUSH_LIFT_S).toBeCloseTo(1.2, 5);

    setWeaveClock(200, true);
    weaves.materialFor(link, "builds_on", c, 0, 1);
    expect(m.uniforms.uMistFrom!.value).toBe(1);
    expect(m.uniforms.uMistAt!.value).toBeLessThan(-1000); // no easing: the mist simply is
  });
});

describe("the Hush on a strand that first appears", () => {
  it("starts in its mist, not easing in from clear", () => {
    setWeaveClock(5, false);
    const m = new StrandWeaves().materialFor({}, "relates_to", { r: 1, g: 1, b: 1, a: 1 }, 0, 1);
    expect(m.uniforms.uMistFrom!.value).toBe(1);
    expect(m.uniforms.uMistTo!.value).toBe(1);
  });
});

describe("the Hush uses King's H1 art", () => {
  it("points every weave at the one shared mist texture, served from public/strands", () => {
    const weaves = new StrandWeaves();
    const a = weaves.materialFor({}, "builds_on", { r: 1, g: 1, b: 1, a: 1 }, 0, 1);
    const b = weaves.materialFor({}, "documentation", { r: 1, g: 1, b: 1, a: 1 }, 0, 1);
    expect(a.uniforms.uMistTex).toBe(b.uniforms.uMistTex);
    expect(HUSH_MIST_URL).toBe("/strands/hush-mist.webp");
    expect(a.fragmentShader).toContain("texture2D(uMistTex");
  });
});

describe("the Hush's fog around a resting strand", () => {
  const c = { r: 1, g: 1, b: 1, a: 1 };
  it("is only there while mist lies on the strand", () => {
    const weaves = new StrandWeaves();
    const awake = {};
    weaves.materialFor(awake, "builds_on", c, 0, 0);
    expect(weaves.fogFor(awake)).toBeNull();
    expect(weaves.fogFor({})).toBeNull(); // never woven: no fog
  });

  it("shares the strand's mist (one lift for both), sits behind the weave, and never takes a tap", () => {
    const weaves = new StrandWeaves();
    const resting = {};
    const m = weaves.materialFor(resting, "is_analogous_to", c, 0, 1);
    const fog = weaves.fogFor(resting)!;
    expect(fog).toBeTruthy();
    expect(weaves.fogFor(resting)).toBe(fog); // cached: nothing made per frame
    const fu = (fog.material as any).uniforms;
    expect(fu.uMistTo).toBe(m.uniforms.uMistTo);
    expect(fu.uMistAt).toBe(m.uniforms.uMistAt);
    expect(fu.uMistTex).toBe(m.uniforms.uMistTex);
    expect(fog.renderOrder).toBeLessThan(10); // strands draw at 10: pulses stay crisp over the fog
    const hits: unknown[] = [];
    fog.raycast({} as any, hits as any);
    expect(hits).toHaveLength(0);
    expect(fu.uFogPx.value).toBe(FOG_PX);
  });
});

describe("A2: the Hush parts around her ship and lifts behind her on a walked strand", () => {
  const c = { r: 1, g: 1, b: 1, a: 1 };
  it("shares one ship position with every strand and its fog", () => {
    const weaves = new StrandWeaves();
    const l1 = {}, l2 = {};
    const m1 = weaves.materialFor(l1, "builds_on", c, 0, 1);
    const m2 = weaves.materialFor(l2, "resolves", c, 0, 1);
    const fog = weaves.fogFor(l1)!;
    expect(m1.uniforms.uShipPos).toBe(m2.uniforms.uShipPos);
    expect((fog.material as any).uniforms.uShipPos).toBe(m1.uniforms.uShipPos);
    setShipForMist(10, 20, 30, 6);
    expect((m1.uniforms.uShipPos!.value as any).toArray()).toEqual([10, 20, 30]);
    expect(m1.uniforms.uShipR!.value).toBe(6);
    clearShipForMist();
    expect((m1.uniforms.uShipPos!.value as any).x).toBeGreaterThan(1e8);
    expect(m1.fragmentShader).toContain("hushPart()");
    expect((fog.material as any).fragmentShader).toContain("hushPart()");
  });

  it("the walk's trail only grows, is the fog's too, and gives way to the lift once the tend lands", () => {
    const weaves = new StrandWeaves();
    const link = {};
    const m = weaves.materialFor(link, "builds_on", c, 0, 1);
    const fog = weaves.fogFor(link)!;
    expect(m.uniforms.uWalkU!.value).toBe(-1);
    weaves.walkTo(link, 0.4);
    weaves.walkTo(link, 0.3); // her flight wobbles back: the mist does not creep back behind her
    expect(m.uniforms.uWalkU!.value).toBe(0.4);
    expect((fog.material as any).uniforms.uWalkU).toBe(m.uniforms.uWalkU);
    weaves.materialFor(link, "builds_on", c, 0, 0); // tended: rest falls, the mist target changes
    expect(m.uniforms.uWalkU!.value).toBe(-1);
    weaves.walkTo(link, 0.5);
    weaves.endWalk(link);
    expect(m.uniforms.uWalkU!.value).toBe(-1);
    weaves.walkTo({}, 0.5); // a strand never woven: nothing to do, no throw
  });
});

describe("A1: a strand draws itself", () => {
  const c = { r: 1, g: 1, b: 1, a: 1 };
  it("threads from nothing to whole, and its fog with it", () => {
    const weaves = new StrandWeaves();
    const link = {};
    const m = weaves.materialFor(link, "builds_on", c, 0, 1);
    const fog = weaves.fogFor(link)!;
    expect(m.uniforms.uDrawU!.value).toBe(2); // whole unless drawing
    expect((fog.material as any).uniforms.uDrawU).toBe(m.uniforms.uDrawU);
    weaves.drawTo(link, 0);
    expect(m.uniforms.uDrawU!.value).toBe(0);
    weaves.drawTo(link, 0.4);
    expect(m.uniforms.uDrawU!.value).toBe(0.4);
    weaves.drawTo(link, 1);
    expect(m.uniforms.uDrawU!.value).toBe(2);
    expect(m.fragmentShader).toContain("if (u > uDrawU) discard;");
  });

  it("takes 0.9–1.6 s by length, eases in and out, and files at most three (none under reduced motion)", () => {
    expect(drawOnSeconds(0)).toBe(DRAW_ON_MIN_S);
    expect(drawOnSeconds(600)).toBeCloseTo(1.25);
    expect(drawOnSeconds(99999)).toBe(DRAW_ON_MAX_S);
    expect(drawOnProgress(1000, 1000, 1)).toBe(0);
    expect(drawOnProgress(1500, 1000, 1)).toBeCloseTo(0.5);
    expect(drawOnProgress(1100, 1000, 1)).toBeLessThan(0.1); // a soft start
    expect(drawOnProgress(5000, 1000, 1)).toBe(1);
    expect(shouldDrawOn(0, false)).toBe(true);
    expect(shouldDrawOn(DRAW_ON_WAITING_MAX - 1, false)).toBe(true);
    expect(shouldDrawOn(DRAW_ON_WAITING_MAX, false)).toBe(false);
    expect(shouldDrawOn(0, true)).toBe(false);
    expect(DRAW_ON_GIVE_UP_MS).toBe(60_000);
  });
});

describe("A3: resonance, a strand trembles once outward from the touched memory", () => {
  const c = { r: 1, g: 1, b: 1, a: 1 };
  it("spreads from the touched end, reaches the far end last, and settles within ~0.6 s", () => {
    const at = 10, delay = 0.05;
    expect(trembleEnvelope(0, at + delay - 0.01, at, 0, delay)).toBe(0); // not yet
    expect(trembleEnvelope(0, at + delay + 0.01, at, 0, delay)).toBeGreaterThan(0.8); // the touched end first
    expect(trembleEnvelope(1, at + delay + 0.01, at, 0, delay)).toBe(0); // the far end still still
    expect(trembleEnvelope(1, at + delay + TREMBLE_SPREAD_S + 0.01, at, 0, delay)).toBeGreaterThan(0.8);
    // from the target end, the other way round
    expect(trembleEnvelope(1, at + 0.01, at, 1, 0)).toBeGreaterThan(0.8);
    expect(trembleEnvelope(0, at + 0.01, at, 1, 0)).toBe(0);
    // the whole thing is over within ~0.6 s, the longest strand's delay included
    const end = at + TREMBLE_DELAY_MAX_S + TREMBLE_SPREAD_S + TREMBLE_RING_S;
    expect(end - at).toBeLessThanOrEqual(0.61);
    for (const u of [0, 0.3, 0.7, 1]) expect(trembleEnvelope(u, end + 0.001, at, 0, TREMBLE_DELAY_MAX_S)).toBe(0);
  });

  it("starts once per touch, and not at all under reduced motion", () => {
    const weaves = new StrandWeaves();
    const link = {};
    const m = weaves.materialFor(link, "builds_on", c, 0, 0);
    setWeaveClock(20, false);
    weaves.trembleFrom(link, 1, 1, 0.03);
    expect(m.uniforms.uTrembleAt!.value).toBe(20);
    expect(m.uniforms.uTrembleFrom!.value).toBe(1);
    setWeaveClock(20.2, false);
    weaves.trembleFrom(link, 1, 0, 0); // the same touch, a later frame: no restart
    expect(m.uniforms.uTrembleAt!.value).toBe(20);
    weaves.trembleFrom(link, 2, 0, 0); // a new touch
    expect(m.uniforms.uTrembleAt!.value).toBeCloseTo(20.2);
    setWeaveClock(30, true);
    weaves.trembleFrom(link, 3, 0, 0);
    expect(m.uniforms.uTrembleAt!.value).toBeCloseTo(20.2);
    setWeaveClock(0, false);
    expect(m.vertexShader).toContain("uTrembleAt");
  });
});

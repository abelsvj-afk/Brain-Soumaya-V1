import { describe, it, expect, vi, beforeAll } from "vitest";

// Her task label and speech bubble draw on 2D canvases (absent under jsdom), and her real model loads over the
// network: stub both, this is about her queue only.
vi.mock("three/examples/jsm/loaders/GLTFLoader.js", () => ({ GLTFLoader: class { load() {} setDRACOLoader() {} } }));
beforeAll(() => {
  const ctx: any = new Proxy({}, { get: (t: any, k) => (k in t ? t[k] : () => ctx), set: (t: any, k, v) => ((t[k] = v), true) });
  HTMLCanvasElement.prototype.getContext = (() => ctx) as any;
});
const { makeSoumaya } = await import("./soumaya.js");

/** Fly the line (A2, docs/specs/strands-fly-the-line-2027-01-01.md): a strand the player asks for goes first. */
describe("Soumaya's link queue: Fly the line", () => {
  const nodes = [1, 2, 3, 4, 5, 6].map((id) => ({ id, label: `m${id}`, x: id * 10, y: 0, z: 0 }));
  const order = (s: ReturnType<typeof makeSoumaya>) => s.getTasks(nodes).filter((t) => t.type === "link").map((t) => t.id);

  it("puts the asked strand ahead of her own rounds, moving it up if it was already waiting", () => {
    const s = makeSoumaya();
    s.enqueueLinks([
      { source: 1, target: 2, key: "1-2" },
      { source: 3, target: 4, key: "3-4" },
    ]);
    s.enqueueLinks([{ source: 5, target: 6, key: "5-6", along: true }], { front: true });
    expect(order(s).slice(0, 3)).toEqual(["link-5-6", "link-1-2", "link-3-4"]);
    s.enqueueLinks([{ source: 3, target: 4, key: "3-4", along: true }], { front: true });
    expect(order(s)[0]).toBe("link-3-4");
    expect(order(s).filter((id) => id === "link-3-4")).toHaveLength(1);
  });

  it("is flying no strand before she has started one", () => {
    expect(makeSoumaya().walkingLinkKey()).toBeNull();
  });
});

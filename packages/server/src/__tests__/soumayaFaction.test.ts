import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { RELIC_BASE } from "@brain/shared";
import { buildContext, type AppContext } from "../context.js";
import { EMBED_DIM } from "../db/vec.js";
import { HashEmbeddingProvider } from "../embeddings/hash.js";
import { HeuristicProvider } from "../llm/heuristic.js";
import { resetSocietyCache, setReflect } from "../society/society.js";
import { buffsForSpace } from "../relics/buffs.js";
import { observeSoumayaFaction, soumayaFactionView } from "../soumaya/faction.js";
import { factionNow } from "../soumaya/factionLog.js";
import { LEGACY_CLAIM_TABLES, SPACE_SCOPED_TABLES } from "../auth/spaces.js";
import { NotificationsRepo } from "../repositories/notifications.repo.js";

const DAY = 86_400_000;
let ctx: AppContext;
let now: number;

/** A brain whose recent memories speak of building and earning: the Ledger leads. */
function ambitiousBrain(space = "s", n = 12) {
  for (let i = 0; i < n; i++)
    ctx.handle.sqlite
      .prepare(`INSERT INTO nodes (space_id, label, type, content, created_at) VALUES (?, ?, 'thought', ?, ?)`)
      .run(space, `Plan ${i}`, "Build the business, launch it, earn revenue and reach the goal; invest and scale.", new Date(now - i * DAY).toISOString());
}
const log = (space = "s") =>
  ctx.handle.sqlite.prepare(`SELECT day, kind, faction, challenger FROM soumaya_faction_log WHERE space_id = ? ORDER BY day, id`).all(space) as {
    day: string; kind: string; faction: string; challenger: string | null;
  }[];

beforeEach(async () => {
  resetSocietyCache();
  ctx = await buildContext({ dbPath: ":memory:", embeddings: new HashEmbeddingProvider(EMBED_DIM), llm: new HeuristicProvider() });
  now = Date.parse("2027-03-10T17:00:00.000Z");
});
afterEach(() => ctx.handle.sqlite.close());

describe("joining (spec §2)", () => {
  it("an empty brain stays unaligned and has no gift", () => {
    expect(observeSoumayaFaction(ctx.handle, "s", now)).toBe("none");
    expect(factionNow(ctx.handle, "s", now).current).toBeNull();
    expect(buffsForSpace(ctx.handle, "s", now).fuelCap).toBe(RELIC_BASE.fuelCap);
  });

  it("a brain that leans one way: she joins once, leaves one letter, and its gift is on", () => {
    ambitiousBrain();
    expect(observeSoumayaFaction(ctx.handle, "s", now)).toBe("join");
    expect(observeSoumayaFaction(ctx.handle, "s", now + 60_000)).toBe("none"); // once a day
    expect(log()).toEqual([{ day: "2027-03-10", kind: "join", faction: "ledger", challenger: null }]);
    const b = buffsForSpace(ctx.handle, "s", now);
    expect(b.fuelCap).toBe(RELIC_BASE.fuelCap + 25);
    expect(b.fuelRegenPerHour).toBeCloseTo(RELIC_BASE.fuelRegenPerHour + 0.5);
    const letters = new NotificationsRepo(ctx.handle, "s").list().filter((n) => n.source === "society");
    expect(letters).toHaveLength(1);
    expect(letters[0]!.text).toContain("The Ledger");
  });

  it("the next day is a watch day, not a second join", () => {
    ambitiousBrain();
    observeSoumayaFaction(ctx.handle, "s", now);
    resetSocietyCache();
    expect(observeSoumayaFaction(ctx.handle, "s", now + DAY)).toBe("stay");
    expect(log().map((r) => r.kind)).toEqual(["join", "watch"]);
  });
});

describe("reflection off (spec §2)", () => {
  it("nothing is read or written, she reads as unaligned, and no gift is on", () => {
    ambitiousBrain();
    observeSoumayaFaction(ctx.handle, "s", now);
    setReflect(ctx.handle, "s", false);
    resetSocietyCache();
    expect(factionNow(ctx.handle, "s", now).current).toBeNull();
    expect(buffsForSpace(ctx.handle, "s", now).fuelCap).toBe(RELIC_BASE.fuelCap);
    expect(observeSoumayaFaction(ctx.handle, "s", now + DAY)).toBe("none");
    expect(log()).toHaveLength(1);
    expect(soumayaFactionView(ctx.handle, "s", now + DAY).faction).toBeNull();
    // Back on: she is still where she was.
    setReflect(ctx.handle, "s", true);
    expect(factionNow(ctx.handle, "s", now).current).toBe("ledger");
  });
});

describe("a switch and the fading gift (spec §2b)", () => {
  it("after a switch the old gift fades and is gone at 21 days; the panel says so", () => {
    const ins = ctx.handle.sqlite.prepare(`INSERT INTO soumaya_faction_log (space_id, day, kind, faction, created_at) VALUES ('s', ?, ?, ?, '')`);
    ins.run("2027-01-01", "join", "ledger");
    ins.run("2027-03-02", "switch", "choir"); // 8 days before "now"
    const b = buffsForSpace(ctx.handle, "s", now);
    expect(b.reviewEarn).toBe(RELIC_BASE.reviewEarn + 2); // Choir, full
    expect(b.fuelCap).toBe(RELIC_BASE.fuelCap + Math.round(25 / 3)); // Ledger, a third
    const v = soumayaFactionView(ctx.handle, "s", now);
    expect(v.faction?.id).toBe("choir");
    expect(v.gifts.map((g) => [g.faction, g.fadingDaysLeft])).toEqual([["choir", null], ["ledger", 13]]);
    expect(buffsForSpace(ctx.handle, "s", now + 13 * DAY).fuelCap).toBe(RELIC_BASE.fuelCap);
  });

  it("the Open Hand's doubling and the Thread of Many's never double twice", () => {
    ctx.handle.sqlite.prepare(`INSERT INTO soumaya_faction_log (space_id, day, kind, faction, created_at) VALUES ('s', '2027-01-01', 'join', 'open-hand', '')`).run();
    expect(buffsForSpace(ctx.handle, "s", now).linkEarn).toBe(RELIC_BASE.linkEarn * 2);
    ctx.handle.sqlite.prepare(`INSERT INTO relic_holdings (space_id, relic_id, held, held_at) VALUES ('s', 'thread-of-many', 1, '2027-01-02')`).run();
    expect(buffsForSpace(ctx.handle, "s", now).linkEarn).toBe(RELIC_BASE.linkEarn * 2);
  });
});

describe("brains stay apart and the table is kept with the brain", () => {
  it("one brain's faction is never another's", () => {
    ambitiousBrain("a");
    observeSoumayaFaction(ctx.handle, "a", now);
    expect(factionNow(ctx.handle, "b", now).current).toBeNull();
    expect(buffsForSpace(ctx.handle, "b", now).fuelCap).toBe(RELIC_BASE.fuelCap);
  });
  it("is space-scoped and claimed with legacy data", () => {
    expect(SPACE_SCOPED_TABLES).toContain("soumaya_faction_log");
    expect(LEGACY_CLAIM_TABLES).toContain("soumaya_faction_log");
  });
});

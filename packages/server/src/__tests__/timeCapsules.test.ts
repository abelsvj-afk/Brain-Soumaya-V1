import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CAPSULE_MAX_KEPT, EARN_TRACE_LINE, capsuleAddDays } from "@brain/shared";
import { buildContext, type AppContext } from "../context.js";
import { EMBED_DIM } from "../db/vec.js";
import { HashEmbeddingProvider } from "../embeddings/hash.js";
import { HeuristicProvider } from "../llm/heuristic.js";
import { EconomyRepo } from "../economy.js";
import { localDay } from "../agent/notify/policy.js";
import { buildCompanionContext } from "../chat/companionContext.js";
import { NotificationsRepo } from "../repositories/notifications.repo.js";
import { LEGACY_CLAIM_TABLES, SPACE_SCOPED_TABLES } from "../auth/spaces.js";
import {
  capsulesBackToday,
  capsulesWaiting,
  keepCapsuleLine,
  listCapsules,
  moveCapsule,
  openCapsuleNow,
  readCapsule,
  releaseDue,
  runCapsuleReturns,
  sealCapsule,
  throwCapsuleAway,
} from "../capsules/capsules.js";

const DAY = 86_400_000;
const SECRET = "Zephyrine-quokka-lighthouse";
let ctx: AppContext;
let now: number;

const tz = (space: string, zone: string) => {
  ctx.handle.sqlite.prepare(`INSERT OR IGNORE INTO space_meta (space_id) VALUES (?)`).run(space);
  ctx.handle.sqlite.prepare(`UPDATE space_meta SET timezone = ? WHERE space_id = ?`).run(zone, space);
};
const today = (space = "s", at = now) => localDay(new Date(at), "America/New_York");
const seal = (text: string, days = 30, space = "s", at = now) => sealCapsule(ctx.handle, space, { when: { day: capsuleAddDays(today(space, at), days) }, text }, at);
const sealedId = (r: ReturnType<typeof seal>) => {
  if (!r.ok) throw new Error(r.refusal);
  return r.id;
};

/** Every text-ish value in every table but the capsules' own, looking for `needle`. */
function tablesHolding(needle: string): string[] {
  const db = ctx.handle.sqlite;
  const tables = db.prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE 'vec_%'`).pluck().all() as string[];
  const hits: string[] = [];
  for (const t of tables) {
    if (t === "time_capsules") continue;
    let cols: { name: string; type: string }[];
    try {
      cols = db.prepare(`PRAGMA table_info("${t}")`).all() as { name: string; type: string }[];
    } catch {
      continue;
    }
    for (const c of cols) {
      try {
        if (db.prepare(`SELECT 1 FROM "${t}" WHERE CAST("${c.name}" AS TEXT) LIKE ? LIMIT 1`).get(`%${needle}%`)) hits.push(`${t}.${c.name}`);
      } catch {
        /* virtual / odd tables */
      }
    }
  }
  return hits;
}

beforeEach(async () => {
  ctx = await buildContext({ dbPath: ":memory:", embeddings: new HashEmbeddingProvider(EMBED_DIM), llm: new HeuristicProvider() });
  // Noon in New York, so "today" is unambiguous.
  now = Date.parse("2027-03-10T17:00:00.000Z");
});
afterEach(() => ctx.handle.sqlite.close());

describe("a sealed letter is not a memory (spec §2)", () => {
  it("its words exist nowhere but the capsule, in no memory, source, vector or chat context, until it is read", async () => {
    const id = sealedId(seal(`Dear me, remember ${SECRET}.`));
    expect(tablesHolding(SECRET)).toEqual([]);
    expect(ctx.handle.sqlite.prepare(`SELECT COUNT(*) FROM nodes`).pluck().get()).toBe(0);
    const chat = await buildCompanionContext(ctx.handle, "s", { message: "what did I write to myself?" });
    expect(chat.systemExtra).not.toContain(SECRET);
    // The list shows dates only.
    expect(JSON.stringify(listCapsules(ctx.handle, "s", now))).not.toContain(SECRET);

    // Even on its day, before reading: still not a memory.
    const back = now + 31 * DAY;
    expect(capsulesWaiting(ctx.handle, "s", back).map((c) => c.id)).toEqual([id]);
    expect(tablesHolding(SECRET)).toEqual([]);
    const chatThen = await buildCompanionContext(ctx.handle, "s", { message: "hello" });
    expect(chatThen.systemExtra).not.toContain(SECRET);
  });

  it("becomes one memory when read, dated the day it was written, paying no capture fuel; a retry makes nothing new", async () => {
    const id = sealedId(seal(`A letter about ${SECRET}`));
    const before = new EconomyRepo(ctx.handle, "s").get();
    openCapsuleNow(ctx.handle, "s", id, now);
    const [a, b] = await Promise.all([readCapsule(ctx, "s", id), readCapsule(ctx, "s", id)]);
    expect(a?.nodeId).toBeGreaterThan(0);
    expect(b?.nodeId).toBe(a?.nodeId);
    const again = await readCapsule(ctx, "s", id);
    expect(again?.nodeId).toBe(a?.nodeId);
    const nodes = ctx.handle.sqlite.prepare(`SELECT id, content, occurred_at, tags FROM nodes WHERE deleted_at IS NULL`).all() as {
      id: number;
      content: string;
      occurred_at: string;
      tags: string;
    }[];
    expect(nodes.filter((n) => n.content.includes(SECRET))).toHaveLength(1);
    // The search itself works: once read, the words are found in the memory (so the empty results above are real).
    expect(tablesHolding(SECRET)).toContain("nodes.content");
    const mem = nodes.find((n) => n.content.includes(SECRET))!;
    expect(mem.occurred_at.slice(0, 10)).toBe(new Date(now).toISOString().slice(0, 10));
    expect(mem.tags).toContain("capsule");
    expect(new EconomyRepo(ctx.handle, "s").get()).toBe(before);
    // The capsule keeps no second copy of the words once read.
    expect(ctx.handle.sqlite.prepare(`SELECT body FROM time_capsules WHERE id = ?`).pluck().get(id)).toBeNull();
  });

  it("a line after reading pays as a trace line, once", async () => {
    const id = sealedId(seal("Did you move?"));
    openCapsuleNow(ctx.handle, "s", id, now);
    await readCapsule(ctx, "s", id);
    const before = new EconomyRepo(ctx.handle, "s").get();
    const first = await keepCapsuleLine(ctx, "s", id, "Yes, and it was worth it.");
    const second = await keepCapsuleLine(ctx, "s", id, "Again");
    expect(first?.fuelEarned).toBe(EARN_TRACE_LINE);
    expect(second?.fuelEarned).toBe(0);
    expect(new EconomyRepo(ctx.handle, "s").get()).toBe(before + EARN_TRACE_LINE);
  });
});

describe("when it comes back (spec §3)", () => {
  it("waits until 06:00 local on its day, in the brain's own time zone", () => {
    tz("s", "Asia/Tokyo");
    const tokyoToday = localDay(new Date(now), "Asia/Tokyo");
    const day = capsuleAddDays(tokyoToday, 10);
    const r = sealCapsule(ctx.handle, "s", { when: { day }, text: "hi" }, now);
    expect(r.ok).toBe(true);
    const at = (hourUtc: number) => Date.parse(`${capsuleAddDays(day, -1)}T${String(hourUtc).padStart(2, "0")}:00:00.000Z`);
    // 05:59 Tokyo on the day = 20:59 UTC the day before.
    expect(releaseDue(ctx.handle, "s", at(20) + 59 * 60_000)).toEqual([]);
    expect(releaseDue(ctx.handle, "s", at(21))).toHaveLength(1);
  });

  it("holds across a summer-time change", () => {
    // 2027-03-14 is the US spring-forward day.
    const r = sealCapsule(ctx.handle, "s", { when: { day: "2027-03-17" }, text: "spring" }, now);
    expect(r.ok).toBe(true);
    expect(releaseDue(ctx.handle, "s", Date.parse("2027-03-17T09:59:00.000Z"))).toEqual([]); // 05:59 EDT
    expect(releaseDue(ctx.handle, "s", Date.parse("2027-03-17T10:00:00.000Z"))).toHaveLength(1); // 06:00 EDT
  });

  it("tied to a Journey, comes back when it is marked done, or when the Journey is deleted", () => {
    const j = (title: string) =>
      Number(ctx.handle.sqlite.prepare(`INSERT INTO journeys (space_id, title) VALUES ('s', ?)`).run(title).lastInsertRowid);
    const a = j("Move to Lisbon");
    const b = j("Learn piano");
    const ra = sealCapsule(ctx.handle, "s", { when: { journeyId: a }, text: "to the one who moved" }, now);
    const rb = sealCapsule(ctx.handle, "s", { when: { journeyId: b }, text: "to the pianist" }, now);
    expect(ra.ok && rb.ok).toBe(true);
    expect(releaseDue(ctx.handle, "s", now + 400 * DAY)).toEqual([]);
    ctx.handle.sqlite.prepare(`UPDATE journeys SET status = 'done' WHERE id = ?`).run(a);
    expect(releaseDue(ctx.handle, "s", now)).toHaveLength(1);
    ctx.handle.sqlite.prepare(`DELETE FROM journeys WHERE id = ?`).run(b);
    expect(releaseDue(ctx.handle, "s", now)).toHaveLength(1);
    expect(listCapsules(ctx.handle, "s", now).every((c) => c.state === "waiting")).toBe(true);
    // A finished Journey cannot be chosen.
    expect(sealCapsule(ctx.handle, "s", { when: { journeyId: a }, text: "x" }, now)).toEqual({ ok: false, refusal: "no-such-journey" });
  });

  it("tells the user once, in the Inbox, without a word of it; Soumaya knows only the day it was set down", async () => {
    const id = sealedId(seal(`About ${SECRET}`, 7));
    const back = now + 8 * DAY;
    expect(await runCapsuleReturns(ctx.handle, "s", {}, back)).toBe(1);
    expect(await runCapsuleReturns(ctx.handle, "s", {}, back)).toBe(0);
    const inbox = new NotificationsRepo(ctx.handle, "s").list();
    const quiet = inbox.filter((n) => n.source === "quiet");
    expect(quiet).toHaveLength(1);
    expect(quiet[0]!.text).toMatch(/The Archivist has brought back what you set down on 10 March 2027/);
    expect(JSON.stringify(inbox)).not.toContain(SECRET);
    expect(capsulesBackToday(ctx.handle, "s", back)).toEqual([{ sealedDay: today() }]);
    const chat = await buildCompanionContext(ctx.handle, "s", { message: "hi" });
    void id;
    expect(chat.systemExtra).not.toContain(SECRET);
  });
});

describe("the rules of setting down", () => {
  it("at least 7 days and at most 10 years ahead", () => {
    expect(seal("x", 6)).toEqual({ ok: false, refusal: "too-soon" });
    expect(seal("x", 7).ok).toBe(true);
    expect(sealCapsule(ctx.handle, "s", { when: { day: "2037-03-11" }, text: "x" }, now)).toEqual({ ok: false, refusal: "too-far" });
    expect(sealCapsule(ctx.handle, "s", { when: { day: "2037-03-10" }, text: "x" }, now).ok).toBe(true);
  });

  it("three a day, fifty kept", () => {
    expect([seal("a"), seal("b"), seal("c")].every((r) => r.ok)).toBe(true);
    expect(seal("d")).toEqual({ ok: false, refusal: "too-many-today" });
    expect(seal("d", 30, "s", now + DAY).ok).toBe(true);
    // Fill to fifty across later days.
    let day = 2;
    while ((ctx.handle.sqlite.prepare(`SELECT COUNT(*) FROM time_capsules WHERE state = 'sealed'`).pluck().get() as number) < CAPSULE_MAX_KEPT) {
      for (let i = 0; i < 3; i++) {
        const left = CAPSULE_MAX_KEPT - (ctx.handle.sqlite.prepare(`SELECT COUNT(*) FROM time_capsules WHERE state = 'sealed'`).pluck().get() as number);
        if (left > 0) expect(seal(`x${day}${i}`, 60, "s", now + day * DAY).ok).toBe(true);
      }
      day++;
    }
    expect(seal("one more", 60, "s", now + day * DAY)).toEqual({ ok: false, refusal: "too-many" });
  });

  it("move it (never sooner than tomorrow), ask for it back, or take it back unread for good", () => {
    const id = sealedId(seal("x"));
    expect(moveCapsule(ctx.handle, "s", id, { day: today() }, now)).toBe("too-soon");
    expect(moveCapsule(ctx.handle, "s", id, { day: capsuleAddDays(today(), 1) }, now)).toBe(true);
    expect(openCapsuleNow(ctx.handle, "s", id, now)).toBe(true);
    expect(moveCapsule(ctx.handle, "s", id, { day: capsuleAddDays(today(), 9) }, now)).toBeNull(); // no longer sealed
    const gone = sealedId(seal(`gone ${SECRET}`));
    expect(throwCapsuleAway(ctx.handle, "s", gone)).toBe(true);
    expect(ctx.handle.sqlite.prepare(`SELECT COUNT(*) FROM time_capsules WHERE id = ?`).pluck().get(gone)).toBe(0);
    expect(tablesHolding(SECRET)).toEqual([]);
  });

  it("sealing a letter keeps the streak alive; it pays nothing else", () => {
    const before = new EconomyRepo(ctx.handle, "s").get();
    const r = seal("x");
    expect(r.ok && r.streakAdvanced).toBe(true);
    const after = new EconomyRepo(ctx.handle, "s").get();
    expect(after - before).toBe(r.ok ? r.fuelEarned : NaN);
    const r2 = seal("y");
    expect(r2.ok && r2.fuelEarned).toBe(0);
  });
});

describe("a memory given forward (spec §4)", () => {
  const mem = (label: string, space = "s") =>
    Number(
      ctx.handle.sqlite
        .prepare(`INSERT INTO nodes (space_id, label, type, content, created_at) VALUES (?, ?, 'daily', ?, ?)`)
        .run(space, label, `${label} in full`, new Date(now - 90 * DAY).toISOString()).lastInsertRowid,
    );

  it("stays in view, comes back on its day as itself, and is never doubled", async () => {
    const n = mem("The day we met");
    const r = sealCapsule(ctx.handle, "s", { when: { day: capsuleAddDays(today(), 7) }, nodeId: n }, now);
    expect(r.ok).toBe(true);
    expect(sealCapsule(ctx.handle, "s", { when: { day: capsuleAddDays(today(), 9) }, nodeId: n }, now)).toEqual({ ok: false, refusal: "already-forward" });
    expect(ctx.handle.sqlite.prepare(`SELECT deleted_at FROM nodes WHERE id = ?`).pluck().get(n)).toBeNull();
    const back = capsulesWaiting(ctx.handle, "s", now + 8 * DAY);
    expect(back).toHaveLength(1);
    expect(back[0]!.nodeId).toBe(n);
    const read = await readCapsule(ctx, "s", back[0]!.id);
    expect(read?.nodeId).toBe(n);
    expect(ctx.handle.sqlite.prepare(`SELECT COUNT(*) FROM nodes WHERE deleted_at IS NULL`).pluck().get()).toBe(1);
  });

  it("is let go if the memory is deleted meanwhile", () => {
    const n = mem("Soon gone");
    sealCapsule(ctx.handle, "s", { when: { day: capsuleAddDays(today(), 7) }, nodeId: n }, now);
    ctx.handle.sqlite.prepare(`UPDATE nodes SET deleted_at = ? WHERE id = ?`).run(new Date(now).toISOString(), n);
    expect(capsulesWaiting(ctx.handle, "s", now + 8 * DAY)).toEqual([]);
    expect(listCapsules(ctx.handle, "s", now)).toEqual([]);
  });

  it("cannot reach another brain's memory", () => {
    const other = mem("Theirs", "t");
    expect(sealCapsule(ctx.handle, "s", { when: { day: capsuleAddDays(today(), 7) }, nodeId: other }, now)).toEqual({ ok: false, refusal: "no-such-memory" });
  });
});

describe("brains stay apart", () => {
  it("nothing set down in one brain is seen, opened or thrown away from another, and deleting a brain removes it", async () => {
    const id = sealedId(seal("mine"));
    expect(listCapsules(ctx.handle, "t", now)).toEqual([]);
    expect(openCapsuleNow(ctx.handle, "t", id, now)).toBe(false);
    expect(throwCapsuleAway(ctx.handle, "t", id)).toBe(false);
    expect(await readCapsule(ctx, "t", id)).toBeNull();
    expect(moveCapsule(ctx.handle, "t", id, { day: capsuleAddDays(today(), 9) }, now)).toBeNull();
    // Account deletion and the legacy claim both walk these lists.
    expect(SPACE_SCOPED_TABLES).toContain("time_capsules");
    expect(LEGACY_CLAIM_TABLES).toContain("time_capsules");
  });
});

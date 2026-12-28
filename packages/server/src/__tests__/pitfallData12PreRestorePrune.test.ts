import { describe, it, expect, beforeEach, afterEach } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { prunePreRestoreCopies } from "../backup/retention.js";

/**
 * DATA-12 (pitfall audit, Area 2): every successful restore moves the
 * previous database aside as `<db>.pre-restore-<timestamp>` and nothing
 * ever deleted those copies — repeated restores/drills quietly fill
 * the data volume with full database copies until the disk fills.
 * Retention now prunes them (newest 2 groups kept, -wal/-shm siblings
 * counted as part of their group).
 */

let dir: string;
let dbPath: string;

function writeCopy(stamp: string, ageMs: number, withSiblings = false): string {
  const p = path.join(dir, `brain.db.pre-restore-${stamp}`);
  fs.writeFileSync(p, `copy-${stamp}`);
  if (withSiblings) {
    fs.writeFileSync(`${p}-wal`, "wal");
    fs.writeFileSync(`${p}-shm`, "shm");
  }
  const t = new Date(Date.now() - ageMs);
  fs.utimesSync(p, t, t);
  return p;
}

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "data12-"));
  dbPath = path.join(dir, "brain.db");
  fs.writeFileSync(dbPath, "live-db");
});
afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
});

describe("DATA-12 — pre-restore safety copies are pruned to the newest 2", () => {
  it("removes older copy groups (with their -wal/-shm siblings), keeps the live db and unrelated files", () => {
    const newest = writeCopy("2026-12-20T00-00-00-000Z", 1_000, true);
    const second = writeCopy("2026-12-19T00-00-00-000Z", 2_000);
    const third = writeCopy("2026-12-18T00-00-00-000Z", 3_000, true);
    const fourth = writeCopy("2026-12-17T00-00-00-000Z", 4_000);
    fs.writeFileSync(path.join(dir, "unrelated.txt"), "keep me");

    const removed = prunePreRestoreCopies(dbPath);

    expect(fs.existsSync(newest)).toBe(true);
    expect(fs.existsSync(`${newest}-wal`)).toBe(true);
    expect(fs.existsSync(second)).toBe(true);
    expect(fs.existsSync(third)).toBe(false);
    expect(fs.existsSync(`${third}-wal`)).toBe(false);
    expect(fs.existsSync(`${third}-shm`)).toBe(false);
    expect(fs.existsSync(fourth)).toBe(false);
    expect(fs.existsSync(dbPath)).toBe(true);
    expect(fs.existsSync(path.join(dir, "unrelated.txt"))).toBe(true);
    expect(removed).toContain(third);
    expect(removed).toContain(fourth);
  });

  it("keeps everything when at or under the keep count", () => {
    const only = writeCopy("2026-12-20T00-00-00-000Z", 1_000);
    expect(prunePreRestoreCopies(dbPath)).toEqual([]);
    expect(fs.existsSync(only)).toBe(true);
  });

  it("honors an explicit keep of 1", () => {
    const newest = writeCopy("2026-12-20T00-00-00-000Z", 1_000);
    const older = writeCopy("2026-12-19T00-00-00-000Z", 2_000);
    prunePreRestoreCopies(dbPath, 1);
    expect(fs.existsSync(newest)).toBe(true);
    expect(fs.existsSync(older)).toBe(false);
  });

  it("a missing directory is a no-op, not a crash", () => {
    expect(prunePreRestoreCopies(path.join(dir, "gone", "brain.db"))).toEqual([]);
  });
});

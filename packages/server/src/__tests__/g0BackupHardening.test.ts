/** Backup hardening — docs/specs/backup-hardening-2026-12-28.md. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

const fault = vi.hoisted(() => ({ on: null as null | ((from: string) => boolean) }));
vi.mock("node:fs", async (load) => {
  const real = await load<typeof import("node:fs")>();
  const renameSync = (from: string, to: string) => {
    if (fault.on?.(from)) throw new Error("simulated disk error");
    return real.renameSync(from, to);
  };
  return { ...real, default: { ...real, renameSync }, renameSync };
});

import { createDb, type DbHandle } from "../db/client.js";
import { InMemoryBackupStore } from "../backup/store.js";
import { runOffVolumeBackup } from "../backup/offvolume.js";
import { runRestore } from "../backup/restore.js";
import { startBackupScheduler } from "../backup/scheduler.js";
import { decideBackupRun } from "../backup/schedule.js";
import { pruneLocalSnapshots, runBackupAttempt } from "../backup/service.js";
import { backupAlert, notifyIfBackupsStopped } from "../backup/watch.js";
import { snapshotBeforeUpgrade } from "../backup/predeploy.js";

const key = Buffer.alloc(32, 7);
let dir: string;
let handle: DbHandle;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "harden-"));
  handle = createDb(path.join(dir, "brain.db"));
});
afterEach(() => {
  fault.on = null;
  handle.sqlite.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

function attempt(createdAt: string, state: string, outcome: string | null = null, id = createdAt): void {
  handle.sqlite
    .prepare(`INSERT INTO backup_attempts (id, created_at, state, offvolume_outcome) VALUES (?, ?, ?, ?)`)
    .run(id, createdAt, state, outcome);
}

describe("a failed restore keeps the database it was replacing", () => {
  for (const failing of ["target.db", "target.db-wal", "staging"]) {
    it(`when moving ${failing} fails`, async () => {
      const store = new InMemoryBackupStore();
      const made = await runOffVolumeBackup(handle, { dir: path.join(dir, "s"), store, key, enforceMustNonempty: false });
      expect(made.ok).toBe(true);
      const target = path.join(dir, "target.db");
      fs.writeFileSync(target, "original");
      fs.writeFileSync(`${target}-wal`, "recent writes");
      fault.on = (from) =>
        failing === "staging" ? from.includes(".restore-staging-") : from.endsWith(`${path.sep}${failing}`);
      const result = await runRestore({ store, key, targetDbPath: target, operator: "t", enforceMustNonempty: false });
      fault.on = null;
      expect(result.ok).toBe(false);
      expect(fs.readFileSync(target, "utf8")).toBe("original");
      expect(fs.readFileSync(`${target}-wal`, "utf8")).toBe("recent writes");
    });
  }
});

describe("retrying a failed nightly backup", () => {
  const slot = Date.parse("2026-12-28T08:30:00Z"); // 03:30 New York
  const at = (h: number) => new Date(slot + h * 3_600_000);
  const facts = (attempts: number, good: boolean) => ({ latestAttemptMs: slot, slot: { attempts, good } });

  it("retries after an hour, up to four attempts, never after a success", () => {
    expect(decideBackupRun(at(0.5), facts(1, false)).run).toBe(false);
    expect(decideBackupRun(at(1), facts(1, false)).run).toBe(true);
    expect(decideBackupRun(at(1), facts(4, false)).run).toBe(false);
    expect(decideBackupRun(at(5), facts(2, true)).run).toBe(false);
  });

  it("the scheduler reads success from the attempt record", async () => {
    const runs: string[] = [];
    const runPipeline = vi.fn(async (_h, o: { trigger: string }) => {
      runs.push(o.trigger);
      return { offVolume: "promoted" } as never;
    });
    attempt(new Date(slot).toISOString(), "failed");
    const s = startBackupScheduler({ handle, dir, now: () => at(2), runPipeline, log: () => {}, env: {} })!;
    await new Promise((r) => setTimeout(r, 20));
    s.stop();
    expect(runs).toEqual(["catch_up"]);
    attempt(at(2).toISOString(), "promoted", null, "ok");
    const again = startBackupScheduler({ handle, dir, now: () => at(4), runPipeline, log: () => {}, env: {} })!;
    await new Promise((r) => setTimeout(r, 20));
    again.stop();
    expect(runs).toEqual(["catch_up"]);
  });
});

describe("saying so when backups stop", () => {
  const now = new Date("2026-12-28T18:00:00Z");
  const ago = (h: number) => new Date(now.getTime() - h * 3_600_000).toISOString();

  it("is silent with no history or a recent success", () => {
    expect(backupAlert(handle, now)).toBeNull();
    attempt(ago(20), "promoted");
    attempt(ago(1), "failed");
    expect(backupAlert(handle, now)).toBeNull();
  });

  it("warns each owner once the last success is over 26 hours old", async () => {
    attempt(ago(40), "promoted");
    attempt(ago(10), "failed");
    attempt(ago(9), "verified_local"); // never left the machine
    expect(backupAlert(handle, now)).toContain("40 hours");
    const sent: string[] = [];
    await notifyIfBackupsStopped(handle, ["a", "b"], async (id) => {
      sent.push(id);
      if (id === "a") throw new Error("no linked chat");
    }, now);
    expect(sent).toEqual(["a", "b"]);
  });

  it("warns when nothing has ever succeeded", () => {
    attempt(ago(30), "failed");
    expect(backupAlert(handle, now)).not.toBeNull();
  });
});

describe("unfinished snapshot files", () => {
  it("removes a half-written one and keeps a complete database", () => {
    const made = runBackupAttempt(handle, { dir, enforceMustNonempty: false });
    expect(made.ok).toBe(true);
    handle.sqlite.prepare(`UPDATE backup_attempts SET state = 'created' WHERE id = ?`).run(made.attempt.id);
    attempt(new Date().toISOString(), "created", null, "cut-off");
    const partial = path.join(dir, "brain-backup-cut-off.db");
    fs.writeFileSync(partial, "half a database");
    pruneLocalSnapshots(handle, dir);
    expect(fs.existsSync(partial)).toBe(false);
    expect(fs.existsSync(path.join(dir, `brain-backup-${made.attempt.id}.db`))).toBe(true);
  });
});

describe("snapshot before an upgrade", () => {
  const take = (commit: string | undefined) => snapshotBeforeUpgrade(path.join(dir, "brain.db"), path.join(dir, "b"), commit);

  it("copies once per commit and keeps the newest two", async () => {
    const first = take("aaaaaaa")!;
    expect(fs.existsSync(first)).toBe(true);
    expect(take("aaaaaaa")).toBeNull(); // restart: not overwritten
    fs.utimesSync(first, new Date(0), new Date(0));
    take("bbbbbbb");
    take("ccccccc");
    expect(fs.readdirSync(path.join(dir, "b")).sort()).toEqual(["predeploy-bbbbbbb.db", "predeploy-ccccccc.db"]);
  });

  it("does nothing without a commit or a database, and never throws", () => {
    expect(take(undefined)).toBeNull();
    expect(snapshotBeforeUpgrade(path.join(dir, "none.db"), dir, "abc")).toBeNull();
    fs.writeFileSync(path.join(dir, "junk.db"), "not a database".repeat(200));
    expect(snapshotBeforeUpgrade(path.join(dir, "junk.db"), dir, "abc")).toBeNull();
  });
});

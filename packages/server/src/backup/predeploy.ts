/**
 * A copy of the database taken at boot, BEFORE any migration, the first
 * time each commit starts. Same volume: it guards against a bad upgrade,
 * not a lost disk. Never stops the server from booting.
 */
import * as fs from "node:fs";
import * as nodePath from "node:path";
import BetterSqlite3 from "better-sqlite3";
import * as sqliteVec from "sqlite-vec";

export const PREDEPLOY_KEPT = 2;

/** Returns the snapshot path when one was taken, else null. */
export function snapshotBeforeUpgrade(dbPath: string, dir: string, commit: string | undefined): string | null {
  try {
    const id = (commit ?? "").replace(/[^A-Za-z0-9]/g, "").slice(0, 12);
    if (!id || dbPath === ":memory:" || !fs.existsSync(dbPath)) return null;
    const file = nodePath.join(dir, `predeploy-${id}.db`);
    // Already there: a restart, or a crash loop that must not overwrite it.
    if (fs.existsSync(file)) return null;
    fs.mkdirSync(dir, { recursive: true });
    const size = (p: string): number => (fs.existsSync(p) ? fs.statSync(p).size : 0);
    const disk = fs.statfsSync(dir);
    if (disk.bavail * disk.bsize < (size(dbPath) + size(`${dbPath}-wal`)) * 1.5) {
      console.warn("[backup] not enough free disk for a pre-upgrade snapshot — skipped");
      return null;
    }
    const partial = `${file}.partial`;
    fs.rmSync(partial, { force: true });
    const db = new BetterSqlite3(dbPath);
    try {
      try {
        sqliteVec.load(db);
      } catch {
        // VACUUM copies the vector tables' storage either way.
      }
      db.exec(`VACUUM INTO '${partial.replace(/'/g, "''")}'`);
    } finally {
      db.close();
    }
    fs.renameSync(partial, file);
    fs.readdirSync(dir)
      .filter((n) => /^predeploy-[A-Za-z0-9]+\.db$/.test(n))
      .map((n) => nodePath.join(dir, n))
      .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)
      .slice(PREDEPLOY_KEPT)
      .forEach((old) => fs.rmSync(old, { force: true }));
    console.log(`[backup] pre-upgrade snapshot: ${file}`);
    return file;
  } catch (err) {
    console.warn("[backup] pre-upgrade snapshot failed (booting anyway):", err);
    return null;
  }
}

import type { DbHandle } from "../db/client.js";

/**
 * Persistent Telegram /link attempt guard.
 *
 * Attempts are keyed by Telegram's private chat id (the caller), not by the
 * requested brain name. This prevents one caller from bypassing the limit by
 * cycling through usernames, and avoids letting one caller lock another
 * person's brain. The row is shared by every server instance through SQLite.
 */
export const TELEGRAM_LINK_MAX_ATTEMPTS = 5;
export const TELEGRAM_LINK_WINDOW_MS = 15 * 60 * 1000;
export const TELEGRAM_LINK_LOCKOUT_MS = 30 * 60 * 1000;

interface AttemptRow {
  attempts: number;
  window_started_at_ms: number;
  blocked_until_ms: number | null;
}

export interface TelegramLinkAttemptResult {
  allowed: boolean;
  retryAfterMs: number;
}

export class TelegramLinkAttemptsRepo {
  constructor(private readonly handle: DbHandle) {}

  /**
   * Atomically reserve one authentication attempt before doing scrypt work.
   * The fifth attempt is allowed but starts the cooldown for subsequent tries.
   * A successful authentication clears the caller's row.
   */
  reserve(chatId: number, now = Date.now()): TelegramLinkAttemptResult {
    const reserve = this.handle.sqlite.transaction((): TelegramLinkAttemptResult => {
      // Keep the global abuse-control table bounded; even a caller who never
      // successfully links leaves no permanent record after one idle day.
      this.handle.sqlite.prepare(
        `DELETE FROM telegram_link_attempts WHERE updated_at_ms < ?`,
      ).run(now - 24 * 60 * 60 * 1000);
      const row = this.handle.sqlite
        .prepare(`SELECT attempts, window_started_at_ms, blocked_until_ms
                 FROM telegram_link_attempts WHERE chat_id = ?`)
        .get(chatId) as AttemptRow | undefined;

      if (row?.blocked_until_ms != null && row.blocked_until_ms > now) {
        return { allowed: false, retryAfterMs: row.blocked_until_ms - now };
      }

      const expired = !row || now - row.window_started_at_ms >= TELEGRAM_LINK_WINDOW_MS;
      const attempts = expired ? 1 : row.attempts + 1;
      const windowStartedAt = expired ? now : row.window_started_at_ms;
      const blockedUntil = attempts >= TELEGRAM_LINK_MAX_ATTEMPTS
        ? now + TELEGRAM_LINK_LOCKOUT_MS
        : null;

      this.handle.sqlite.prepare(`
        INSERT INTO telegram_link_attempts
          (chat_id, attempts, window_started_at_ms, blocked_until_ms, updated_at_ms)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(chat_id) DO UPDATE SET
          attempts = excluded.attempts,
          window_started_at_ms = excluded.window_started_at_ms,
          blocked_until_ms = excluded.blocked_until_ms,
          updated_at_ms = excluded.updated_at_ms
      `).run(chatId, attempts, windowStartedAt, blockedUntil, now);

      return { allowed: true, retryAfterMs: 0 };
    });
    return reserve();
  }

  /** Clear the caller's history only after authentication succeeds. */
  clear(chatId: number): void {
    this.handle.sqlite.prepare(`DELETE FROM telegram_link_attempts WHERE chat_id = ?`).run(chatId);
  }
}

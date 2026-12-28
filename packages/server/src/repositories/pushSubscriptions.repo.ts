import type { DbHandle } from "../db/client.js";
import { DEFAULT_SPACE } from "../db/schema.js";
import { validatePushEndpointUrl } from "../push/endpoint.js";

/**
 * Web-push subscriptions (Immersion Round 3, CL3). One row per browser
 * PushSubscription endpoint; the endpoint is globally UNIQUE. A space may
 * refresh its own keys, but another space cannot claim or overwrite it.
 * This repo owns all SQL for the table (repo convention).
 */
export interface PushSubscriptionRow {
  id: number;
  spaceId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  userAgent: string | null;
  createdAt: string;
}

interface RawRow {
  id: number;
  space_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  user_agent: string | null;
  created_at: string;
}

function toRow(r: RawRow): PushSubscriptionRow {
  return {
    id: r.id,
    spaceId: r.space_id,
    endpoint: r.endpoint,
    p256dh: r.p256dh,
    auth: r.auth,
    userAgent: r.user_agent,
    createdAt: r.created_at,
  };
}

export class PushEndpointOwnershipError extends Error {
  constructor() {
    super("Push endpoint is already registered to another space");
    this.name = "PushEndpointOwnershipError";
  }
}

export class PushSubscriptionsRepo {
  constructor(
    private readonly h: DbHandle,
    private readonly spaceId: string = DEFAULT_SPACE,
  ) {}

  /** Insert a subscription, or refresh keys only when this space owns it. */
  upsert(input: { endpoint: string; p256dh: string; auth: string; userAgent?: string | null }): PushSubscriptionRow {
    validatePushEndpointUrl(input.endpoint);
    return this.h.sqlite.transaction(() => {
      this.h.sqlite
        .prepare(
          `INSERT INTO push_subscriptions (space_id, endpoint, p256dh, auth, user_agent)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(endpoint) DO UPDATE SET
             p256dh = excluded.p256dh,
             auth = excluded.auth,
             user_agent = excluded.user_agent
           WHERE push_subscriptions.space_id = excluded.space_id`,
        )
        .run(this.spaceId, input.endpoint, input.p256dh, input.auth, input.userAgent ?? null);
      const row = this.h.sqlite
        .prepare(`SELECT * FROM push_subscriptions WHERE endpoint = ?`)
        .get(input.endpoint) as RawRow | undefined;
      if (!row) throw new Error("Push subscription insert did not produce a row");
      if (row.space_id !== this.spaceId) throw new PushEndpointOwnershipError();
      return toRow(row);
    })();
  }

  /** All subscriptions belonging to this space. */
  listForSpace(): PushSubscriptionRow[] {
    return (
      this.h.sqlite
        .prepare(`SELECT * FROM push_subscriptions WHERE space_id = ? ORDER BY id ASC`)
        .all(this.spaceId) as RawRow[]
    ).map(toRow);
  }

  /** Delete only this space's row; an endpoint may have been reassigned since it was read. */
  deleteByEndpoint(endpoint: string): boolean {
    const res = this.h.sqlite
      .prepare(`DELETE FROM push_subscriptions WHERE endpoint = ? AND space_id = ?`)
      .run(endpoint, this.spaceId);
    return res.changes > 0;
  }
}

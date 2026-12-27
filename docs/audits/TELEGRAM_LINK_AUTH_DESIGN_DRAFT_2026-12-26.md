# Telegram linking security — design draft

**Status:** Draft for owner review. Not approved for implementation.
**Related findings:** SB-011 (bearer credential/session model), SB-027 (Telegram link throttling), SB-028 (reusable passcode exposure).
**Scope:** Replace the Telegram `/link <name> <passcode>` flow without changing existing web login or stranding already-linked chats.

## Problem

The current Telegram command sends the same reusable passcode used for web login through Telegram chat. The bot asks the user to delete the message afterward, but deletion cannot guarantee removal from notifications, synchronized devices, exports, or backups. The Telegram webhook also authenticates by calling `SpacesRepo.authOrCreate()` directly; the HTTP auth route's dedicated 10/minute limiter does not protect this path. The webhook's generic per-IP limiter is not a per-user authentication control.

## Proposed user flow

1. User signs into the web app normally.
2. In Settings → Connections → Telegram, user requests a linking code for their currently authenticated brain.
3. Server generates a cryptographically random, one-time code (at least 128 bits of entropy), displays it once, and stores only a cryptographic hash.
4. User sends `/link <one-time-code>` to the Telegram bot in a private chat.
5. Server atomically consumes the code only if it exists, is unused, unexpired, and belongs to an active brain; then it links that Telegram private chat to the brain.
6. Bot confirms the brain display name only. It never echoes the code or passcode.
7. User can revoke individual Telegram links from Settings; unlinking in Telegram continues to work.

The reusable web passcode is never sent to Telegram. Existing linked chats remain linked during rollout; this design does not invalidate current sessions or space IDs.

## Proposed persistence

A new table (names provisional):

- `telegram_link_tokens`: `id`, `space_id`, `token_hash` (unique), `created_at`, `expires_at`, `consumed_at`, `created_by_session` (if a session identifier is introduced).
- Optional audit fields must not contain the raw token.
- Expiry target: 5 minutes; one active token per space at a time (or explicitly cap a small number of concurrent codes).
- Consume in a single SQLite transaction with a conditional update so two simultaneous webhook deliveries cannot both use the same token.
- Store the hash only; never persist the raw token in logs, audit rows, telemetry, or bot replies.

The exact schema and migration must be reviewed against the repository's migration conventions and the current single-instance Railway/Fly deployment topology before implementation.

## Abuse controls

- Permit linking only from private Telegram chats unless the owner explicitly chooses group linking.
- Add durable attempt accounting with a bounded rolling window and backoff. Prefer the Telegram sender's stable user ID, with chat ID as an additional boundary; do not rely only on the webhook's shared source IP.
- Rate-limit token issuance per brain/session as well as token redemption per Telegram user/chat.
- Avoid locking a brain or invalidating a token globally after a few failures: an attacker must not be able to deny the owner access by guessing or intentionally burning a code.
- Use generic failure text that does not reveal whether a brain name, token, or account exists.
- Retain attempt records only as long as needed for the abuse window, with bounded cleanup and no raw credentials.

## Compatibility and rollout

- Do not change `/api/space/auth` or existing web login in this phase.
- Do not rotate existing `space.id` bearer credentials as part of Telegram-link work.
- Keep already-linked Telegram chats functioning while the new flow is introduced.
- Decide whether the old `/link <name> <passcode>` command is immediately disabled or temporarily supported with a deprecation window. Security recommendation: disable reusable-passcode linking once the one-time-code UI is live; do not silently keep the old path as a fallback.
- Add a clear in-app migration notice and help text before disabling the old command.
- A future independent session-token design for web/PWA clients remains SB-011 and must be planned separately.

## Required tests and acceptance

- A valid code links exactly one private chat to exactly one space.
- Expired, consumed, malformed, unknown, and cross-space codes all fail with the same user-facing response.
- Concurrent redemptions of one code result in exactly one successful link.
- Raw code never appears in DB, logs, audit rows, or bot response.
- Reusable passcodes are not accepted by the new Telegram command.
- Attempt limits persist across process restart and behave correctly with two application instances sharing the database.
- Rate limits cannot be used to lock another user's brain or invalidate their valid token.
- A group chat cannot link unless group linking is explicitly approved.
- Existing linked chats remain linked through migration.
- Add migration rollback/restore evidence and test the actual deployed SQLite version before rollout.

## Decisions required before implementation

1. Approve the one-time web-generated code flow and its 5-minute expiry.
2. Confirm private-chat-only linking.
3. Choose whether legacy passcode linking is disabled immediately or after a short announced migration window.
4. Confirm the persistence/lease design against the actual production hosting and database topology.

No schema, auth behavior, production secret, or existing Telegram link was changed while drafting this proposal.

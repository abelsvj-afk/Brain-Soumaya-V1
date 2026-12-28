# Deployment

## Deploy checklist (current — read this first)

The app is hosted on **Railway**. Merging to `main` IS the deploy: Railway builds the
`Dockerfile` and ships it with no further step.

Because the merge itself ships, the checks below run **before** the
merge. Nothing in the repo can stop Railway's deploy after a merge
lands — this checklist is where a deploy can honestly be refused.

1. **Run the G0 deploy gate — a REFUSED verdict stops the deploy.**
   The gate (spec §10: *deploy refuses without a current
   latest-good*) verifies, against the live production app, that a
   current latest-good off-volume backup exists — the off-volume
   index reads cleanly, names the same latest-good as the app's
   record, and is no older than 24h — and then takes a **fresh
   pre-deploy backup** (trigger `pre_deploy`) and verifies it
   promoted and became the index's latest-good. Any failed condition
   is named, and the deploy does not proceed:

   ```bash
   DEPLOY_GATE_SPACE_ID=<owner space id> \
     npx tsx packages/server/src/backup/deploy-gate-cli.ts
   # exit 0 = PASS (deploy may proceed) · 1 = REFUSED (named conditions) · 2 = config error
   ```

   The space id is the operator's own credential (the backup routes
   are owner-gated); it comes from the environment only and is never
   committed or printed.
2. **The preserved manual safeguard (§10) still applies** — the
   automatic system supplements it, never replaces it. Its home is
   the V1 §18.4 deploy checklist (`docs/specs/v1-implementation-ask-2026-10-23.md`,
   `docs/specs/v1-implementation-gates-checklist.md`): a fresh
   export taken, a brain.db backup copy in hand, and the owner's
   downgrade acknowledgment made explicitly (downgrading past a
   release makes newer-format data invisible — not lost — until a
   current build returns; proceeding means accepting that).
3. **Merge to `main`.** Then verify the new release actually came up:
   the Railway deployment succeeded and `GET /api/health` returns ok —
   a deploy that leaves the service stopped is not done.
4. **G0-AC-15 revalidation:** any material change to schema,
   storage, or hosting re-opens the backup drill requirement — the
   restore drill (per the G0 Backup Restore Runbook,
   `docs/G0_BACKUP_RESTORE_RUNBOOK.md` — added by the B4 restore
   increment, PR #158) must be re-run end to end and recorded before
   backups are treated as proven again, and this checklist re-read
   against the change.

## How this app ships

- Railway builds the root `Dockerfile` (web build + server) from `main`.
- SQLite lives on a persistent volume that must be mounted at `/data`.
- Secrets and settings are Railway service variables. `.env.example` lists the names.
- A successful deploy shows on the commit in GitHub, and the app answers at `https://soumaya-production.up.railway.app`.

## Verifying a deploy locally (optional, for a developer)

You can prove the server boots against a database shaped like the production
volume:

```bash
DB_PATH=/path/to/old.db EMBED_PROVIDER=hash PORT=8099 \
  npx tsx packages/server/src/index.ts
curl localhost:8099/api/health   # -> {"ok":true,...}
```

`npm test` also includes `migration.test.ts`, which opens a pre-existing
(space_id-less) database and asserts it upgrades in place without crashing.

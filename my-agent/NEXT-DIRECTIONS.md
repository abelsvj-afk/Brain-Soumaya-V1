# Next Directions — Soumaya Daily Digest

Everything in v0 is live once the first run passes grading. What comes next, in order:

---

## v1 — Real delivery

**What:** Send the digest to an inbox instead of just writing a file.

**Why deferred:** No delivery integration exists in the app today; v0 proves the content quality first.

**How:** Gmail MCP connector is already available in this session. Wire it after a successful v0 run:
1. Ensure Gmail connector is authorized (claude.ai → connector settings)
2. Add `mcp_servers` to `agent.json` pointing at the Gmail MCP server
3. Add a `vault_ids` entry with the Gmail OAuth token
4. Update the system prompt: after saving the .md file, also call the Gmail send tool
5. Bump agent version via `POST /v1/agents/{id}` with `version` field for concurrency safety

Alternatively: Slack incoming webhook (no MCP needed — just a POST to a webhook URL stored in the vault as an environment variable `SLACK_WEBHOOK_URL`).

**Reason deferred:** Credential not on hand at v0 build time (option: needs a picked channel).

---

## v1b — Lock the schedule

**What:** Confirm exact run time and IANA timezone, then enable the 🗓️ deployment.

**How:**
1. Confirm: what time in what timezone? (e.g. `America/Montreal`, `Europe/Paris`, `UTC`)
2. Update `deployment.json` → `schedule.expression` and `schedule.timezone`
3. Run `launch.sh --phase=deploy` to create the deployment
4. Read back `upcoming_runs_at` to confirm the cron fires when expected
5. Trigger one explicit manual run (`POST /v1/deployments/{id}/run`) before trusting the cron

---

## v2 — Memory store

**What:** Let the agent remember yesterday's themes so the digest says "this continues a thread from 3 days ago" rather than resetting context each morning.

**How:**
- Add a `resources` block to the session with `type: memory_store`; create a CMA memory store first
- Update the system prompt: at the start of each run, read the last 3 days' theme summaries from memory; at the end, append today's themes
- Bump agent version

**Reason deferred:** Memory store adds setup complexity that isn't needed to prove content quality in v0.

---

## v2b — Cross-check with in-app Captain's Log

**What:** Compare the agent's digest with the app's own 2–3 sentence Captain's Log to surface differences and avoid contradicting it.

**How:** Already calling `/api/maintenance/daily-log` — just surface discrepancies explicitly in the Emerging Themes section. May need a prompt tweak, not a new tool.

---

## v3 — Curation Librarian (separate agent)

**What:** A second Claude Managed Agent that reviews Soumaya's merge/prune/harmonization candidates and proposes which to approve — adding a safety-checked second opinion before destructive graph edits.

**How:**
- Separate agent (new `agent.json`, new session per review cycle)
- Calls `/api/maintenance/logs` to find pending candidates
- Outputs a structured recommendation file
- Phase 1: drafts-only (you approve); Phase 2: wire `POST /api/maintenance/complete-job` as a gated action with `always_ask` permission

**Reason deferred:** This is a different job from the digest; scope it cleanly as its own v0 once the digest is stable.

---

## Evals

Re-run `evals/run-evals.sh` before promoting any new agent version to the deployment.

Today's verified output lives in `evals/case-01/expected.md` — that's the regression baseline.

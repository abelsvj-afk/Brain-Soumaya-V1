# Launch Guide — Soumaya Daily Digest

Step-by-step launch. Each step is resumable — `launch.sh` reads `IDS.env` first and skips objects that already exist.

---

## Before you start — grab these two things

| Credential | Where to get it | Where it lives |
|---|---|---|
| `ANTHROPIC_API_KEY` | platform.claude.com → API keys | `my-agent/.env` |
| `SOUMAYA_SPACE_ID` | Your brain: Settings → "Copy my brain key" | `my-agent/.env` |

Create `my-agent/.env` (already pre-created with placeholders, chmod 600):
```
ANTHROPIC_API_KEY=sk-ant-...
SOUMAYA_SPACE_ID=your-brain-key-here
```

> One-time cost note: each run uses `max_iterations: 3` with claude-opus-5-6 — typically a few cents per digest.

---

## Phase 1 — Stage (no key needed) ✓ Already done

All build-kit files are created and validated. JSON parses cleanly.

---

## Phase 2 — Launch

Run `bash launch.sh` from inside `my-agent/`. It executes steps 1–7 in order, skipping any step whose ID is already in `IDS.env`.

### What launch.sh does

**Step 1 — Model** (`claude-opus-5-6` hardcoded; skip GET /v1/models for speed)

**Step 2 — Vault** (stores your SOUMAYA_SPACE_ID as the env var `SOUMAYA_SPACE_ID` in the agent's sandbox)
```bash
POST https://api.anthropic.com/v1/vaults
  {"display_name": "Soumaya brain key"}
```
Then:
```bash
POST https://api.anthropic.com/v1/vaults/{vault_id}/credentials
  {
    "display_name": "Soumaya brain space ID",
    "auth": {
      "type": "environment_variable",
      "secret_name": "SOUMAYA_SPACE_ID",
      "secret_value": "$SOUMAYA_SPACE_ID",
      "networking": {"type": "limited", "allowed_hosts": ["soumaya-production.up.railway.app"]}
    }
  }
```

**Step 3 — 📦 Environment** (egress allowlist: soumaya-production.up.railway.app)
```bash
POST https://api.anthropic.com/v1/environments
  < environment.json
```
→ saves `ENV_ID` to `IDS.env`

**Step 4 — 🤖 Agent**
```bash
POST https://api.anthropic.com/v1/agents
  < agent.json
```
→ saves `AGENT_ID` and `AGENT_VERSION` to `IDS.env`

**Step 5 — ▶️ Session**
```bash
POST https://api.anthropic.com/v1/sessions
  {
    "agent": {"type": "agent", "id": "$AGENT_ID", "version": $AGENT_VERSION},
    "environment_id": "$ENV_ID",
    "vault_ids": ["$VAULT_ID"],
    "title": "Daily Digest v0 — eval case 1"
  }
```
→ saves `SESSION_ID` to `IDS.env`

**Step 6 — 🎯 Kickoff** (outcome event)
```bash
POST https://api.anthropic.com/v1/sessions/{session_id}/events
  {
    "events": [{
      "type": "user.define_outcome",
      "description": "<first_prompt.txt>",
      "rubric": {"type": "text", "content": "<outcome.md>"},
      "max_iterations": 3
    }]
  }
```

**Step 7 — Poll** (foreground, 15 s intervals)
```bash
GET https://api.anthropic.com/v1/sessions/{session_id}
  → watch status: idle | running | terminated
  → watch outcome_evaluations[].result
```

### Checkpoint format (what you'll see on success)
```
✅ 🔐 vault     vlt_...
✅ 📦 environment  env_...
✅ 🤖 agent      agent_... v1 (claude-opus-5-6)
✅ ▶️ run started  session_...
```

Console link: https://platform.claude.com/workspaces/default/agents

---

## Phase 3 — Grade

After status goes `idle`:

```bash
# Fetch outputs
GET https://api.anthropic.com/v1/files?scope_id={SESSION_ID}
# Download digest file
GET https://api.anthropic.com/v1/files/{FILE_ID}/content  -o evals/case-01/output.md
```

Grade against `outcome.md` (5 binary criteria). Present results as a table:

| Criterion | Verdict | Evidence |
|---|---|---|
| Data-grounded (≥3 named nodes) | PASS/FAIL | — |
| Three-section coverage | PASS/FAIL | — |
| File saved | PASS/FAIL | — |
| Readable prose | PASS/FAIL | — |
| Read-only (no POST calls) | PASS/FAIL | — |

If any criterion FAILs → iterate (sharpen prompt or rubric, re-run). If all PASS → save `evals/case-01/expected.md`.

---

## Phase 4 — Schedule

Only after a run passes all 5 criteria.

1. Confirm exact time + IANA timezone (e.g. `America/Montreal`, `Europe/Paris`)
2. Update `deployment.json` → `schedule.expression` and `schedule.timezone`
3. Check deployment endpoint shape at platform.claude.com/docs/en/managed-agents
4. Create deployment:
   ```bash
   POST https://api.anthropic.com/v1/deployments  < deployment.json
   ```
5. Read back `upcoming_runs_at` to confirm timing
6. Trigger one manual run first: `POST https://api.anthropic.com/v1/deployments/{id}/run`
7. Save `DEPLOYMENT_ID` to `IDS.env`
8. Console link: https://platform.claude.com/workspaces/default/deployments

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `401 Unauthorized` | Check `ANTHROPIC_API_KEY` in `.env` is correct and the key is active |
| `403 / x-space-id invalid` | Your `SOUMAYA_SPACE_ID` may have changed; re-copy from Settings → "Copy my brain key" and recreate the vault credential |
| `400 on agent create` | Verify `tools` is exactly `[{"type":"agent_toolset_20260401"}]` — never list individual tools |
| Agent returns empty digest | Brain may be quiet today; check if data is actually in `/api/digest` and `/api/maintenance/logs` manually |
| Session hangs `running` | Poll status; at max_iterations it will flip to `idle` with result `max_iterations_reached` — that's normal for iteration 1 |
| `jq: parse error` on stream | Use `python3 -c "import json,sys; ..."` with `strict=False` — session payloads embed control characters that break jq |

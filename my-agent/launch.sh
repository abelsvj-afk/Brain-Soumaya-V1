#!/usr/bin/env bash
# Soumaya Daily Digest — resumable launch script
# Run from inside my-agent/: bash launch.sh
# Requires: .env populated with ANTHROPIC_API_KEY and SOUMAYA_SPACE_ID

set -euo pipefail
cd "$(dirname "$0")"

# ── credentials ──────────────────────────────────────────────────────────────
if [[ ! -f .env ]]; then
  echo "ERROR: .env not found. Create it with ANTHROPIC_API_KEY and SOUMAYA_SPACE_ID."
  exit 1
fi
set -a && source .env && set +a
source IDS.env 2>/dev/null || true

: "${ANTHROPIC_API_KEY:?ANTHROPIC_API_KEY is not set in .env}"
: "${SOUMAYA_SPACE_ID:?SOUMAYA_SPACE_ID is not set in .env}"

BASE="https://api.anthropic.com/v1"
H=(-H "x-api-key: $ANTHROPIC_API_KEY"
   -H "anthropic-version: 2026-10-21"
   -H "anthropic-beta: managed-agents-2026-04-01"
   -H "content-type: application/json")

# ── helpers ───────────────────────────────────────────────────────────────────
json_field() {
  python3 -I -c "import json,sys; print(json.loads(sys.stdin.read(), strict=False)['$1'])"
}
json_int_field() {
  python3 -I -c "import json,sys; print(int(json.loads(sys.stdin.read(), strict=False)['$1']))"
}
save_id() {
  local key="$1" val="$2"
  if grep -q "^$key=" IDS.env 2>/dev/null; then
    sed -i "s|^$key=.*|$key=$val|" IDS.env
  else
    echo "$key=$val" >> IDS.env
  fi
  export "$key=$val"
}

echo ""
echo "══════════════════════════════════════════════"
echo "  Soumaya Daily Digest — Launch"
echo "══════════════════════════════════════════════"
echo ""

# ── step 2: vault ─────────────────────────────────────────────────────────────
if [[ -z "${VAULT_ID:-}" ]]; then
  echo "→ Creating vault..."
  RESP=$(curl -s -X POST "$BASE/vaults" "${H[@]}" \
    -d '{"display_name": "Soumaya brain key"}')
  VAULT_ID=$(echo "$RESP" | json_field id)
  save_id VAULT_ID "$VAULT_ID"
  echo "  ✅ 🔐 vault  $VAULT_ID"

  echo "→ Adding SOUMAYA_SPACE_ID credential to vault..."
  CRED_BODY=$(python3 -I -c "
import json
print(json.dumps({
  'display_name': 'Soumaya brain space ID',
  'auth': {
    'type': 'environment_variable',
    'secret_name': 'SOUMAYA_SPACE_ID',
    'secret_value': '$SOUMAYA_SPACE_ID',
    'networking': {'type': 'limited', 'allowed_hosts': ['soumaya-production.up.railway.app']}
  }
}))
")
  curl -s -X POST "$BASE/vaults/$VAULT_ID/credentials" "${H[@]}" -d "$CRED_BODY" > /dev/null
  echo "  ✅ credential stored (write-only, never echoed)"
else
  echo "  ⏭  vault already exists: $VAULT_ID"
fi

# ── step 3: environment ───────────────────────────────────────────────────────
if [[ -z "${ENV_ID:-}" ]]; then
  echo "→ Creating 📦 environment..."
  RESP=$(curl -s -X POST "$BASE/environments" "${H[@]}" -d @environment.json)
  ENV_ID=$(echo "$RESP" | json_field id)
  save_id ENV_ID "$ENV_ID"
  echo "  ✅ 📦 environment  $ENV_ID"
else
  echo "  ⏭  environment already exists: $ENV_ID"
fi

# ── step 4: agent ─────────────────────────────────────────────────────────────
if [[ -z "${AGENT_ID:-}" ]]; then
  echo "→ Creating 🤖 agent..."
  RESP=$(curl -s -X POST "$BASE/agents" "${H[@]}" -d @agent.json)
  AGENT_ID=$(echo "$RESP" | json_field id)
  AGENT_VERSION=$(echo "$RESP" | json_int_field version)
  save_id AGENT_ID "$AGENT_ID"
  save_id AGENT_VERSION "$AGENT_VERSION"
  echo "  ✅ 🤖 agent  $AGENT_ID  v$AGENT_VERSION  (claude-opus-5-6)"
else
  echo "  ⏭  agent already exists: $AGENT_ID v${AGENT_VERSION:-?}"
fi

# ── step 5: session ───────────────────────────────────────────────────────────
if [[ -z "${SESSION_ID:-}" ]]; then
  echo "→ Creating ▶️ session..."
  SESSION_BODY=$(python3 -I -c "
import json
print(json.dumps({
  'agent': {'type': 'agent', 'id': '$AGENT_ID', 'version': int('$AGENT_VERSION')},
  'environment_id': '$ENV_ID',
  'vault_ids': ['$VAULT_ID'],
  'title': 'Daily Digest v0 — eval case 1'
}))
")
  RESP=$(curl -s -X POST "$BASE/sessions" "${H[@]}" -d "$SESSION_BODY")
  SESSION_ID=$(echo "$RESP" | json_field id)
  save_id SESSION_ID "$SESSION_ID"
  echo "  ✅ ▶️ run started  $SESSION_ID"
else
  echo "  ⏭  session already exists: $SESSION_ID"
fi

# ── step 6: kickoff ───────────────────────────────────────────────────────────
echo "→ Sending kickoff (outcome event)..."
KICKOFF_BODY=$(python3 -I -c "
import json
task = open('first_prompt.txt').read()
rubric = open('outcome.md').read()
print(json.dumps({'events': [{'type': 'user.define_outcome', 'description': task, 'rubric': {'type': 'text', 'content': rubric}, 'max_iterations': 3}]}))
")
curl -s -X POST "$BASE/sessions/$SESSION_ID/events" "${H[@]}" -d "$KICKOFF_BODY" > /dev/null
echo "  ✅ 🎯 outcome event sent"

echo ""
echo "══════════════════════════════════════════════"
echo "  Run started — polling (every 15s)…"
echo "  Console: https://platform.claude.com/workspaces/default/agents"
echo "══════════════════════════════════════════════"
echo ""

# ── step 7: poll ──────────────────────────────────────────────────────────────
for i in $(seq 1 60); do
  SDATA=$(curl -s "$BASE/sessions/$SESSION_ID" "${H[@]}")
  STATUS=$(echo "$SDATA" | python3 -I -c "import json,sys; print(json.loads(sys.stdin.read(), strict=False).get('status',''))")
  VERDICT=$(echo "$SDATA" | python3 -I -c "
import json,sys
d=json.loads(sys.stdin.read(), strict=False)
evals=d.get('outcome_evaluations',[])
print(evals[-1].get('result','—') if evals else '—')
")
  echo "  [$i] status=$STATUS  verdict=$VERDICT"
  if [[ "$STATUS" == "idle" || "$STATUS" == "terminated" ]]; then
    break
  fi
  sleep 15
done

echo ""
echo "══════════════════════════════════════════════"
echo "  Run complete — fetching outputs"
echo "══════════════════════════════════════════════"

# ── fetch outputs ─────────────────────────────────────────────────────────────
sleep 5  # files can appear a few seconds after idle
FILES=$(curl -s "$BASE/files?scope_id=$SESSION_ID" "${H[@]}")
FILE_COUNT=$(echo "$FILES" | python3 -I -c "import json,sys; print(len(json.loads(sys.stdin.read(), strict=False).get('files',[])))")
echo "  Files found: $FILE_COUNT"

if [[ "$FILE_COUNT" -gt 0 ]]; then
  echo "$FILES" | python3 -I -c "
import json, sys, subprocess
files = json.loads(sys.stdin.read(), strict=False).get('files', [])
for f in files:
    print(f'  Downloading {f[\"id\"]} → evals/case-01/output.md')
"
  FID=$(echo "$FILES" | python3 -I -c "import json,sys; files=json.loads(sys.stdin.read(), strict=False).get('files',[]); print(files[0]['id'] if files else 'none')")
  curl -s "$BASE/files/$FID/content" \
    -H "x-api-key: $ANTHROPIC_API_KEY" \
    -H "anthropic-version: 2026-10-21" \
    -H "anthropic-beta: managed-agents-2026-04-01" \
    -o "evals/case-01/output.md"
  echo "  ✅ Output saved to evals/case-01/output.md"
  echo ""
  echo "  ── Digest preview (first 20 lines) ─────────────────"
  head -20 evals/case-01/output.md
  echo "  ────────────────────────────────────────────────────"
else
  echo "  ⚠ No output files yet — the run may still be writing. Re-run:"
  echo "    curl -s '$BASE/files?scope_id=$SESSION_ID' -H 'x-api-key: ...' ..."
fi

echo ""
echo "  Grade against outcome.md (see LAUNCH.md Phase 3)."
echo "  If all 5 pass: cp evals/case-01/output.md evals/case-01/expected.md"
echo "  Then confirm schedule time/timezone for Phase 4 (deployment)."

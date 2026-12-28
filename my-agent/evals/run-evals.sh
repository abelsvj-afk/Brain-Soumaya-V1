#!/usr/bin/env bash
# Run all eval cases against the pinned agent version.
# Usage: bash evals/run-evals.sh
# Requires: ANTHROPIC_API_KEY and IDS.env populated from launch.sh

set -euo pipefail
cd "$(dirname "$0")/.."

set -a && source .env && set +a
source IDS.env

BASE="https://api.anthropic.com/v1"
HEADERS=(
  -H "x-api-key: $ANTHROPIC_API_KEY"
  -H "anthropic-version: 2026-10-21"
  -H "anthropic-beta: managed-agents-2026-04-01"
  -H "content-type: application/json"
)

TASK=$(cat first_prompt.txt)
RUBRIC=$(cat outcome.md)
RESULTS_FILE="evals/results-$(date +%Y%m%d).json"
echo "[]" > "$RESULTS_FILE"

for case_dir in evals/case-*/; do
  case_name=$(basename "$case_dir")
  echo "▶ Running $case_name..."

  # Create session pinned to current agent version
  SESSION=$(curl -s -X POST "$BASE/sessions" "${HEADERS[@]}" \
    -d "$(python3 -I -c "
import json, sys
print(json.dumps({
  'agent': {'type': 'agent', 'id': '$AGENT_ID', 'version': int('$AGENT_VERSION')},
  'environment_id': '$ENV_ID',
  'vault_ids': ['$VAULT_ID'],
  'title': 'eval-$case_name'
}))
")")
  SID=$(python3 -I -c "import json,sys; print(json.loads('$SESSION', strict=False)['id'])")
  echo "  Session: $SID"

  # Kick off with outcome
  curl -s -X POST "$BASE/sessions/$SID/events" "${HEADERS[@]}" \
    -d "$(python3 -I -c "
import json, sys
task = open('first_prompt.txt').read()
rubric = open('outcome.md').read()
print(json.dumps({'events': [{'type': 'user.define_outcome', 'description': task, 'rubric': {'type': 'text', 'content': rubric}, 'max_iterations': 3}]}))
")" > /dev/null

  # Poll until idle
  for i in $(seq 1 40); do
    sleep 15
    STATUS=$(curl -s "$BASE/sessions/$SID" "${HEADERS[@]}" | \
      python3 -I -c "import json,sys; print(json.loads(sys.stdin.read(), strict=False).get('status',''))")
    echo "  [$i] $STATUS"
    [[ "$STATUS" == "idle" || "$STATUS" == "terminated" ]] && break
  done

  # Fetch output and verdict
  FILES=$(curl -s "$BASE/files?scope_id=$SID" "${HEADERS[@]}")
  FID=$(python3 -I -c "import json,sys; files=json.loads(sys.stdin.read(), strict=False).get('files',[]); print(files[0]['id'] if files else 'none')" <<< "$FILES")
  if [[ "$FID" != "none" ]]; then
    curl -s "$BASE/files/$FID/content" "${HEADERS[@]}" -o "$case_dir/output-$(date +%Y%m%d).md"
    echo "  Output saved to $case_dir/output-$(date +%Y%m%d).md"
  fi

  SESSION_DATA=$(curl -s "$BASE/sessions/$SID" "${HEADERS[@]}")
  python3 -I -c "
import json, sys
d = json.loads(sys.stdin.read(), strict=False)
evals = d.get('outcome_evaluations', [{}])
result = evals[-1].get('result', 'unknown') if evals else 'unknown'
print(f'  Verdict: {result}')
" <<< "$SESSION_DATA"

  echo "  ✓ $case_name done"
done

echo ""
echo "All eval cases complete. Results: $RESULTS_FILE"

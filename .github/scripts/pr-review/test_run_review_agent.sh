#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RUN="$SCRIPT_DIR/run-review-agent.sh"
FAILS=0

fail() {
  echo "FAIL: $1" >&2
  FAILS=$((FAILS + 1))
}

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/bin"

cat > "$TMP/bin/cursor-agent" <<'STUB'
#!/bin/bash
{
  env | sort
  echo "ARGS=$*"
} > "__ENV_LOG__"
echo 'Thinking...'
echo '{"summary":"ok","findings":[{"file":"a.py","line":1,"severity":"low","title":"t","description":"d"}]}'
STUB
chmod +x "$TMP/bin/cursor-agent"

echo "review prompt" > "$TMP/prompt.md"
export PATH="$TMP/bin:$PATH"
STUB_ENV_LOG="$TMP/env.log"
sed -i.bak "s|__ENV_LOG__|$STUB_ENV_LOG|" "$TMP/bin/cursor-agent"
export GITHUB_OUTPUT="$TMP/output"
export GH_TOKEN="secret-gh" GITHUB_TOKEN="secret-github" GH_ENTERPRISE_TOKEN="secret-ent"
export ACTIONS_ID_TOKEN_REQUEST_TOKEN="secret-oidc" ACTIONS_ID_TOKEN_REQUEST_URL="https://oidc.example"
export ACTIONS_RUNTIME_TOKEN="secret-runtime" SOME_OTHER_SECRET="secret-other"
export CURSOR_API_KEY="cursor-key"
export REVIEW_CONTEXT="ctx"
: > "$GITHUB_OUTPUT"

bash "$RUN" --prompt "$TMP/prompt.md" --model m --raw-output "$TMP/raw.txt" \
  --result "$TMP/result.json" --timeout 30 >/dev/null

for leaked in GH_TOKEN GITHUB_TOKEN GH_ENTERPRISE_TOKEN ACTIONS_ID_TOKEN_REQUEST_TOKEN \
  ACTIONS_ID_TOKEN_REQUEST_URL ACTIONS_RUNTIME_TOKEN SOME_OTHER_SECRET; do
  if grep -q "^${leaked}=" "$STUB_ENV_LOG"; then
    fail "$leaked leaked to agent"
  fi
done
grep -q '^CURSOR_API_KEY=cursor-key$' "$STUB_ENV_LOG" || fail "CURSOR_API_KEY not passed to agent"
grep -q '^PATH=' "$STUB_ENV_LOG" || fail "PATH not passed to agent"
grep -q -- '--model m' "$STUB_ENV_LOG" || fail "model not passed"
grep -q '^findings_count=1$' "$GITHUB_OUTPUT" || fail "findings_count missing"
grep -Eq '^duration_seconds=[0-9]+$' "$GITHUB_OUTPUT" || fail "duration_seconds missing"
[ "$(jq '.findings | length' "$TMP/result.json")" = "1" ] || fail "result JSON not extracted"

cat > "$TMP/bin/cursor-agent" <<'STUB'
#!/bin/bash
echo 'no json here'
STUB
if bash "$RUN" --prompt "$TMP/prompt.md" --model m --raw-output "$TMP/raw2.txt" \
  --result "$TMP/result2.json" --timeout 30 >/dev/null 2>&1; then
  fail "invalid agent output should fail"
fi

cat > "$TMP/bin/cursor-agent" <<'STUB'
#!/bin/bash
echo 'agent exploded' >&2
exit 7
STUB
set +e
FAIL_OUT="$(bash "$RUN" --prompt "$TMP/prompt.md" --model m --raw-output "$TMP/raw3.txt" \
  --result "$TMP/result3.json" --timeout 30 2>&1)"
FAIL_RC=$?
set -e
[ "$FAIL_RC" = "7" ] || fail "non-zero agent exit should be propagated (got $FAIL_RC)"
grep -q 'agent failed with exit code 7' <<<"$FAIL_OUT" || fail "agent failure not reported"
grep -q 'agent exploded' <<<"$FAIL_OUT" || fail "agent stderr not shown on failure"

cat > "$TMP/bin/cursor-agent" <<'STUB'
#!/bin/bash
sleep 5
STUB
set +e
TIMEOUT_OUT="$(bash "$RUN" --prompt "$TMP/prompt.md" --model m --raw-output "$TMP/raw4.txt" \
  --result "$TMP/result4.json" --timeout 1 2>&1)"
TIMEOUT_RC=$?
set -e
[ "$TIMEOUT_RC" = "1" ] || fail "timeout should exit 1 (got $TIMEOUT_RC)"
grep -q 'timed out after 1 seconds' <<<"$TIMEOUT_OUT" || fail "timeout not reported"

cat > "$TMP/bin/cursor-agent" <<'STUB'
#!/bin/bash
echo 'warning: {"findings": [{"title": "from stderr"}]}' >&2
echo '{"summary":"ok","findings":[]}'
STUB
bash "$RUN" --prompt "$TMP/prompt.md" --model m --raw-output "$TMP/raw5.txt" \
  --result "$TMP/result5.json" --timeout 30 >/dev/null 2>&1
[ "$(jq '.findings | length' "$TMP/result5.json")" = "0" ] || fail "stderr JSON leaked into the parsed output"

if [ "$FAILS" -ne 0 ]; then
  echo "$FAILS assertion(s) failed" >&2
  exit 1
fi

echo "OK"

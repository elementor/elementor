#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
POST="$SCRIPT_DIR/post-review-results.sh"
BUILD="$SCRIPT_DIR/build-review-context.sh"
FAILS=0

fail() {
  echo "FAIL: $1" >&2
  FAILS=$((FAILS + 1))
}

assert_eq() {
  if [ "$1" != "$2" ]; then
    fail "$3 (expected: $2, actual: $1)"
  fi
}

assert_contains() {
  if [[ "$1" != *"$2"* ]]; then
    fail "$3 (missing: $2)"
  fi
}

assert_not_contains() {
  if [[ "$1" == *"$2"* ]]; then
    fail "$3 (unexpected: $2)"
  fi
}

TMP_ROOT="$(mktemp -d)"
trap 'rm -rf "$TMP_ROOT"' EXIT

FAKE_BIN="$TMP_ROOT/bin"
mkdir -p "$FAKE_BIN"

# Serves JSON fixtures for reads and records every write as one JSON line.
cat >"$FAKE_BIN/gh" <<'FAKEGH'
#!/bin/bash
set -euo pipefail
filter="." path="" method="GET" input="" paginate=""
while [ $# -gt 0 ]; do
  case "$1" in
    --jq) filter="$2"; shift 2 ;;
    --method) method="$2"; shift 2 ;;
    --input) input="$(cat)"; [ "$method" != "GET" ] || method="POST"; shift 2 ;;
    --paginate) paginate=1; shift ;;
    repos/*) path="$1"; shift ;;
    *) shift ;;
  esac
done
if [ "$method" = "GET" ]; then
  case "$path" in
    */issues/*/comments) kind=issues; fixture="$FAKE_ISSUE_COMMENTS_JSON" ;;
    */pulls/*/comments) kind=pulls; fixture="$FAKE_REVIEW_COMMENTS_JSON" ;;
    *) kind=pr; fixture="$FAKE_PR_JSON" ;;
  esac
  if [ "$kind" != "pr" ] && [ -z "$paginate" ]; then
    echo "gh: fake requires --paginate for comments" >&2
    exit 1
  fi
  if [ "${FAKE_FAIL_GET:-}" = "$kind" ]; then
    echo "gh: Server Error (HTTP 500)" >&2
    exit 1
  fi
  jq -c -r "$filter" "$fixture"
  exit 0
fi
file="$(jq -r '.path // ""' <<<"$input")"
if [[ "$path" == */pulls/*/comments ]]; then
  if [ "$file" = "${FAKE_500_PATH:-none}" ] && jq -e 'has("line")' <<<"$input" >/dev/null; then
    echo "gh: Server Error (HTTP 500)" >&2
    exit 1
  fi
  if [ "$file" = "${FAKE_422_PATH:-none}" ] && jq -e 'has("line")' <<<"$input" >/dev/null; then
    echo "gh: Validation Failed (HTTP 422)" >&2
    exit 1
  fi
elif [ -n "${FAKE_FAIL_SUMMARY:-}" ]; then
  echo "gh: Server Error (HTTP 500)" >&2
  exit 1
fi
jq -c --arg m "$method" --arg p "$path" '{method: $m, url: $p, payload: .}' <<<"$input" >>"$FAKE_CALLS"
echo '{}'
FAKEGH
chmod +x "$FAKE_BIN/gh"

export PATH="$FAKE_BIN:$PATH"
export GH_REPO="elementor/test-repo"
export GH_TOKEN="fake"
export PR_NUMBER="42"
export FAKE_REVIEW_COMMENTS_JSON="$TMP_ROOT/review-comments.json"
export FAKE_ISSUE_COMMENTS_JSON="$TMP_ROOT/issue-comments.json"
export FAKE_PR_JSON="$TMP_ROOT/pr.json"
export FAKE_CALLS="$TMP_ROOT/calls.jsonl"
unset REVIEW_MARKER_AUTHOR REVIEW_MODEL DURATION_SECONDS GITHUB_STEP_SUMMARY REVIEW_CONFIG

BOT="github-actions[bot]"
HEAD_SHA="1111111111111111111111111111111111111111"
OLD_SHA="2222222222222222222222222222222222222222"
export PR_HEAD_SHA="$HEAD_SHA"

# finding <file> <line-json> [severity] [title] [extra-json]
finding() {
  local extra="${5:-}"
  [ -n "$extra" ] || extra='{}'
  jq -cn --arg f "$1" --argjson l "$2" --arg s "${3:-should-fix}" --arg t "${4:-Title of $1}" \
    --argjson x "$extra" \
    '{file: $f, line: $l, severity: $s, title: $t, description: "Description of \($f)",
      impact: "Impact", suggested_fix: "Fix it"} + $x'
}

reset() {
  echo '[]' >"$FAKE_REVIEW_COMMENTS_JSON"
  echo '[]' >"$FAKE_ISSUE_COMMENTS_JSON"
  : >"$FAKE_CALLS"
  unset FAKE_FAIL_GET FAKE_FAIL_SUMMARY FAKE_422_PATH FAKE_500_PATH
}

# Arguments are findings. Extra script flags come from POST_ARGS.
run_post() {
  local result="$TMP_ROOT/findings.json"
  printf '%s\n' "$@" | jq -s '{summary: "Agent summary", findings: .}' >"$result"
  run_post_file "$result"
}

run_post_file() {
  STATUS=0
  LOG="$(bash "$POST" --agent critical --result "$1" ${POST_ARGS[@]+"${POST_ARGS[@]}"} 2>&1)" || STATUS=$?
}
POST_ARGS=()

calls() {
  jq -s -r "$1" "$FAKE_CALLS"
}
inline() {
  calls "[.[] | select(.url | test(\"/pulls/42/comments\$\")) | .payload] | $1"
}
summary_body() {
  calls '[.[] | select(.url | test("/issues/")) | .payload.body] | join("\n")'
}

review_comment() {
  jq -cn --arg l "$1" --arg p "$2" --argjson line "$3" --argjson start "$4" --arg b "$5" \
    '{user: {login: $l}, path: $p, line: $line, start_line: $start, body: $b}'
}

# Posting: payload, marker, footer.
reset
run_post "$(finding a.sh 3 blocker "Bad thing" '{"end_line": 5, "suggested_code": "echo ok"}')"
assert_eq "$STATUS" "0" "findings do not fail the job"
assert_eq "$(inline '.[0] | "\(.path) \(.start_line) \(.line) \(.side) \(.commit_id)"')" \
  "a.sh 3 5 RIGHT $HEAD_SHA" "multi-line payload"
assert_eq "$(inline '.[0].start_side')" "RIGHT" "range start side"
BODY="$(inline '.[0].body')"
assert_contains "$BODY" "Blocker: Bad thing" "severity and title"
assert_contains "$BODY" $'```suggestion\necho ok\n```' "suggestion block"
assert_contains "$BODY" "<!-- ai-review:critical -->" "agent marker"
assert_contains "$BODY" "Critical Review Agent" "footer names the agent"
assert_contains "$BODY" "👎" "footer asks for a reaction"
assert_contains "$(summary_body)" "<!-- ai-review:critical:last-sha=$HEAD_SHA -->" "last-sha marker"
assert_contains "$(summary_body)" "Bad thing" "summary lists the finding"
assert_contains "$(calls '.[-1].url')" "/issues/42/comments" "marker is written last"

# Dedup: single-line, multi-line (start line) and file-level comments.
reset
M="<!-- ai-review:critical -->"
jq -s '.' >"$FAKE_REVIEW_COMMENTS_JSON" <<EOF
$(review_comment "$BOT" one.sh 3 null "$M")
$(review_comment "$BOT" multi.sh 9 7 "$M")
$(review_comment "$BOT" file.sh null null "⚠️ **Should fix: Title of file.sh** $M <!-- review-line:4 -->")
$(review_comment "someone-else" human.sh 3 null "$M")
$(review_comment "$BOT" quality.sh 3 null "<!-- ai-review:quality -->")
EOF
run_post "$(finding one.sh 3)" "$(finding multi.sh 7)" "$(finding file.sh 4)" \
  "$(finding human.sh 3)" "$(finding quality.sh 3)"
assert_eq "$(inline 'map(.path) | sort | join(",")')" "human.sh,quality.sh" "only other authors and agents repost"
assert_not_contains "$(summary_body)" "one.sh" "duplicates stay out of the summary"

# A file-level comment's line never moves, so another problem there is still new.
reset
review_comment "$BOT" file.sh null null "⚠️ **Should fix: Old problem** $M <!-- review-line:4 -->" |
  jq -s '.' >"$FAKE_REVIEW_COMMENTS_JSON"
run_post "$(finding file.sh 4 blocker "New problem")" "$(finding file.sh 4 should-fix "Old problem")"
assert_eq "$(inline 'length')" "1" "file-level dedup needs the same title"
assert_contains "$(inline '.[0].body')" "New problem" "new problem on an old file-level line"

# Same line twice in one run: distinct problems are both kept, exact repeats are not.
reset
run_post "$(finding a.sh 3 blocker First)" "$(finding a.sh 3 blocker Second)" "$(finding a.sh 3 blocker First)"
assert_eq "$(inline 'length')" "2" "distinct titles on one line"

# Cap and severity order; over-cap findings are detailed in the summary.
reset
POST_ARGS=(--max-comments 2)
run_post "$(finding s1.sh 1)" "$(finding s2.sh 1)" "$(finding b.sh 1 blocker)"
POST_ARGS=()
assert_eq "$(inline 'map(.path) | join(",")')" "b.sh,s1.sh" "blocker first, capped"
assert_contains "$(summary_body)" "Description of s2.sh" "over-cap detail"
assert_not_contains "$(summary_body)" "Description of s1.sh" "inline finding is only listed"

# Zero findings: first run comments, later runs only move the marker.
reset
run_post
assert_contains "$(summary_body)" "No issues found" "clean first run"
assert_contains "$(summary_body)" "last-sha=$HEAD_SHA" "clean run has marker"

reset
jq -n --arg b "Old summary
<!-- ai-review:critical:last-sha=$OLD_SHA -->" --arg l "$BOT" \
  '[{id: 7, user: {login: $l}, body: $b}]' >"$FAKE_ISSUE_COMMENTS_JSON"
run_post
assert_eq "$(calls 'map("\(.method) \(.url)") | join(",")')" \
  "PATCH repos/elementor/test-repo/issues/comments/7" "quiet re-review only patches"
assert_eq "$(summary_body)" "Old summary
<!-- ai-review:critical:last-sha=$HEAD_SHA -->" "only the SHA changes"

# "Re-run failed jobs" also re-runs the post job of the agent that succeeded.
reset
jq -n --arg b "Summary <!-- ai-review:critical:last-sha=$HEAD_SHA -->" --arg l "$BOT" \
  '[{id: 7, user: {login: $l}, body: $b}]' >"$FAKE_ISSUE_COMMENTS_JSON"
run_post "$(finding over-cap.sh 1)" "$(finding noline.sh null)"
assert_eq "$STATUS" "0" "already posted commit succeeds"
assert_eq "$(calls 'length')" "0" "already posted commit posts nothing"

# 422 falls back to a file-level comment; other inline failures land in the summary.
reset
export FAKE_422_PATH=far.sh FAKE_500_PATH=broken.sh
run_post "$(finding far.sh 90 blocker Far '{"suggested_code": "x=1"}')" "$(finding broken.sh 2)"
assert_eq "$STATUS" "0" "inline failures do not fail the job"
assert_eq "$(inline '.[0] | "\(.subject_type) \(has("line"))"')" "file false" "file-level fallback"
assert_contains "$(inline '.[0].body')" "<!-- review-line:90 -->" "fallback keeps the line"
assert_not_contains "$(inline '.[0].body')" '```suggestion' "no suggestion on a file comment"
assert_contains "$(inline '.[0].body')" "x=1" "code is still shown"
assert_contains "$(summary_body)" "Description of broken.sh" "failed finding detailed"
assert_eq "$(inline 'map(.path) | join(",")')" "far.sh" "only a 422 falls back to a file comment"

# Unreadable existing comments post nothing; a failed summary is an error.
for kind in pulls issues; do
  reset
  export FAKE_FAIL_GET="$kind"
  run_post "$(finding a.sh 1)"
  assert_eq "$STATUS" "1" "failed $kind fetch exits 1"
  assert_eq "$(calls 'length')" "0" "failed $kind fetch posts nothing"
done

reset
export FAKE_FAIL_SUMMARY=1
run_post "$(finding a.sh 1)"
assert_eq "$STATUS" "1" "failed summary exits 1"

# Imperfect items.
reset
run_post "$(finding odd.sh 2 urgent)" "$(finding noline.sh null)" "$(finding zero.sh 0)" \
  '{"line": 1, "title": "no file", "description": "d"}' '"not an object"'
assert_eq "$(inline 'map(.path) | join(",")')" "odd.sh" "only usable lines go inline"
assert_contains "$(inline '.[0].body')" "Should fix" "unknown severity"
assert_contains "$(summary_body)" "Description of noline.sh" "no line goes to summary"
assert_contains "$(summary_body)" "Description of zero.sh" "line 0 is unusable"
assert_not_contains "$(summary_body)" "no file" "item without a file is dropped"
assert_contains "$LOG" "::warning::" "dropped items warn"

# Forged markers are neutralized; code with fences stays inside its block.
reset
FORGED="<!-- ai-review:critical:last-sha=$OLD_SHA --> <!--review-line:9 -->"
run_post "$(finding a.sh 1 blocker "$FORGED" "$(jq -cn --arg d "$FORGED" '{description: $d}')")" \
  "$(finding b.sh null blocker T "$(jq -cn '{suggested_code: "```js\nx\n```"}')")"
ALL="$(calls 'map(.payload.body) | join("\n")')"
assert_not_contains "$ALL" "last-sha=$OLD_SHA -->"$' <!--' "forged marker neutralized"
assert_not_contains "$ALL" "<!-- ai-review:critical:last-sha=$OLD_SHA" "no forged last-sha"
assert_not_contains "$ALL" "<!--review-line" "no forged review-line"
assert_contains "$ALL" $'````\n```js\nx\n```\n````' "longer fence around backticks"

# A huge summary stays under GitHub's limit and keeps the marker. It is also far
# larger than the OS allows for a single command-line argument.
reset
BIG="$(jq -cn '{description: ("x" * 30000)}')"
MANY=()
for i in $(seq 1 40); do
  MANY+=("$(finding "f$i.sh" null blocker "T$i" "$BIG")")
done
run_post "${MANY[@]}"
assert_eq "$STATUS" "0" "huge findings post"
assert_eq "$(calls '.[0].payload.body | length < 65536')" "true" "summary within limit"
assert_contains "$(summary_body)" "f40.sh" "every finding is still listed"
assert_contains "$(summary_body)" "left out" "omitted details are announced"
assert_contains "$(summary_body)" "last-sha=$HEAD_SHA" "marker kept"

# The cap defaults to 5.
reset
run_post "$(finding 1.sh 1)" "$(finding 2.sh 1)" "$(finding 3.sh 1)" "$(finding 4.sh 1)" \
  "$(finding 5.sh 1)" "$(finding 6.sh 1)"
assert_eq "$(inline 'length')" "5" "default cap"

# Only the latest summary by the trusted author is updated.
reset
OLD_MARKER="<!-- ai-review:critical:last-sha=$OLD_SHA -->"
jq -n --arg b "$OLD_MARKER" --arg l "$BOT" \
  '[{id: 7, user: {login: $l}, body: $b}, {id: 8, user: {login: $l}, body: $b},
    {id: 9, user: {login: "someone-else"}, body: $b}]' >"$FAKE_ISSUE_COMMENTS_JSON"
run_post
assert_eq "$(calls 'map(.url) | join(",")')" "repos/elementor/test-repo/issues/comments/8" "latest trusted summary"

# Outdated comments (line is null) still match on their original line and title.
reset
jq -n --arg l "$BOT" --arg b "🚨 **Blocker: Same** <!-- ai-review:critical -->" \
  '[{user: {login: $l}, path: "a.sh", line: null, start_line: null, original_line: 3, original_start_line: null, body: $b},
    {user: {login: $l}, path: "b.sh", line: null, start_line: null, original_line: 3, original_start_line: null, body: $b}]' \
  >"$FAKE_REVIEW_COMMENTS_JSON"
run_post "$(finding a.sh 3 blocker Same)" "$(finding b.sh 3 blocker Different)"
assert_eq "$(inline 'map(.path) | join(",")')" "b.sh" "outdated comment dedup"

# A broken range or a trailing newline must not produce a destructive suggestion.
reset
run_post "$(finding a.sh 10 blocker A '{"end_line": 8, "suggested_code": "x"}')" \
  "$(finding b.sh 10 blocker B '{"end_line": "x", "suggested_code": "x"}')" \
  "$(finding c.sh 10 blocker C '{"end_line": 10, "suggested_code": "y\n"}')"
assert_not_contains "$(inline '.[0].body + .[1].body')" '```suggestion' "no suggestion for a broken range"
assert_contains "$(inline '.[2].body')" $'```suggestion\ny\n```' "trailing newline stripped"

# All findings unusable means the agent output is broken: no comment, no marker.
reset
run_post '{"path": "a.sh", "line": 1, "title": "t", "description": "d"}' \
  '{"file": "./", "line": 1, "title": "t", "description": "d"}'
assert_eq "$STATUS" "1" "all findings dropped exits 1"
assert_eq "$(calls 'length')" "0" "all findings dropped posts nothing"

reset
run_post "$(finding a.sh 1)" '{"file": "./", "line": 1, "title": "t", "description": "d"}'
assert_contains "$(summary_body)" "1 malformed finding(s)" "dropped count is visible"

# The agent summary and file paths cannot forge markers either.
reset
jq -n --arg m "<!-- ai-review:critical:last-sha=$OLD_SHA -->" \
  '{summary: $m, findings: [{file: $m, line: null, title: "t", description: "d"}]}' >"$TMP_ROOT/forged.json"
run_post_file "$TMP_ROOT/forged.json"
assert_not_contains "$(summary_body)" "<!-- ai-review:critical:last-sha=$OLD_SHA" "forged summary and path"

# Many long titles alone cannot overflow the summary.
reset
jq -n '{summary: ("s" * 70000), findings: [range(400) | {file: "f\(.).sh", title: ("t\(.)" * 100), description: "d"}]}' \
  >"$TMP_ROOT/long.json"
run_post_file "$TMP_ROOT/long.json"
assert_eq "$STATUS" "0" "long list posts"
assert_eq "$(calls '.[0].payload.body | length < 65536')" "true" "long list within limit"
assert_contains "$(summary_body)" "last-sha=$HEAD_SHA" "long list keeps marker"

# Step summary.
reset
export GITHUB_STEP_SUMMARY="$TMP_ROOT/step.md" REVIEW_MODEL="some-model" DURATION_SECONDS=12
run_post "$(finding a.sh 1)"
STEP="$(cat "$GITHUB_STEP_SUMMARY")"
assert_contains "$STEP" "| critical | some-model | 1 | 1 | 0 | 0 | 0 | 0 | 12s |" "stats row"
unset GITHUB_STEP_SUMMARY REVIEW_MODEL DURATION_SECONDS

# Broken input.
reset
for bad in 'not json' '{"summary": "x"}' '{"findings": {}}'; do
  echo "$bad" >"$TMP_ROOT/bad.json"
  run_post_file "$TMP_ROOT/bad.json"
  assert_eq "$STATUS" "1" "broken input: $bad"
done
run_post_file "$TMP_ROOT/missing.json"
assert_eq "$STATUS" "1" "missing result file"
assert_eq "$(calls 'length')" "0" "broken input posts nothing"
if env -u PR_HEAD_SHA bash "$POST" --agent critical --result "$TMP_ROOT/findings.json" >/dev/null 2>&1; then
  fail "missing PR_HEAD_SHA"
fi

# Round trip: the posted marker makes the context builder skip the same head.
reset
cd "$(mktemp -d "$TMP_ROOT/repo.XXXXXX")"
git init -q
git -c user.name=t -c user.email=t@example.com commit -q --allow-empty -m root
PR_HEAD_SHA="$(git rev-parse HEAD)"
run_post
summary_body | jq -R -s --arg l "$BOT" '[{user: {login: $l}, body: .}]' >"$FAKE_ISSUE_COMMENTS_JSON"
GITHUB_OUTPUT="$TMP_ROOT/output" PR_BASE_SHA="$PR_HEAD_SHA" bash "$BUILD" --agent critical >/dev/null 2>&1 ||
  fail "context builder failed"
assert_contains "$(cat "$TMP_ROOT/output")" "skip_reason=already-reviewed" "round trip"

if [ "$FAILS" -ne 0 ]; then
  echo "$FAILS assertion(s) failed" >&2
  exit 1
fi

echo "OK"

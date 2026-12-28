#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BUILD="$SCRIPT_DIR/build-review-prompt.sh"
FAILS=0

fail() {
  echo "FAIL: $1" >&2
  FAILS=$((FAILS + 1))
}

# Asserts that every given line exists in the file, in the given order.
assert_order() {
  local file="$1" name="$2" previous=0 line
  shift 2
  for text in "$@"; do
    line="$(grep -nFx -- "$text" "$file" | head -n 1 | cut -d: -f1)" || line=""
    if [ -z "$line" ]; then
      fail "$name (missing: $text)"
      return
    fi
    if [ "$line" -le "$previous" ]; then
      fail "$name (out of order: $text)"
      return
    fi
    previous="$line"
  done
}

assert_missing() {
  if grep -qF -- "$3" "$1"; then
    fail "$2 (unexpected: $3)"
  fi
}

assert_rejected() {
  local name="$1"
  shift
  rm -f "$OUT"
  if bash "$BUILD" "$@" --output "$OUT" >/dev/null 2>&1; then
    fail "$name should fail"
  fi
  if [ -e "$OUT" ]; then
    fail "$name should not leave a prompt file"
  fi
}

TMP_ROOT="$(mktemp -d)"
trap 'rm -rf "$TMP_ROOT"' EXIT
OUT="$TMP_ROOT/prompt.md"
REPO="$TMP_ROOT/repo"

BASE_TITLE="# PR Review Agent"
CRITICAL_TITLE="# Critical review rules"
QUALITY_TITLE="# Quality review rules"
TEAM_TITLE="# Team rules"
CONTRACT_TITLE="# Output contract"

git init -q -b main "$REPO"
cd "$REPO"
git config user.email test@example.com
git config user.name test
git commit -q --allow-empty -m init
git update-ref refs/remotes/origin/no-team HEAD
mkdir .github
printf 'TEAM RULE FROM BASE' >.github/pr-review-prompt.md
git add .github
git commit -qm "team prompt"
git update-ref refs/remotes/origin/release/1.x HEAD
printf '  \n' >.github/pr-review-prompt.md
git commit -qam "blank team prompt"
git update-ref refs/remotes/origin/blank-team HEAD
printf 'TEAM RULE FROM HEAD' >.github/pr-review-prompt.md
git commit -qam "edit team prompt in the PR"

bash "$BUILD" --agent critical --base-ref no-team --output "$OUT" >/dev/null
assert_order "$OUT" "critical without a team file" "$BASE_TITLE" "$CRITICAL_TITLE" "$CONTRACT_TITLE"
assert_missing "$OUT" "critical without a team file" "$TEAM_TITLE"
assert_missing "$OUT" "critical without a team file" "$QUALITY_TITLE"
assert_missing "$OUT" "PR-head team file" "TEAM RULE FROM HEAD"

bash "$BUILD" --agent quality --base-ref release/1.x --output "$OUT" >/dev/null
assert_order "$OUT" "quality with a team file" \
  "$BASE_TITLE" "$QUALITY_TITLE" "$TEAM_TITLE" "TEAM RULE FROM BASE" "$CONTRACT_TITLE"
grep -q "apply only the rules that fit" "$OUT" || fail "the team rules need the shared-by-two-reviewers note"
assert_missing "$OUT" "quality with a team file" "TEAM RULE FROM HEAD"
assert_missing "$OUT" "quality with a team file" "$CRITICAL_TITLE"

bash "$BUILD" --agent quality --base-ref blank-team --output "$OUT" >/dev/null
assert_missing "$OUT" "blank team file" "$TEAM_TITLE"

bash "$BUILD" --agent custom --base-ref release/1.x --overwrite --output "$OUT" >/dev/null
assert_order "$OUT" "overwrite mode" "$BASE_TITLE" "$TEAM_TITLE" "TEAM RULE FROM BASE" "$CONTRACT_TITLE"
assert_missing "$OUT" "overwrite mode" "$CRITICAL_TITLE"
assert_missing "$OUT" "overwrite mode" "$QUALITY_TITLE"
assert_missing "$OUT" "overwrite mode has one reviewer" "apply only the rules that fit"

assert_rejected "overwrite without a team file" --agent custom --base-ref no-team --overwrite
assert_rejected "overwrite with a blank team file" --agent custom --base-ref blank-team --overwrite
assert_rejected "unknown agent" --agent nope --base-ref no-team
assert_rejected "path in the agent id" --agent ../critical --base-ref no-team
assert_rejected "base branch that was not fetched" --agent critical --base-ref missing
assert_rejected "missing base ref" --agent critical

if [ "$FAILS" -ne 0 ]; then
  echo "$FAILS assertion(s) failed" >&2
  exit 1
fi

echo "OK"

#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
COMPUTE="$SCRIPT_DIR/compute-review-timeout.sh"
FAILS=0

assert_eq() {
  local actual="$1"
  local expected="$2"
  local label="$3"
  if [ "$actual" != "$expected" ]; then
    echo "FAIL: $label" >&2
    echo "  expected: $expected" >&2
    echo "  actual:   $actual" >&2
    FAILS=$((FAILS + 1))
  fi
}

assert_fails() {
  local label="$1"
  shift
  if "$@" >/dev/null 2>&1; then
    echo "FAIL: $label (expected non-zero exit)" >&2
    FAILS=$((FAILS + 1))
  fi
}

# Small PRs keep the base timeout.
assert_eq "$(bash "$COMPUTE" --base 180 --max 600 --files 5 --lines 40 2>/dev/null)" "180" "small PR style"
assert_eq "$(bash "$COMPUTE" --base 300 --max 900 --files 10 --lines 100 2>/dev/null)" "300" "small PR architect"

# elementor-ai#4749-sized PR (~65 files, ~344 lines) scales up.
assert_eq "$(bash "$COMPUTE" --base 180 --max 600 --files 65 --lines 344 2>/dev/null)" "495" "medium-large style"
assert_eq "$(bash "$COMPUTE" --base 300 --max 900 --files 65 --lines 344 2>/dev/null)" "750" "medium-large architect"

# Huge PRs hit the cap.
assert_eq "$(bash "$COMPUTE" --base 180 --max 600 --files 100 --lines 2000 2>/dev/null)" "600" "huge style capped"
assert_eq "$(bash "$COMPUTE" --base 300 --max 900 --files 100 --lines 2000 2>/dev/null)" "900" "huge architect capped"

# Line-only growth also scales (few files, many lines).
assert_eq "$(bash "$COMPUTE" --base 180 --max 600 --files 5 --lines 1000 2>/dev/null)" "600" "line-heavy style"

# DIFF_BASE_SHA sizes the review by the diff actually reviewed.
TMP_REPO="$(mktemp -d)"
trap 'rm -rf "$TMP_REPO"' EXIT
(
  cd "$TMP_REPO"
  git init -q
  git config user.email t@t && git config user.name t
  seq 1 10 > a.txt && git add a.txt && git commit -qm base
  seq 1 2000 > b.txt && git add b.txt && git commit -qm big
  seq 1 5 > c.txt && git add c.txt && git commit -qm small
  BASE_SHA="$(git rev-parse HEAD~2)"
  MID_SHA="$(git rev-parse HEAD~1)"
  HEAD_SHA="$(git rev-parse HEAD)"
  full="$(PR_BASE_SHA="$BASE_SHA" PR_HEAD_SHA="$HEAD_SHA" bash "$COMPUTE" --base 180 --max 600 2>/dev/null)"
  incremental="$(PR_BASE_SHA="$BASE_SHA" DIFF_BASE_SHA="$MID_SHA" PR_HEAD_SHA="$HEAD_SHA" bash "$COMPUTE" --base 180 --max 600 2>/dev/null)"
  assert_eq "$full" "600" "full diff uses PR_BASE_SHA"
  assert_eq "$incremental" "180" "incremental diff uses DIFF_BASE_SHA"
  if [ "$FAILS" -ne 0 ]; then exit 1; fi
)

assert_fails "missing SHAs without --files/--lines" env -u PR_BASE_SHA -u DIFF_BASE_SHA -u PR_HEAD_SHA bash "$COMPUTE" --base 180 --max 600
assert_fails "missing base/max" bash "$COMPUTE" --files 1 --lines 1
assert_fails "max below base" bash "$COMPUTE" --base 600 --max 180 --files 1 --lines 1

if [ "$FAILS" -ne 0 ]; then
  echo "$FAILS assertion(s) failed" >&2
  exit 1
fi

echo "OK"

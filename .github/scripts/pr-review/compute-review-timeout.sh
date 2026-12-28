#!/bin/bash
set -euo pipefail

# Scale a Cursor review-agent timeout by PR size (changed files / diff lines).
# Prints seconds on stdout. Logs the size → timeout decision on stderr.
#
# Usage:
#   compute-review-timeout.sh --base <seconds> --max <seconds>
#   [--files <n>] [--lines <n>]
#
# When --files/--lines are omitted, reads git numstat for
# DIFF_BASE_SHA...PR_HEAD_SHA. DIFF_BASE_SHA defaults to PR_BASE_SHA; set it to
# the last reviewed commit so incremental reviews are sized by the diff reviewed.
#
# Soft floors keep the base timeout for small PRs. Soft ceilings reach max.
# Between: linear interpolation; the higher of the file/line ratios wins.
#   files: floor 20 → ceil 80
#   lines: floor 200 → ceil 1000  (additions + deletions)

BASE=""
MAX=""
FILES=""
LINES=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --base)
      BASE="$2"
      shift 2
      ;;
    --max)
      MAX="$2"
      shift 2
      ;;
    --files)
      FILES="$2"
      shift 2
      ;;
    --lines)
      LINES="$2"
      shift 2
      ;;
    *)
      echo "Unknown argument: $1" >&2
      exit 1
      ;;
  esac
done

if [ -z "$BASE" ] || [ -z "$MAX" ]; then
  echo "Usage: $(basename "$0") --base <seconds> --max <seconds> [--files <n>] [--lines <n>]" >&2
  exit 1
fi

if ! [[ "$BASE" =~ ^[0-9]+$ && "$MAX" =~ ^[0-9]+$ ]]; then
  echo "base and max must be non-negative integers" >&2
  exit 1
fi

if [ "$MAX" -lt "$BASE" ]; then
  echo "max ($MAX) must be >= base ($BASE)" >&2
  exit 1
fi

if [ -z "$FILES" ] || [ -z "$LINES" ]; then
  DIFF_BASE="${DIFF_BASE_SHA:-${PR_BASE_SHA:-}}"
  : "${DIFF_BASE:?DIFF_BASE_SHA or PR_BASE_SHA is required when --files/--lines are omitted}"
  : "${PR_HEAD_SHA:?PR_HEAD_SHA is required when --files/--lines are omitted}"

  if ! NUMSTAT="$(git diff --numstat --no-renames "$DIFF_BASE...$PR_HEAD_SHA")"; then
    echo "::warning::git diff $DIFF_BASE...$PR_HEAD_SHA failed; sizing the timeout as an empty diff" >&2
    NUMSTAT=""
  fi

  if [ -z "$FILES" ]; then
    FILES="$(printf '%s\n' "$NUMSTAT" | awk 'NF { c++ } END { print c+0 }')"
  fi
  if [ -z "$LINES" ]; then
    LINES="$(printf '%s\n' "$NUMSTAT" | awk '{ a += $1 + $2 } END { print a+0 }')"
  fi
fi

if ! [[ "$FILES" =~ ^[0-9]+$ && "$LINES" =~ ^[0-9]+$ ]]; then
  echo "files and lines must be non-negative integers" >&2
  exit 1
fi

FILE_FLOOR=20
FILE_CEIL=80
LINE_FLOOR=200
LINE_CEIL=1000

clamp_ratio() {
  local value="$1"
  local floor="$2"
  local ceil="$3"
  if [ "$value" -le "$floor" ]; then
    echo "0"
    return
  fi
  if [ "$value" -ge "$ceil" ]; then
    echo "1000"
    return
  fi
  # Fixed-point ratio * 1000
  echo $(( (value - floor) * 1000 / (ceil - floor) ))
}

FILE_RATIO="$(clamp_ratio "$FILES" "$FILE_FLOOR" "$FILE_CEIL")"
LINE_RATIO="$(clamp_ratio "$LINES" "$LINE_FLOOR" "$LINE_CEIL")"
RATIO="$FILE_RATIO"
if [ "$LINE_RATIO" -gt "$RATIO" ]; then
  RATIO="$LINE_RATIO"
fi

TIMEOUT=$(( BASE + RATIO * (MAX - BASE) / 1000 ))

echo "PR size: ${FILES} files, ${LINES} changed lines → timeout ${TIMEOUT}s (base=${BASE}, max=${MAX})" >&2
echo "$TIMEOUT"

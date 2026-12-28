#!/bin/bash
set -euo pipefail

# Assembles the reviewer prompt: base, agent rules, team rules, output contract.
#
# Usage:
#   build-review-prompt.sh --agent <id> --base-ref <branch> --output <file> [--overwrite]
#
# Team rules are read from origin/<base-ref>, never from the PR head. With
# --overwrite they replace the agent rules; the base and the contract always stay.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INSTRUCTIONS_DIR="$SCRIPT_DIR/../../pr-instructions"
TEAM_PROMPT_PATH=".github/pr-review-prompt.md"

AGENT=""
BASE_REF=""
OUTPUT_PATH=""
OVERWRITE=false

while [[ $# -gt 0 ]]; do
  case "$1" in
    --agent)
      AGENT="$2"
      shift 2
      ;;
    --base-ref)
      BASE_REF="$2"
      shift 2
      ;;
    --output)
      OUTPUT_PATH="$2"
      shift 2
      ;;
    --overwrite)
      OVERWRITE=true
      shift
      ;;
    *)
      echo "Unknown argument: $1" >&2
      exit 1
      ;;
  esac
done

if [ -z "$AGENT" ] || [ -z "$BASE_REF" ] || [ -z "$OUTPUT_PATH" ]; then
  echo "Usage: $(basename "$0") --agent <id> --base-ref <branch> --output <file> [--overwrite]" >&2
  exit 1
fi

if ! [[ "$AGENT" =~ ^[a-z][a-z0-9-]*$ ]]; then
  echo "Invalid agent id: $AGENT" >&2
  exit 1
fi

BASE_BRANCH="origin/$BASE_REF"
if ! git rev-parse --verify --quiet "$BASE_BRANCH^{commit}" >/dev/null; then
  echo "::error::$BASE_BRANCH was not fetched, so the team rules cannot be read" >&2
  exit 1
fi

TEAM_RULES=""
if git cat-file -e "$BASE_BRANCH:$TEAM_PROMPT_PATH" 2>/dev/null; then
  TEAM_RULES="$(git show "$BASE_BRANCH:$TEAM_PROMPT_PATH")"
fi
if [[ "$TEAM_RULES" =~ ^[[:space:]]*$ ]]; then
  TEAM_RULES=""
fi

SECTIONS=("$(cat "$INSTRUCTIONS_DIR/pr-review-base.md")")

if [ "$OVERWRITE" = true ]; then
  if [ -z "$TEAM_RULES" ]; then
    echo "::error::overwrite_mode needs a non-empty $TEAM_PROMPT_PATH on $BASE_BRANCH" >&2
    exit 1
  fi
  SECTIONS+=("# Team rules" "$TEAM_RULES")
else
  AGENT_RULES="$INSTRUCTIONS_DIR/pr-${AGENT}-review-prompt.md"
  if [ ! -f "$AGENT_RULES" ]; then
    echo "::error::No review rules for agent '$AGENT'" >&2
    exit 1
  fi
  SECTIONS+=("$(cat "$AGENT_RULES")")
  if [ -n "$TEAM_RULES" ]; then
    SECTIONS+=(
      "# Team rules"
      "The repo's team wrote the rules below for all reviewers. The other reviewer receives them too, so apply only the rules that fit the question you answer, and leave the rest to it. Reporting a rule that belongs to the other reviewer posts the same comment twice."
      "$TEAM_RULES"
    )
  fi
fi

SECTIONS+=("$(cat "$INSTRUCTIONS_DIR/pr-review-output-contract.md")")

printf '%s\n\n' "${SECTIONS[@]}" >"$OUTPUT_PATH"

if [ -n "$TEAM_RULES" ]; then
  echo "Built the $AGENT prompt with team rules from $BASE_BRANCH"
else
  echo "Built the $AGENT prompt (no team rules on $BASE_BRANCH)"
fi

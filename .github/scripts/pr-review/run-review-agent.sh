#!/bin/bash
set -euo pipefail

PROMPT_PATH=""
MODEL=""
RAW_OUTPUT_PATH=""
RESULT_PATH=""
REVIEW_LABEL="Review"
TIMEOUT_SECONDS=""
TIMEOUT_BASE=180
TIMEOUT_MAX=600
EXTRACT_KEY="findings"
EXTRACT_ALLOWED=()

while [[ $# -gt 0 ]]; do
  case "$1" in
    --prompt)
      PROMPT_PATH="$2"
      shift 2
      ;;
    --model)
      MODEL="$2"
      shift 2
      ;;
    --raw-output)
      RAW_OUTPUT_PATH="$2"
      shift 2
      ;;
    --result)
      RESULT_PATH="$2"
      shift 2
      ;;
    --label)
      REVIEW_LABEL="$2"
      shift 2
      ;;
    --timeout)
      TIMEOUT_SECONDS="$2"
      shift 2
      ;;
    --timeout-base)
      TIMEOUT_BASE="$2"
      shift 2
      ;;
    --timeout-max)
      TIMEOUT_MAX="$2"
      shift 2
      ;;
    --extract-key)
      EXTRACT_KEY="$2"
      shift 2
      ;;
    --allowed)
      shift
      while [[ $# -gt 0 && "$1" != --* ]]; do
        EXTRACT_ALLOWED+=("$1")
        shift
      done
      ;;
    *)
      echo "Unknown argument: $1" >&2
      exit 1
      ;;
  esac
done

if [ -z "$PROMPT_PATH" ] || [ -z "$MODEL" ] || [ -z "$RAW_OUTPUT_PATH" ] || [ -z "$RESULT_PATH" ]; then
  echo "Usage: $(basename "$0") --prompt <path> --model <model> --raw-output <path> --result <path> [--label <name>] [--timeout <seconds> | --timeout-base <s> --timeout-max <s>] [--extract-key <key>] [--allowed <value>...]" >&2
  exit 1
fi

if [ ! -f "$PROMPT_PATH" ]; then
  echo "::error::$PROMPT_PATH not found" >&2
  exit 1
fi

if [ -z "${GITHUB_OUTPUT:-}" ]; then
  echo "GITHUB_OUTPUT is required" >&2
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [ -z "$TIMEOUT_SECONDS" ]; then
  TIMEOUT_SECONDS="$TIMEOUT_BASE"
  if [ -n "${PR_BASE_SHA:-}${DIFF_BASE_SHA:-}" ] && [ -n "${PR_HEAD_SHA:-}" ]; then
    TIMEOUT_SECONDS="$(bash "$SCRIPT_DIR/compute-review-timeout.sh" --base "$TIMEOUT_BASE" --max "$TIMEOUT_MAX")" || {
      echo "::warning::could not compute the review timeout, using ${TIMEOUT_BASE}s"
      TIMEOUT_SECONDS="$TIMEOUT_BASE"
    }
  fi
fi

PROMPT=$(cat "$PROMPT_PATH")
REVIEW_CONTEXT="${REVIEW_CONTEXT:-}"

CURSOR_ARGS=(--force --model "$MODEL" --output-format=text --print)

# The agent runs with --force (it can execute shell commands), so it only gets
# an allowlist of environment variables. GitHub, OIDC and runtime tokens
# (GH_TOKEN, GITHUB_TOKEN, ACTIONS_ID_TOKEN_REQUEST_*, ACTIONS_RUNTIME_TOKEN, ...) are never passed.
AGENT_ENV_ALLOWLIST=(
  PATH HOME USER LOGNAME SHELL LANG LC_ALL LC_CTYPE TERM TMPDIR TZ CI NO_COLOR
  CURSOR_API_KEY
  HTTP_PROXY HTTPS_PROXY NO_PROXY http_proxy https_proxy no_proxy
  SSL_CERT_FILE SSL_CERT_DIR NODE_EXTRA_CA_CERTS
  XDG_CONFIG_HOME XDG_CACHE_HOME XDG_DATA_HOME
)
AGENT_ENV=()
for name in "${AGENT_ENV_ALLOWLIST[@]}"; do
  if [ -n "${!name+x}" ]; then
    AGENT_ENV+=("$name=${!name}")
  fi
done

STDERR_FILE="$(mktemp)"
trap 'rm -f "$STDERR_FILE"' EXIT

START_TIME=$(date +%s)
OUTPUT=$(env -i "${AGENT_ENV[@]}" timeout "$TIMEOUT_SECONDS" cursor-agent "${CURSOR_ARGS[@]}" "$PROMPT" "$REVIEW_CONTEXT" 2>"$STDERR_FILE") || {
  exit_code=$?
  if [ $exit_code -eq 124 ]; then
    echo "::error::${REVIEW_LABEL} timed out after ${TIMEOUT_SECONDS} seconds"
    exit 1
  fi
  echo "::error::${REVIEW_LABEL} agent failed with exit code $exit_code"
  printf '%s\n' "$OUTPUT"
  cat "$STDERR_FILE"
  exit $exit_code
}

if [ -s "$STDERR_FILE" ]; then
  echo "Agent stderr:"
  cat "$STDERR_FILE"
fi

DURATION_SECONDS=$(( $(date +%s) - START_TIME ))
echo "duration_seconds=$DURATION_SECONDS" >> "$GITHUB_OUTPUT"

printf '%s\n' "$OUTPUT" > "$RAW_OUTPUT_PATH"

EXTRACT_ARGS=(--key "$EXTRACT_KEY")
if [ "${#EXTRACT_ALLOWED[@]}" -gt 0 ]; then
  EXTRACT_ARGS+=(--allowed "${EXTRACT_ALLOWED[@]}")
fi
python3 "$SCRIPT_DIR/extract-agent-json.py" \
  "${EXTRACT_ARGS[@]}" \
  -- \
  "$RAW_OUTPUT_PATH" \
  "$RESULT_PATH"

if [ "$EXTRACT_KEY" = "findings" ]; then
  FINDINGS_COUNT=$(jq '.findings | length' "$RESULT_PATH")
  echo "findings_count=$FINDINGS_COUNT" >> "$GITHUB_OUTPUT"
  echo "Found $FINDINGS_COUNT finding(s)"
fi

#!/usr/bin/env bash
set -euo pipefail

IFS=',' read -ra workflows <<< "${GATED_WORKFLOWS}"

for ((poll = 1; poll <= MAX_POLLS; poll++)); do
  runs=$(gh api "repos/${GITHUB_REPOSITORY}/actions/runs?head_sha=${GITHUB_SHA_TO_CHECK}&event=merge_group&per_page=100" --jq '.workflow_runs')
  pending=0

  for workflow in "${workflows[@]}"; do
    conclusion=$(jq -r --arg name "$workflow" '[.[] | select(.name == $name)] | sort_by(.created_at) | last | if . == null then "missing" elif .status != "completed" then "pending" else .conclusion end' <<< "$runs")
    echo "${workflow}: ${conclusion}"

    case "$conclusion" in
      success|skipped) ;;
      missing|pending) pending=1 ;;
      *) echo "::error::${workflow} finished with ${conclusion}"; exit 1 ;;
    esac
  done

  if [[ $pending -eq 0 ]]; then
    exit 0
  fi

  sleep "${POLL_INTERVAL_SECONDS}"
done

echo "::error::Timed out waiting for merge group workflows"
exit 1

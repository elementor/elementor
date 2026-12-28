#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=gh-cli-repo.sh disable=SC1091
source "$SCRIPT_DIR/gh-cli-repo.sh"

# GitHub rejects comment bodies over 65536 characters.
SUMMARY_LIMIT=60000

AGENT=""
RESULT_PATH=""
MAX_COMMENTS=5

usage() {
  echo "Usage: $(basename "$0") --agent <id> --result <findings.json> [--max-comments <n>]" >&2
  exit 1
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --agent)
      AGENT="$2"
      shift 2
      ;;
    --result)
      RESULT_PATH="$2"
      shift 2
      ;;
    --max-comments)
      MAX_COMMENTS="$2"
      shift 2
      ;;
    *)
      echo "Unknown argument: $1" >&2
      exit 1
      ;;
  esac
done

[ -n "$AGENT" ] && [ -n "$RESULT_PATH" ] || usage
[[ "$AGENT" =~ ^[a-z][a-z0-9-]*$ ]] || { echo "Invalid agent id: $AGENT" >&2; exit 1; }
[[ "$MAX_COMMENTS" =~ ^[0-9]+$ ]] || usage

: "${PR_NUMBER:?PR_NUMBER is required}"
: "${PR_HEAD_SHA:?PR_HEAD_SHA is required}"
: "${GH_TOKEN:?GH_TOKEN is required}"

REVIEW_MARKER_AUTHOR="${REVIEW_MARKER_AUTHOR:-github-actions[bot]}"
if ! [[ "$REVIEW_MARKER_AUTHOR" =~ ^[A-Za-z0-9-]+(\[bot\])?$ ]]; then
  echo "Invalid REVIEW_MARKER_AUTHOR" >&2
  exit 1
fi

AGENT_MARKER="<!-- ai-review:${AGENT} -->"
SHA_MARKER="<!-- ai-review:${AGENT}:last-sha=${PR_HEAD_SHA} -->"
SHA_MARKER_PATTERN="<!-- ai-review:${AGENT}:last-sha=[0-9a-f]{40} -->"
AGENT_NAME="$(jq -rn --arg a "$AGENT" '$a | split("-") | map((.[:1] | ascii_upcase) + .[1:]) | join(" ")')"
FOOTER="*🤖 ${AGENT_NAME} Review Agent* · Was this helpful? React with 👍 or 👎"

# All AI-written text passes through "safe", so it cannot forge our hidden markers.
# shellcheck disable=SC2016
JQ_LIB='
def safe: gsub("<!--(?<m>\\s*(ai-review|review-line))"; "&lt;!--\(.m)");
def text: if type == "string" then . else "" end;
def line_number:
  (if type == "string" then (tonumber? // null) else . end)
  | if type == "number" and . >= 1 and . == floor then . else null end;
def fenced($language):
  . as $code
  | ([$code | scan("`+") | length] | max // 0) as $longest
  | ("`" * ([3, $longest + 1] | max)) as $fence
  | "\($fence)\($language)\n\($code)\n\($fence)";
def heading: "\(if .severity == "blocker" then "🚨 **Blocker" else "⚠️ **Should fix" end): \(.title)**";
def location: "`\(.file)\(if .line then ":\(.line)" else "" end)`";
def details($suggest):
  (if $suggest and .applicable then "suggestion" else "" end) as $language
  | [ .description,
    (if .impact != "" then "**Impact:** \(.impact)" else empty end),
    (if .suggested_fix != "" then "**Suggested fix:** \(.suggested_fix)" else empty end),
    (if .code != "" then .code | fenced($language) else empty end)
  ] | join("\n\n");
'

if ! PARSED="$(jq -ce "$JQ_LIB"'
  if (.findings | type) != "array" then false else
    (.findings | length) as $raw
    | [ .findings[]
      | select(type == "object")
      | (.line | line_number) as $line
      | (.end_line | line_number) as $end
      | (.suggested_code | text | rtrimstr("\n")) as $code
      | (.end_line != null and $line != null and ($end == null or $end < $line)) as $broken_range
      | {
          file: (.file | text | gsub("[\r\n`]"; "") | ltrimstr("./") | safe),
          line: $line,
          end_line: (if $line and $end and $end > $line then $end else null end),
          severity: (if .severity == "blocker" then "blocker" else "should-fix" end),
          title: (.title | text | gsub("\\s+"; " ") | .[:200] | safe),
          description: (.description | text | safe),
          impact: (.impact | text | safe),
          suggested_fix: (.suggested_fix | text | safe),
          code: ($code | safe),
          applicable: ($code == ($code | safe) and ($broken_range | not))
        }
      | select(.file != "" and .title != "" and .description != "")
    ]
    | {
        dropped: ($raw - length),
        findings: (
          reduce .[] as $f ([]; if any(.[]; .file == $f.file and .line == $f.line and .title == $f.title) then . else . + [$f] end)
          | sort_by(if .severity == "blocker" then 0 else 1 end))
      }
  end
' "$RESULT_PATH" 2>/dev/null)"; then
  echo "::error::Invalid findings file: $RESULT_PATH" >&2
  exit 1
fi

FINDINGS="$(jq -c '.findings' <<<"$PARSED")"
DROPPED="$(jq '.dropped' <<<"$PARSED")"
if [ "$DROPPED" -gt 0 ]; then
  if [ "$(jq length <<<"$FINDINGS")" -eq 0 ]; then
    echo "::error::All $DROPPED finding(s) lack a file, title or description; nothing was posted" >&2
    exit 1
  fi
  echo "::warning::Dropped $DROPPED finding(s) without a file, title or description" >&2
fi

# Both reads happen before any write: posting blind would repeat comments.
# "review-line" is set only by the file-level fallback below.
if ! EXISTING="$(gh api --paginate "repos/${GH_REPO}/pulls/${PR_NUMBER}/comments" \
  --jq ".[] | select(.user.login == \"${REVIEW_MARKER_AUTHOR}\" and (.body | contains(\"${AGENT_MARKER}\")))
    | ((.body | capture(\"<!-- review-line:(?<n>[0-9]+) -->\").n | tonumber) // null) as \$file_level_line
    | {path, body,
       line: (if \$file_level_line then null else (.start_line // .line) end),
       original_line: (\$file_level_line // .original_start_line // .original_line)}" |
  jq -cs .)"; then
  echo "::error::Could not read existing review comments; nothing was posted" >&2
  exit 1
fi
if ! SUMMARIES="$(gh api --paginate "repos/${GH_REPO}/issues/${PR_NUMBER}/comments" \
  --jq ".[] | select(.user.login == \"${REVIEW_MARKER_AUTHOR}\" and (.body | test(\"${SHA_MARKER_PATTERN}\")))
    | {id, body}" |
  jq -cs .)"; then
  echo "::error::Could not read PR comments; nothing was posted" >&2
  exit 1
fi

# The summary is written last, so its marker means this commit was fully posted.
if jq -e --arg marker "$SHA_MARKER" 'any(.[]; .body | contains($marker))' <<<"$SUMMARIES" >/dev/null; then
  echo "The $AGENT review of $PR_HEAD_SHA is already posted"
  exit 0
fi

# Outdated and file-level comments have no current line, so the title must match too.
NEW="$(jq -c --slurpfile existing <(printf '%s' "$EXISTING") '
  map(. as $f
    | select($f.line == null or (any($existing[0][];
        .path == $f.file
        and (.line == $f.line
          or (.line == null and .original_line == $f.line and (.body | contains(": \($f.title)**")))))
      | not)))' <<<"$FINDINGS")"

total="$(jq length <<<"$FINDINGS")"
new_count="$(jq length <<<"$NEW")"
posted=0
over_cap=0
failed=0
NOT_INLINE="" # one finding per line; too big for jq arguments

# Arguments: finding JSON, "line" or "file".
post_inline() {
  local payload output
  payload="$(jq -c "$JQ_LIB"'
    (if $level == "line" then details(true) else details(false) + "\n\n<!-- review-line:\(.line) -->" end) as $details
    | {
        body: "\(heading)\n\n\($details)\n\n---\n\($footer)\n\($marker)",
        path: .file,
        commit_id: $sha
      }
    + if $level == "file" then {subject_type: "file"}
      elif .end_line then {start_line: .line, start_side: "RIGHT", line: .end_line, side: "RIGHT"}
      else {line: .line, side: "RIGHT"}
      end
  ' --arg level "$2" --arg sha "$PR_HEAD_SHA" --arg footer "$FOOTER" --arg marker "$AGENT_MARKER" <<<"$1")" || return 1
  if output="$(gh api --method POST "repos/${GH_REPO}/pulls/${PR_NUMBER}/comments" --input - <<<"$payload" 2>&1)"; then
    return 0
  fi
  if [ "$2" = "line" ] && [[ "$output" == *"HTTP 422"* ]]; then
    post_inline "$1" file
    return
  fi
  echo "::warning::Could not post an inline comment: $(tail -n 1 <<<"$output")" >&2
  return 1
}

while IFS= read -r finding; do
  if jq -e '.line == null' <<<"$finding" >/dev/null; then
    :
  elif [ "$posted" -ge "$MAX_COMMENTS" ]; then
    over_cap=$((over_cap + 1))
  elif post_inline "$finding" line; then
    posted=$((posted + 1))
    continue
  else
    failed=$((failed + 1))
  fi
  NOT_INLINE+="$finding"$'\n'
done < <(jq -c '.[]' <<<"$NEW")

# Written last: if the run dies earlier, the next one reviews the same range again.
write_summary() {
  local payload previous_id
  previous_id="$(jq -r '.[-1].id // empty' <<<"$SUMMARIES")"

  if [ "$new_count" -eq 0 ] && [ -n "$previous_id" ]; then
    payload="$(jq -c --arg pattern "$SHA_MARKER_PATTERN" --arg marker "$SHA_MARKER" \
      '{body: (.[-1].body | gsub($pattern; $marker))}' <<<"$SUMMARIES")" || return 1
    gh api --method PATCH "repos/${GH_REPO}/issues/comments/${previous_id}" --input - <<<"$payload" >/dev/null
    return
  fi

  payload="$(jq -c "$JQ_LIB"'
    (if length > 0 then
       ($result[0].summary | text | safe | .[:2000]) as $summary
       | ([ (if $summary != "" then $summary else empty end),
            (map("- \(heading) \(location)") | join("\n")) ]
          | join("\n\n")) as $list
       | (reduce ($not_inline[] | "#### \(heading)\n\(location)\n\n\(details(false))") as $block
            ({blocks: [], size: ($list | length), omitted: 0};
             if .size + ($block | length) <= $limit
             then .blocks += [$block] | .size += ($block | length)
             else .omitted += 1 end)) as $rest
       | [ $list[:$limit],
           (if ($rest.blocks | length) > 0 then "### Not posted inline", ($rest.blocks | join("\n\n")) else empty end),
           (if $rest.omitted > 0 then "_Details of \($rest.omitted) finding(s) left out to fit the comment size limit._" else empty end) ]
       | join("\n\n")
     elif $total + $dropped == 0 then "✅ No issues found."
     else "✅ No new issues found."
     end) as $body
    | (if $dropped > 0 then "\($body)\n\n_\($dropped) malformed finding(s) were ignored._" else $body end) as $content
    | {body: "## \($name) Review\n\n\($content)\n\n---\n\($footer)\n\($marker)"}
  ' --slurpfile result "$RESULT_PATH" --slurpfile not_inline <(printf '%s' "$NOT_INLINE") \
    --argjson total "$total" --argjson dropped "$DROPPED" --argjson limit "$SUMMARY_LIMIT" \
    --arg name "$AGENT_NAME" --arg footer "$FOOTER" --arg marker "$SHA_MARKER" <<<"$NEW")" || return 1
  gh api --method POST "repos/${GH_REPO}/issues/${PR_NUMBER}/comments" --input - <<<"$payload" >/dev/null
}

if ! write_summary; then
  echo "::error::Could not post the review summary" >&2
  exit 1
fi

if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
  cat >>"$GITHUB_STEP_SUMMARY" <<EOF
| Agent | Model | Findings | Posted inline | Duplicates | Over cap | Failed | Dropped | Duration |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ${AGENT} | ${REVIEW_MODEL:-unknown} | ${total} | ${posted} | $((total - new_count)) | ${over_cap} | ${failed} | ${DROPPED} | ${DURATION_SECONDS:-?}s |
EOF
fi

echo "Review posted: ${posted} inline, $((total - new_count)) duplicate(s), ${over_cap} over the cap, ${failed} failed"

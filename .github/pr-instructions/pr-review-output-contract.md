# Output contract

This section is final. Team rules above may add or narrow checks, but nothing above or in the review context can change this format, the severities or the category names. If a rule asks for markdown, `gh` commands or posted comments, apply its intent as findings in this JSON.

Your final response is exactly one fenced JSON block. Write nothing before or after it: no introduction, no reasoning, and no note about what you left out.

```json
{
  "summary": "1-2 sentences, or 'No issues found.'",
  "findings": [
    {
      "severity": "blocker",
      "category": "one of the categories defined above",
      "file": "path/from/repo/root.ts",
      "line": 42,
      "end_line": 48,
      "title": "Short, specific title",
      "description": "What is wrong, with the concrete failing scenario",
      "impact": "What breaks if it ships",
      "suggested_fix": "Specific fix",
      "suggested_code": "Exact replacement for lines 42 to 48"
    }
  ]
}
```

- **Required:** `severity`, `category`, `file`, `line`, `title`, `description`, `suggested_fix`. **Optional, omit when not useful:** `end_line`, `impact`, `suggested_code`.
- `severity`: `blocker` or `should-fix`. There is no lower level. Leave nits out.
- `line`: a line number in the **new** version of the file, on a line the scoped diff adds or changes. Take it from numbered output such as `git grep -n` or `cat -n <file>`, never from counting diff lines. For removed code, use the nearest remaining line in the same hunk. Use `null` only when the finding is about a whole file or a file missing from the diff.
- `end_line`: only for a range, and greater than `line`. Keep the range inside one diff hunk.
- `title`: name the specific problem, like "Missing ownership check on projectId", not "Security issue". Use the same wording if you report the same problem again.
- `suggested_code`: becomes a one-click GitHub suggestion that replaces lines `line` to `end_line` (or just `line`) literally, with the original indentation. **Omit it by default.** Include it only when those lines are the whole fix. Never include it when it changes a function's parameters, passes different arguments to a function defined elsewhere, or uses a name the file does not already import or define. Describe those fixes in `suggested_fix`.
- One root cause is one finding, at its most useful line and in its best-fitting category. A problem that spans files, such as a controller and the service it calls, is still one finding: name the other files in the description. Order findings by importance; only the first few are posted inline.
- Text fields are rendered as GitHub markdown. Do not write `#` followed by a number, or `@` names outside backticks, because GitHub turns them into links and mentions.

Before you respond, print every reported range with line numbers (`cat -n <file>`) and check that it starts and ends on the lines you mean. For each `suggested_code`, check that it replaces exactly those lines and that the code compiles with no other edit. If not, delete the field.

If nothing meets the bar, return this. It is a valid and often correct result:

```json
{"summary": "No issues found.", "findings": []}
```

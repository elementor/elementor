# manage-classes

> Audience: external  
> Module: `modules/mcp/abilities/manage-classes-ability.php`  
> Related: [../resources.md](../resources.md), [build-composition.md](build-composition.md), [../../global-classes/api.md](../../global-classes/api.md)

## What it is

Ability ID: **`elementor/manage-classes`**

Bulk CRUD for global CSS classes on the active kit. Raw CSS → `Css_Converter` → style props.

## Public API

| Symbol | Signature | Purpose |
|--------|-----------|---------|
| `Manage_Classes_Ability` | `execute( array $input ): array` | `operations[]`: `create` \| `update` \| `delete` |
| Ability ID | `elementor/manage-classes` | Stable MCP host identifier |

Verified: `manage-classes-ability.php`.

## When to use it

- Before `build-composition` — create reusable classes referenced in the `classes` map
- To update class styles from agent-generated CSS
- To delete unused classes (destructive — confirm with user)

Always read `elementor://global-classes` first to avoid duplicate labels and to get internal ids for update/delete.

## Key concepts

### Input

| Field | Required | Description |
|-------|----------|-------------|
| `operations` | yes | Array of 1–50 operation objects |

### Operation shapes

| action | Required fields | Notes |
|--------|-----------------|-------|
| `create` | `label`, `css` | Server generates internal `g-*` id |
| `update` | `id` or `label` | `id` from `elementor://global-classes` key. Optional `css`, `mode`; `label` is renamed when both are sent |
| `delete` | `id` or `label` | Removes class from kit |

### css format

Plain CSS string. Supports `&:hover` / `&:focus` / `&:active` nesting and `@media(--breakpoint)` blocks. Declarations outside a `@media` block target desktop.

```json
{
  "action": "create",
  "label": "hero-heading",
  "css": "font-size: 3.5rem; color: var(--brand-primary); &:hover { color: #000; } @media(--mobile) { font-size: 2rem; }"
}
```

- Use variable **labels** in `var(--label)` — must exist in `elementor://global-variables`
- Invalid variable references → `invalid_css` error
- Shorthand may produce `custom_css` fallback (base64-stored)

### Update mode

| mode | Behavior |
|------|----------|
| `patch` (default) | Merges into existing variants. `prop: null` removes a prop; `all: null` wipes the variant |
| `replace` | Discards existing variants **only for the breakpoints present in `css`**, then stores the new ones. `null` values have no effect |

Breakpoints absent from `css` are kept in both modes. To clear a breakpoint, send an empty block for it, e.g. `@media(--mobile) { }`.

| `css` on update | Result |
|-----------------|--------|
| Omitted | Variants are kept (label-only update) |
| `""` with `replace` | Every variant is cleared |
| `""` with `patch` | Variants are kept |

`manage-default-styles` and `manage-elements` (`style` + `style_apply_mode`) follow the same rules, except that `manage-default-styles` rejects an omitted `css`, or `""` with `patch`.

### Label-based references elsewhere

In `build-composition` and `manage-elements`, reference classes by **label** only:

```json
"classes": { "hero-title": ["hero-heading", "text-muted"] }
```

Internal `g-*` ids are for update/delete operations only.

### Duplicate labels

Duplicate labels on create/update are auto-renamed with a `DUP_` prefix via `Global_Classes_Labels::generate_unique_label()`. Response includes `modified_label: { original, modified }` when renamed.

### Output

```json
{
  "status": "completed",
  "results": [
    { "index": 0, "action": "create", "status": "ok", "id": "g-abc123", "label": "hero-heading" }
  ],
  "order": ["g-abc123", "g-existing"]
}
```

Per-operation errors include `index`, `action`, `code`, `message`. Batch continues on individual failures.

### Limits

- Max **50** operations per request (`batch_size_exceeded` beyond that)
- Kit max items: `Global_Classes_REST_API::MAX_ITEMS` — overflow creates rejected with `global_classes_limit_exceeded`

## Extension

N/A — kit-scoped CRUD. Class structure validated through `Style_Parser` + `Style_Schema`. See [../../global-classes/api.md](../../global-classes/api.md) for REST equivalent.

## Internals

- Repository: `Global_Classes_Repository` on active kit
- CSS → variant via `Css_Converter` (`Converter_Registry_Factory`, `Expander_Registry_Factory`, `Variable_Prop_Value_Transformer`)
- Desktop breakpoint variant: `meta.breakpoint: desktop`
- Clears Elementor file cache after mutations

## See also

- [../composition-workflow.md](../composition-workflow.md) — step 4
- [build-composition.md](build-composition.md) — attaching classes by label
- [../../global-classes/data-model.md](../../global-classes/data-model.md) — label vs id

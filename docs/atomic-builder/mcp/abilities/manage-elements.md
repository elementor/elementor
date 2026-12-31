# manage-elements

> Audience: external  
> Module: `modules/mcp/abilities/manage-elements-ability.php`  
> Related: [build-composition.md](build-composition.md), [get-widget-schema.md](get-widget-schema.md), [../../css-converter/overview.md](../../css-converter/overview.md)

## What it is

Ability ID: **`elementor/manage-elements`**

Surgical edits on existing v4 elements by element ID: update settings/style/classes, delete, move, duplicate, add a repeater item. Permission: `edit_posts`.

## Public API

| Symbol | Signature | Purpose |
|--------|-----------|---------|
| `Manage_Elements_Ability` | `execute( array $input ): array` | `action`: `update` \| `delete` \| `move` \| `duplicate` \| `add_item` |
| Ability ID | `elementor/manage-elements` | Stable MCP host identifier |

Verified: `manage-elements-ability.php`.

## When to use it

- After `build-composition` — tweak settings/styles on returned element IDs
- Update a single element without rebuilding a subtree
- Reparent (`move`) or clone (`duplicate`) elements
- Remove elements (`delete`)

For new multi-element layouts, prefer [build-composition.md](build-composition.md).

## Key concepts

### Common input

| Field | Required | Description |
|-------|----------|-------------|
| `action` | yes | `update`, `delete`, `move`, `duplicate`, or `add_item` |
| `post_id` | yes | WordPress post ID |
| `element_id` | yes | Target element ID in the document tree |

### action: update

Requires at least one of `settings`, `editor_settings`, `style`, `classes`, `interactions`, or `widget`.

| Field | Description |
|-------|-------------|
| `settings` | Partial plain settings map — merged onto existing (same shape as `element_config` in build-composition) |
| `style` | Raw CSS declarations; `null` resets a property |
| `style_apply_mode` | `patch` (default) or `replace`. Same rules as [manage-classes update mode](manage-classes.md#update-mode): `replace` rewrites only the breakpoints present in `style`, and `""` with `replace` clears every local variant. V3 widgets: `replace` clears every style setting the widget exposes, on all breakpoints |
| `classes` | Array of global class **labels** to attach (prepended to existing) |
| `widget` | Composite widget roots only: `{ presets?: { <preset id>: <option id> \| null }, settings?: { <setting key>: <plain value> \| null } }`. Merges onto stored choices and settings; `null` resets a key to its default without changing parts or local styles |

Schema source: `elementor/get-widget-schemas` for the element's widget type.

### action: delete

Removes the element and descendants via `Document_Mutator::remove()`.

### action: move

| Field | Required | Description |
|-------|----------|-------------|
| `new_parent_id` | yes | Target parent element ID or `document` for root |
| `index` | no | Insertion index within parent; `null` = append |

### action: duplicate

Clones the element subtree with fresh IDs, inserted immediately after the source.

### action: add_item

Adds an item to a composite widget's repeater, after the last one, built from the repeater's prototype like the editor's Add button. It works on an empty list too. `element_id` is the widget root, and the result has the item's ID in `new_element_id`; use `move` to reorder it.

| Field | Required | Description |
|-------|----------|-------------|
| `repeater` | yes | Repeater ID, from the widget's `repeaters` in `elementor://composite-widgets` |

### Composite widgets (`e_composite_widgets`)

A widget's parts are closed: only `update` works on them. Repeater items are the exception: an item root (`repeater` in `get-page-structure`) can be deleted or duplicated within the repeater's `min` and `max`, and moved inside its own list (`new_parent_id` = the container part's element ID). `add_item` on the widget root adds one. When a repeater `follows` another, the paired items (same position) change together, whichever one is targeted; the result lists them in `linked_items`, and the followed repeater's `min` and `max` apply. The rule lives in `Closed_Structure::get_structure_edit_error()`.

On a widget root (the element carrying `widget` in `get-page-structure`), `action: update` accepts `widget: { presets, settings }` to switch preset options or change widget-level settings after insertion. Values use the same plain shape as `element_config.<id>.presets` / `.settings` and `get-page-structure`. Unspecified keys stay as they are, `null` resets a key to its default, and unknown presets/options/settings or invalid values are skipped with the same warnings as at insertion (`widget_preset_not_found`, `widget_preset_option_not_found`, `widget_setting_not_found`, `widget_setting_invalid`). Sending `widget` on a non-widget element or a widget part fails with `elementor_invalid_widget_instance`.

### Output (success)

```json
{
  "status": "ok",
  "post_id": 123,
  "element_id": "abc456",
  "version": "2026-07-26 09:00:00",
  "warnings": ["Optional non-fatal notices"]
}
```

### v4-specific: CSS converter dependency

Despite operating on "elements" generically, **`update` with `style` or `classes` depends on the AtomicWidgets CSS converter stack**:

- `Css_Converter`
- `Converter_Registry_Factory`
- `Expander_Registry_Factory`
- `Variable_Prop_Value_Transformer`

These convert raw CSS to native v4 style props (same pipeline as `build-composition` and `manage-classes`). This is why the ability is documented under v4 MCP — it does not apply to legacy v3 widget styling paths.

Settings merge uses `Element_Config_Applier` + `Plain_Values_Resolver`. Class attachment uses `Class_Applier` + `Global_Classes_Repository`.

### Errors

- `invalid_input` — missing/invalid fields
- `elementor_forbidden` — no edit permission
- `elementor_not_found` — element or document not found
- `elementor_widget_structure_closed` — a structural edit inside a composite widget, or a repeater item moved out of its list
- `elementor_widget_repeater_limit` — adding, deleting or duplicating a repeater item would go below `min` or above `max`
- `elementor_invalid_widget_instance` — `widget` sent on a non-widget element, a widget part, an unregistered widget root, or with an invalid shape / over-limit settings; or `add_item` on such an element, with an unknown `repeater`, or on a list whose container part is hidden

## Extension

N/A — consume via MCP host. Element types must resolve through `Widget_Type_Resolver` (v4 atomic widgets).

## Internals

- Document resolution: `get_doc_or_auto_save()` fallback chain
- Tree mutation: `Document_Mutator` (`remove`, `move`, `duplicate`, `save_as_draft`)
- Update path reuses `Build_Composition` appliers on a single-element ref index
- Clears file cache after save

## See also

- [build-composition.md](build-composition.md) — create elements first
- [manage-classes.md](manage-classes.md) — create global classes before attaching
- [../../css-converter/pipeline.md](../../css-converter/pipeline.md) — converter internals

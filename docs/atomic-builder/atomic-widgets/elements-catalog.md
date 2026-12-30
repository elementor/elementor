# Elements catalog (snapshot)

> Audience: both
> Module: `modules/atomic-widgets/elements/`
> Related: [authoring-widgets.md](authoring-widgets.md), [../mcp/abilities/get-widget-schema.md](../mcp/abilities/get-widget-schema.md)

## What it is

Snapshot of built-in atomic types from `module.php`. For authoring see [authoring-widgets.md](authoring-widgets.md). For live schemas use MCP `get-widget-schemas` / `list-widget-schemas`.

## When to use it

- Quick lookup of type strings (`e-heading`, `e-flexbox`, …)
- Container nesting constraints
- `llm_guidance` fields in MCP widget schemas

## Key concepts

### Type strings

Atomic types use `e-*` ids. These are **not** global-class labels — use labels like `wc26-gold` for class references.

### Nesting fields

| Field | Source | Meaning |
|-------|--------|---------|
| `allowed_child_types` | `define_allowed_child_types()` | Whitelist; **empty = any child allowed** |
| `allowed_parents` | Derived at schema build | Inverse index from parent whitelists |
| `required_direct_children` | `default_children` with `meta.required` | Child types that must exist |

MCP `llm_guidance` keys (via `Llm_Guidance_Builder`):

| Key | Content |
|-----|---------|
| `can_have_children` | `true` when `meta.is_container` |
| `nesting.allowed_child_types` | From parent config |
| `nesting.allowed_parents` | Computed parents index |
| `required_direct_children` | Required default child types |
| `default_styles` | Resolved base style props |
| `default_settings` | `base_settings` from element config |

## Extension

Register types per [authoring-widgets.md](authoring-widgets.md). Override `define_allowed_child_types()` to publish nesting rules.

## Internals

### SNAPSHOT — built-in types

| Type | Kind | Container | Allowed children | Notes |
|------|------|-----------|------------------|-------|
| `e-div-block` | element | yes | any | Generic block |
| `e-flexbox` | element | yes | any | Flex layout |
| `e-grid` | element | yes | any | Grid layout |
| `e-heading` | widget | no | — | Twig; `tag` h1–h6 |
| `e-paragraph` | widget | no | — | Rich text |
| `e-button` | widget | no | — | |
| `e-image` | widget | no | — | |
| `e-svg` | widget | no | — | |
| `e-divider` | widget | no | — | |
| `e-youtube` | widget | no | — | |
| `e-self-hosted-video` | widget | no | — | |
| `e-google-maps` | widget | no | — | `<iframe>` embed; extends `Atomic_Map_Base` with the `google` map provider |
| `e-accordion` | element | yes | `e-accordion-item` | Default: 2 items, first open |
| `e-accordion-item` | element | yes | `e-accordion-item-head`, `e-accordion-item-content` | `<details>`; permanently locked |
| `e-accordion-item-head` | element | yes | `e-accordion-item-title`, `e-accordion-item-icon` | `<summary>`; permanently locked |
| `e-accordion-item-title` | element | yes | any | Tag from root's `title_tag` setting |
| `e-accordion-item-icon` | element | yes | any | Decorative (`aria-hidden`); shown/hidden via root's `show_icon`; seeds an `e-svg` child with `assets/images/chevron-down.svg` |
| `e-accordion-item-content` | element | yes | any | Collapsible body |
| `e-tabs` | element | yes | any | Default: menu + content area |
| `e-tabs-menu` | element | yes | `e-tab`, `container` | Tab triggers |
| `e-tab` | element | no | — | Single tab trigger |
| `e-tabs-content-area` | element | yes | `e-tab-content`, `container` | Tab panels wrapper |
| `e-tab-content` | element | yes | any | Panel body |
| `e-menu` | element | yes | `e-menu-items`, `e-menu-toggle` | `<nav>`; collapses into the toggle at the chosen site breakpoint, always (`desktop`, or `widescreen` when the site has it) or never (`none`); a saved breakpoint the site no longer has resolves to the next smaller one, then `none`; default: items + toggle |
| `e-menu-items` | element | yes | `e-menu-entry` | `<ul>` of entries; permanently locked |
| `e-menu-entry` | element | yes | `e-menu-item`, `e-menu-submenu-trigger`, `e-menu-submenu` | `<li>`; permanently locked; boolean `submenu` setting adds the trigger after the item and the Submenu after the trigger (children dependencies), and stashes both when off |
| `e-menu-item` | element | yes | any | Link inside an entry; permanently locked |
| `e-menu-toggle` | element | yes | `e-menu-toggle-closed`, `e-menu-toggle-open` | `<button>` that opens and closes the collapsed menu; permanently locked |
| `e-menu-toggle-closed` | element | yes | any | Shown while the menu is closed; seeds an `e-svg` icon child (`fa-solid fa-bars`); permanently locked |
| `e-menu-toggle-open` | element | yes | any | Shown while the menu is open; seeds an `e-svg` icon child (`fa-solid fa-xmark`); permanently locked |
| `e-form` | element | yes | any | Pro + `e_pro_atomic_form` |
| `e-form-success-message` | element | yes | `e-paragraph` | Required child of `e-form` |
| `e-form-error-message` | element | yes | `e-paragraph` | Required child of `e-form` |
| `e-form` (promotion) | element | — | — | Free sites: placeholder |
| `e-collection-loop` | element | — | — | Free sites: Pro promotion |
| `e-carousel` (promotion) | element | — | — | Free sites: Pro promotion (`Carousel_Promotion`) |
| `e-menu-submenu-trigger` (placeholder) | element | yes | any | `Atomic_Menu_Submenu_Trigger_Promotion`; registered under `e_atomic_elements` with or without Pro, so saved data survives; replaced by Pro's type when present |
| `e-menu-submenu` (placeholder) | element | yes | any | `Atomic_Menu_Submenu_Promotion`; same registration as the trigger placeholder |

### SNAPSHOT — Pro carousel (atomic)

Registered by `elementor-pro/modules/atomic-carousel/module.php` when Pro, license feature `atomic-carousel`, Core `>= 4.4`, and `e_atomic_elements` are active. No separate carousel experiment.

| Type | Kind | Container | Allowed children | Notes |
|------|------|-----------|------------------|-------|
| `e-carousel` | element | yes | `e-carousel-viewport`, `e-carousel-arrow-prev`, `e-carousel-arrow-next`, `e-carousel-pagination`, `e-carousel-autoplay-button` | Root; default 4 slides |
| `e-carousel-viewport` | element | yes | `e-carousel-container` | Required child of root |
| `e-carousel-container` | element | yes | `e-carousel-slide` | Slides track; gap drives `--e-carousel-gap` |
| `e-carousel-slide` | element | yes | any | Locked in structure |
| `e-carousel-arrow-prev` | element | yes | any | Optional; stashed when `show_arrows` off |
| `e-carousel-arrow-next` | element | yes | any | Optional; stashed when `show_arrows` off |
| `e-carousel-pagination` | element | yes | `e-carousel-dot` | Optional; stashed when pagination `none` |
| `e-carousel-dot` | element | no | — | Prototype; runtime clones per snap |
| `e-carousel-autoplay-button` | element | no | — | When autoplay + `show_autoplay_button` |

| Site | License `atomic-carousel` | `e_atomic_elements` | Registers |
|------|---------------------------|---------------------|-----------|
| Free | — | active | Core promotion stub only |
| Pro | yes | active | Full carousel tree |
| Pro | no | active | Nothing (module constructor returns early) |

Implementation notes: `elementor-pro/docs/modules/atomic-carousel/module.md`.

### SNAPSHOT — Pro menu Submenu (atomic)

Registered by `elementor-pro/modules/atomic-menu/module.php` when Core `>= 4.5` has `Atomic_Menu_Entry::SUBMENU_PROP` and `e_atomic_elements` is active, with any license state. A license that is neither active nor expired only locks adding new Submenus in the editor.

| Type | Kind | Container | Allowed children | Notes |
|------|------|-----------|------------------|-------|
| `e-menu-submenu-trigger` | element | yes | `e-menu-submenu-trigger-closed`, `e-menu-submenu-trigger-open` | Button after the entry's item; locked in structure |
| `e-menu-submenu-trigger-closed` | element | yes | any | Shown while the Submenu is closed; seeds an `e-svg` chevron |
| `e-menu-submenu-trigger-open` | element | yes | any | Shown while the Submenu is open; seeds an `e-svg` chevron |
| `e-menu-submenu` | element | yes | any | Panel after the trigger; settings `position-relative-to`, `horizontal-alignment` |

Editor contract: the canvas re-renders into the same nodes, so Core's `e-menu` preview handler dispatches `elementor/menu/submenu/replace` on the menu element (once per frame, only when it holds a Submenu) after a descendant renders, styles reach the preview head, or the menu is resized. Pro recomputes the open Submenu's placement.

| Site | `e_atomic_elements` | Registers |
|------|---------------------|-----------|
| Free | active | Core placeholders only |
| Pro with the Submenu module | active | Pro Submenu types (replace the placeholders) |
| Pro without the Submenu module | active | Core placeholders only |

### SNAPSHOT — Pro form field widgets

Registered by `elementor-pro/modules/atomic-form/module.php` when Pro + `e_pro_atomic_form` active:

| Type | Notes |
|------|-------|
| `e-form-input`, `e-form-label`, `e-form-textarea`, `e-form-submit-button`, `e-form-checkbox`, `e-form-radio-button` | Core form fields |
| `e-form-date-picker`, `e-form-time-picker`, `e-form-select`, `e-form-file-upload` | Core ≥ 4.1 |
| `e-form-hidden` | Hidden field; must be inside `e-form`; no count limit |
| `e-form-honeypot` | Honeypot spam protection; must be inside `e-form`; max 1 per form |
| `e-form-recaptcha-score` | Score-based reCAPTCHA (Enterprise) spam protection; must be inside `e-form`; max 1 per form; credentials are global (Settings > Integrations) |

| Site | `e_pro_atomic_form` | Registers |
|------|---------------------|-----------|
| Free | — | Promotion stubs only |
| Pro | active | Core form elements + Pro field widgets |
| Pro | inactive | Nothing |

**Tabs rule:** count of `e-tab` must equal count of `e-tab-content`; index N pairs trigger N with panel N.

**Form required children:** `e-form-success-message` and `e-form-error-message`, each requiring `e-paragraph`.

### Allowed parents (derived)

| Child | Parents |
|-------|---------|
| `e-accordion-item` | `e-accordion` |
| `e-accordion-item-head` | `e-accordion-item` |
| `e-accordion-item-content` | `e-accordion-item` |
| `e-accordion-item-title` | `e-accordion-item-head` |
| `e-accordion-item-icon` | `e-accordion-item-head` |
| `e-tab` | `e-tabs-menu` |
| `e-tab-content` | `e-tabs-content-area` |
| `e-menu-entry` | `e-menu-items` |
| `e-menu-item` | `e-menu-entry` |
| `e-menu-items` | `e-menu` |
| `e-menu-toggle` | `e-menu` |
| `e-menu-toggle-closed` | `e-menu-toggle` |
| `e-menu-toggle-open` | `e-menu-toggle` |
| `e-menu-submenu-trigger` | `e-menu-entry` |
| `e-menu-submenu` | `e-menu-entry` |
| `e-menu-submenu-trigger-closed` | `e-menu-submenu-trigger` |
| `e-menu-submenu-trigger-open` | `e-menu-submenu-trigger` |
| `e-paragraph` | `e-form-success-message`, `e-form-error-message` |
| `e-carousel-viewport` | `e-carousel` |
| `e-carousel-container` | `e-carousel-viewport` |
| `e-carousel-slide` | `e-carousel-container` |
| `e-carousel-arrow-prev` | `e-carousel` |
| `e-carousel-arrow-next` | `e-carousel` |
| `e-carousel-pagination` | `e-carousel` |
| `e-carousel-dot` | `e-carousel-pagination` |
| `e-carousel-autoplay-button` | `e-carousel` |

## See also

- [authoring-widgets.md](authoring-widgets.md) — registration
- [overview.md](overview.md) — widget vs element
- [../mcp/composition-workflow.md](../mcp/composition-workflow.md)
- [../components/nesting-rules.md](../components/nesting-rules.md)

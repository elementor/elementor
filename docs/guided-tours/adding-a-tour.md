# Adding a guided tour

Guided tours are defined in the private `elementor/editor-assets` repository and rendered by Elementor Core (`modules/guided-tours`).

Prefer **editor-assets-only** changes. Touch Core only when you need a new screen type or new runtime behavior.

## Add a tour in editor-assets

1. Create `src/tours/<tour-name>.json` (lowercase, hyphens; e.g. `editor-form-widget.json`).
2. Register it in `src/tours/index.json`.
3. Import the JSON in the repo root `index.js` and add it to the `processTours()` map (same pattern as `admin-navigation`).
4. Run `npm run test:schema`.

The deployed index is at `https://assets.elementor.com/tours/index.json`. Each `file` path is relative to that host.

### Index registration

```json
{
  "tours": {
    "example-tour": {
      "file": "tours/example-tour.json",
      "is_active": true
    }
  }
}
```

### Tour JSON

```json
{
  "id": "example-tour",
  "version": 1,
  "is_active": true,
  "screens": ["dashboard"],
  "roles": ["administrator"],
  "steps": [
    {
      "id": "example-step",
      "screen": "dashboard",
      "selector": "#example-target",
      "title": "Example",
      "description": "Describe the highlighted UI.",
      "side": "right"
    }
  ]
}
```

Both `is_active` values must be `true` to run the tour. Set either to `false` to disable it remotely.

| Field | Notes |
| --- | --- |
| `id` | Must match the key in `index.json`. |
| `version` | Integer. Increment to show the tour again after `completed` or `dismissed`. |
| `screens` | Where Core enqueues tour assets. |
| `roles` | WordPress roles (e.g. `administrator`). |
| `steps` | Ordered steps; see below. |
| `launch_modes` | Optional. `auto` (Core may launch it: invitation or resume), `menu` (listed under **Take a tour**). Defaults to both. |
| `restart_label` | Optional. Menu label; defaults to `Take a tour`. |
| `required_experiments` | Optional. Experiment names that must all be active; otherwise the tour is ignored everywhere (no launch, no menu entry). |
| `invitation` | Optional. `selector`, `title`, `description`, `start_label`, `dismiss_label`. Shown instead of step 1 while the user has no progress. |
| `completion` | Optional. `title`, `description`, `cta_label`, optional `cta_target` (admin-relative URL, or `open-ai-panel`, `open-my-widgets`, `open-atomic-elements`, `open-legacy-elements`) and `image` (https). Modal shown after the last step. |

### Steps

Required on each step: `id`, `screen`, `selector`, `title`, `description`, `side` (`top`, `right`, `bottom`, `left`; horizontal sides flip in RTL).

Optional: `next_url` — admin-relative path (e.g. `options-general.php`). On **Next**, progress is saved and the browser navigates to that URL. Use for multi-page admin flows (see `admin-navigation`).

Optional (editor only): `action` — runs before the step is shown so it can mount its own target. Allowed values: `open-atomic-elements`, `open-my-widgets`, `open-legacy-elements`. Any other value is dropped. The panel state from before the tour is restored on close and before the completion modal.

Use stable selectors. The runtime waits up to five seconds per target and skips missing elements. A comma-separated selector highlights the union of all matching elements.

**Stable editor anchors** (prefer these over class names):

| Anchor | Target |
| --- | --- |
| `#ele-add-element` | Add element button |
| `#e-editor-design-system`, `#e-editor-components` | Design system, Components |
| `#e-editor-site-content`, `#e-editor-theme-builder` | Site content, Theme builder |
| `#e-editor-page-settings`, `#e-editor-history` | Page settings, History |
| `#e-editor-angie` | Angie (AI) |
| `[data-guided-tour="atomic-elements-switch"]`, `[data-guided-tour="legacy-elements-switch"]` | Atomic / Legacy panel switch |
| `[data-guided-tour="elements-tab"]`, `[data-guided-tour="my-widgets-tab"]` | Atomic panel tabs |

**Elementor editor widgets** in the panel:

```text
#elementor-panel-elements-wrapper .elementor-element[data-library-element-type="<widget-name>"]
```

Example: `form` (Elementor Pro Form widget). Category headers use selectors such as `#elementor-panel-category-pro-elements`.

## Screen IDs

| Context | `screen` value |
| --- | --- |
| wp-admin | WordPress `get_current_screen()->id` (e.g. `dashboard`, `options-general`, `options-reading`) |
| Elementor editor | `elementor-editor` (constant in Core; all editor steps usually share this screen) |

The tour-level `screens` list must include every screen where the tour should load. Runtime resume logic only shows steps whose `screen` matches the current screen and saved progress.

## Launching and restarting

- **wp-admin:** an `auto` tour starts (or shows its invitation) on its screens and resumes across screens from saved progress. **Take a tour** in the Editor One secondary bar lists `menu` tours that have at least one non-editor screen.
- **Editor:** the only automatic launch is the invitation, shown while the user has no progress. The editor never auto-starts or resumes: once a tour is `in_progress`, `dismissed` or `completed`, it opens only from **Help → Take a tour**, which lists `menu` tours whose `screens` include `elementor-editor` and restarts them in place (no reload). An editor tour without an `invitation` starts at step 1 on the first editor load instead.

## One tour per screen (current limitation)

`get_eligible_tour()` returns the **first** active tour in `index.json` that matches the current screen and role.

Only one tour launches automatically per screen. To ship a new auto-launched tour, either:

- set `is_active: false` on the other tour(s) for that screen, or
- order entries in `index.json` so the intended tour is first.

Menu tours are not limited: every eligible `menu` tour is listed under **Take a tour**.

## Examples in editor-assets

| Tour | Purpose |
| --- | --- |
| `admin-navigation` | Multi-screen wp-admin flow with `next_url` |
| `editor-experience` | Editor invitation, top bar anchors, panel `action` steps, completion modal; gated by `required_experiments` |

## Local development

Reset user progress via user meta `elementor_guided_tours`, or bump the tour `version`, before re-testing. Closing the tour with **X** saves `dismissed` so it does not reopen on every load until the version changes. In the editor, **Help → Take a tour** restarts a `menu` tour without resetting anything by hand.

For editor tours, Core waits for preview load and a visible panel before showing the invitation (`modules/guided-tours/assets/js/editor-readiness.js`). A **Take a tour** click before that starts the tour right away.

## When Core changes are required

| Need | Location |
| --- | --- |
| New screen / enqueue context | `modules/guided-tours/module.php` |
| New JS behavior (navigation, timing, UI) | `modules/guided-tours/assets/js/guided-tours.js` |
| JSON on supported screens | No Core change |

Driver assets live under `assets/lib/driver/`. Enqueue version is `DRIVER_ASSET_VERSION` in `module.php`, not a separate `version.json` file.

## Further reading

Agent workflow: the `elementor-guided-tours` skill in the `cursor-editor` plugin of `elementor/elementor-cursor-marketplace`.

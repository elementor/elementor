# MENU GUIDE (e-menu)

Use `e-menu` for every navigation, dropdown or hamburger. Build the whole menu in one call.

## Structure

```
e-menu                        root <nav>. Settings: menu-name, collapse-breakpoint, open-submenus-on, collapsed-position
├─ e-menu-items               exactly 1. Holds 1+ e-menu-entry
│  └─ e-menu-entry            one per link. Setting: submenu. Holds exactly 1 e-menu-item
│     ├─ e-menu-item          exactly 1. Setting: link. Holds the label, e.g. e-paragraph
│     └─ e-menu-submenu       Pro, only when submenu is true. Holds sub-links
└─ e-menu-toggle              exactly 1. Holds e-menu-toggle-closed and e-menu-toggle-open, each with an e-svg
```

The server adds `e-menu-submenu-trigger` when `submenu` is true. Do not write it.

## Required

- `menu-name` on `e-menu`, e.g. "Main".
- `link` on every `e-menu-item`.
- `label-open` and `label-close` on `e-menu-toggle`, in the page language.
- Both toggle states.
- At least one entry, each holding exactly one `e-menu-item`.

## Forbidden

- `e-menu-submenu` on an entry whose `submenu` is not true.
- A second `e-menu-items`, `e-menu-toggle` or `e-menu-item` in one parent.
- A link on content inside an `e-menu-item` that has a `link`.
- Hand-written ARIA, roles or open/close behavior; values outside the schema.

## Header

Add a header only if the prompt mentions a header, logo or CTA. Otherwise the menu is the flat root.

```xml
<e-flexbox configuration-id="header">
  <e-heading configuration-id="brand"></e-heading>
  <e-menu configuration-id="menu">...</e-menu>
  <e-button configuration-id="cta"></e-button>
</e-flexbox>
```

Header: `display: flex; align-items: center; gap: 1.5rem;`. Menu: `flex: 1 1 auto; justify-content: flex-end;`.

## Skeleton

Icon names are examples; copy `value` and `library` from `elementor/find-icons`.

```xml
<e-menu configuration-id="menu">
  <e-menu-items configuration-id="items">
    <e-menu-entry configuration-id="entry-home"><e-menu-item configuration-id="item-home"><e-paragraph configuration-id="text-home"/></e-menu-item></e-menu-entry>
    <e-menu-entry configuration-id="entry-services"><e-menu-item configuration-id="item-services"><e-paragraph configuration-id="text-services"/></e-menu-item><e-menu-submenu configuration-id="submenu-services"><e-paragraph configuration-id="sub-branding"/></e-menu-submenu></e-menu-entry>
  </e-menu-items>
  <e-menu-toggle configuration-id="toggle">
    <e-menu-toggle-closed configuration-id="toggle-closed"><e-svg configuration-id="icon-closed"/></e-menu-toggle-closed>
    <e-menu-toggle-open configuration-id="toggle-open"><e-svg configuration-id="icon-open"/></e-menu-toggle-open>
  </e-menu-toggle>
</e-menu>
```

```json
{
  "menu": { "menu-name": "Main", "collapse-breakpoint": "tablet" },
  "item-home": { "link": { "destination": "/", "isTargetBlank": false, "tag": "a" } },
  "text-home": { "paragraph": "Home" },
  "entry-services": { "submenu": true },
  "item-services": { "link": { "destination": "/services", "isTargetBlank": false, "tag": "a" } },
  "text-services": { "paragraph": "Services" },
  "sub-branding": { "paragraph": "Branding", "link": { "destination": "/services/branding", "isTargetBlank": false, "tag": "a" } },
  "toggle": { "label-open": "Open menu", "label-close": "Close menu" },
  "icon-closed": { "svg": { "value": "fa-solid fa-bars", "library": "fa-solid" } },
  "icon-open": { "svg": { "value": "fa-solid fa-xmark", "library": "fa-solid" } }
}
```

## Styling

Style only these configuration-ids (wildcards like `item-*` are not keys):

`menu`, `items`, `item-home`, `item-services`, `submenu-services`, `toggle`, `icon-closed`, `icon-open`

Structural CSS only; colors and fonts use kit variables (`var(--label)`).

- `items`: `display: flex; align-items: center; gap: 1.5rem;`

## Submenus

- Set `"submenu": true` and write the `e-menu-submenu` with its sub-links in the same call.
- Sub-links: `e-paragraph` with a `link`, inside the submenu. Write real ones; a server-added submenu holds placeholders.
- On `menu_submenu_refused`, resend with flat entries.

## Collapsed layout

Links collapse behind the toggle at `collapse-breakpoint` (`tablet` by default). This recipe is for `tablet`; for another key, use `@media(--<key>)`.

- `items` in `@media(--tablet)`: `flex-direction: column; align-items: stretch; width: max-content; min-width: 220px; gap: 0.25rem;`

## Settings

- `collapse-breakpoint`: `tablet` by default. `desktop` collapses below Widescreen (every width when Widescreen is off). Use `desktop` and `widescreen` only if the prompt asks.
- `open-submenus-on`: `click` (default), `hover`. `collapsed-position`: `overlay` (default), `in-flow`.

## Errors and fixes

A menu left out of a save is not saved, so resend the full Menu in one `build-composition` call. If an old Menu remains, delete it with `elementor/manage-elements` (id from the last `resolved_xml`) after the new one saves.

| Code | Reason text (starts with) | Fix |
|------|---------------------------|-----|
| `menu_structure_element_removed` | "A Menu needs ...", "The <e-menu-toggle> ...", "The Menu already has ..." | Resend with the missing or duplicate part fixed |
| `menu_structure_element_removed` | "A Menu entry needs an <e-menu-item>" | Resend with the label in an `e-menu-item` |
| `menu_structure_element_removed` | "The Submenu of <e-menu-entry ...> is off" | Resend with `submenu: true`, or without the Submenu |
| `menu_submenu_refused` | "Submenu creation is not available" | Resend with flat entries |
| `menu_structure_operation_skipped` | "It is a locked part", "It is the last entry of", "cannot be placed inside" | Do not delete a locked part. Edit it, or move it into an entry or item |
| `menu_toggle_icon_added` | "The <e-menu-toggle-closed> of a Menu had no icon" | Default icon added. Replace via manage-elements if asked |
| Unknown setting or disallowed value | none | Fix that field with `elementor/manage-elements` |

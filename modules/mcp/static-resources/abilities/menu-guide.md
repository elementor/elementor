# MENU GUIDE (e-menu)

Use `e-menu` for every navigation, dropdown or hamburger. Build the whole menu in one call.

## Structure

```
e-menu                  root <nav>
├─ e-menu-items         exactly 1; 1+ entries
│  └─ e-menu-entry      one per top-level link; sub-links are never entries; setting submenu; exactly 1 item
│     ├─ e-menu-item    exactly 1; setting link; holds one e-paragraph label
│     └─ e-menu-submenu Pro, only when submenu is true; holds sub-links
└─ e-menu-toggle       exactly 1; closed and open states, each with an e-svg
```

The server adds `e-menu-submenu-trigger`. Never write it.

## Required

- `menu-name` on `e-menu`.
- `link` on every `e-menu-item`.
- `label-open` and `label-close` on `e-menu-toggle`.
- Both toggle states.

## Forbidden

- `e-menu-submenu` on an entry whose `submenu` is not true.
- A second `e-menu-items`, `e-menu-toggle` or `e-menu-item` in one parent.
- A link inside an `e-menu-item` that has a `link`.
- Hand-written ARIA, roles or open/close behavior; values outside Settings.

## Header

Add a header only if the prompt names a logo, header or CTA; else the menu is the flat root.

```xml
<e-flexbox configuration-id="header">
  <e-heading configuration-id="brand"/>
  <e-menu configuration-id="menu">...</e-menu>
  <e-button configuration-id="cta"/>
</e-flexbox>
```

Header: `display: flex; align-items: center; gap: 1.5rem;`. Menu: `flex: 1 1 auto; justify-content: flex-end;`. Collapsed, the menu is `position: relative` (the open list anchors left); `flex-end` keeps the toggle right.

## Skeleton

Icons: `elementor/find-icons` output.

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
  "item-home": { "link": { "destination": "/", "tag": "a" } },
  "text-home": { "paragraph": "Home" },
  "entry-services": { "submenu": true },
  "item-services": { "link": { "destination": "/services", "tag": "a" } },
  "text-services": { "paragraph": "Services" },
  "sub-branding": { "paragraph": "Branding", "link": { "destination": "/services/branding", "tag": "a" } },
  "toggle": { "label-open": "Open menu", "label-close": "Close menu" },
  "icon-closed": { "svg": { "value": "fa-solid fa-bars", "library": "fa-solid" } },
  "icon-open": { "svg": { "value": "fa-solid fa-xmark", "library": "fa-solid" } }
}
```

## Styling

Required style pass: the bar (`menu`), each item and label (`item-home`, `text-home`...), `toggle`, `icon-closed`, `icon-open`, each card (`submenu-services`). No wildcards.

Hardcode colors, fonts and sizes when the prompt gives them; use kit variables (`var(--label)`) only when the prompt or site asks. Global classes only when asked. Glow (`text-shadow`): plain CSS, kept as custom CSS when the license allows.

## Submenus

- Set `submenu` to true and write the sub-links in the same call. `e-menu-submenu` holds only `e-paragraph` children, each with a `link`, never an `e-menu-entry`. A server-added submenu holds placeholders.

## Collapsed layout

Links collapse behind the toggle at `collapse-breakpoint`. Recipe is for `tablet`; other keys: `@media(--<key>)`.

- `items` in `@media(--tablet)`: `flex-direction: column; width: max-content; min-width: 220px;`

## Settings

- `collapse-breakpoint`: `tablet` by default, or `mobile`, `mobile_extra`, `tablet_extra`, `laptop`, `desktop`, `widescreen`, `none`. `desktop` collapses at every width when Widescreen is off, below Widescreen otherwise. Use `desktop` or `widescreen` only if the prompt asks; else `tablet`.
- `open-submenus-on`: `click` (default), `hover`. `collapsed-position`: `overlay` (default), `in-flow`.

## Errors and fixes

Unsaved menus: resend the full Menu. Delete an old Menu with `elementor/manage-elements` (id from `resolved_xml`) after the new one saves.

| Code | Reason text (starts with) | Fix |
|------|---------------------------|-----|
| `menu_structure_element_removed` | "A Menu needs ...", "The <e-menu-toggle> ...", "The Menu already has ...", "A Menu entry needs an <e-menu-item>" | Resend with the part fixed |
| `menu_structure_element_removed` | "The Submenu of <e-menu-entry ...> is off" | Resend with `submenu: true`, or without the Submenu |
| `menu_submenu_refused` | "Submenu creation is not available" | Resend with flat entries |
| `menu_structure_operation_skipped` | "It is a locked part", "It is the last entry of", "cannot be placed inside" | Edit a locked part, do not delete it; move others into an entry or item |
| `menu_toggle_icon_added` | "The <e-menu-toggle-closed> or <e-menu-toggle-open> of a Menu had no icon" | Default added; replace via manage-elements |

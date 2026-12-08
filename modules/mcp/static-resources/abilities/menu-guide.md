# MENU GUIDE (e-menu)

Read this guide before building anything. Use `e-menu` for every navigation, dropdown or hamburger. Build the whole menu in one call. Set `submenu: true` on every entry that has a dropdown, in the same call as its links; without it the server silently drops the dropdown. If the server returns an editor lock or any write refusal, stop and ask the user to reload the editor; do not retry.

## Structure

```
e-menu                   root <nav>; required: menu-name
├─ e-menu-items          exactly 1; 1+ entries
│  └─ e-menu-entry       one per top-level link; exactly 1 e-menu-item; setting submenu
│     ├─ e-menu-item     exactly 1; required: link; one label (e-paragraph, or another V4 element if asked)
│     └─ e-menu-submenu  Pro; only when submenu is true; sub-links: direct-child e-paragraphs with a link
└─ e-menu-toggle        exactly 1; required: label-open, label-close, both states with an e-svg
```

The server adds `e-menu-submenu-trigger`; never write it.

## Forbidden

- `e-menu-submenu` unless `submenu` is true; `e-menu-entry` inside a submenu.
- A second `e-menu-items`, `e-menu-toggle` or `e-menu-item` in one parent.
- A link on a label inside `e-menu-item` (stripped): put it on the item or the sub-link paragraph.
- Hand-written ARIA, roles or open/close behavior; values outside Settings.

## Links

- `link` on each `e-menu-item`: `destination` is the prompt's URL, `#anchor`, `#` or placeholder; never invent paths; list placeholders in the final line. `tag` is `a`.
- `isTargetBlank`: `true` opens a new tab (default false).

## Header

Only if the prompt names a logo, header or CTA; else the menu is the root. Text logo: `e-heading`; image logo: `e-image` (asset from `elementor/list-assets`).

```xml
<e-flexbox configuration-id="header"><e-heading configuration-id="brand"/><e-menu configuration-id="menu">...</e-menu><e-button configuration-id="cta"/></e-flexbox>
```

## Skeleton

Icons: `elementor/find-icons` output. One `item-<name>` key per top-level link; one `text-<name>` key per label, sub-links included.

```xml
<e-menu configuration-id="menu"><e-menu-items configuration-id="items">
<e-menu-entry configuration-id="entry-home"><e-menu-item configuration-id="item-home"><e-paragraph configuration-id="text-home"/></e-menu-item></e-menu-entry>
<e-menu-entry configuration-id="entry-services"><e-menu-item configuration-id="item-services"><e-paragraph configuration-id="text-services"/></e-menu-item><e-menu-submenu configuration-id="submenu-services"><e-paragraph configuration-id="text-branding"/><e-paragraph configuration-id="text-web-design"/><e-paragraph configuration-id="text-print"/></e-menu-submenu></e-menu-entry>
</e-menu-items><e-menu-toggle configuration-id="toggle"><e-menu-toggle-closed configuration-id="toggle-closed"><e-svg configuration-id="icon-closed"/></e-menu-toggle-closed><e-menu-toggle-open configuration-id="toggle-open"><e-svg configuration-id="icon-open"/></e-menu-toggle-open></e-menu-toggle></e-menu>
```

```json
{"menu":{"menu-name":"Main"},"item-home":{"link":{"destination":"#","tag":"a"}},"text-home":{"paragraph":"Home"},"entry-services":{"submenu":true},"item-services":{"link":{"destination":"#","tag":"a"}},"text-services":{"paragraph":"Services"},"text-branding":{"paragraph":"Branding","link":{"destination":"#","tag":"a"}},"text-web-design":{"paragraph":"Web design","link":{"destination":"#","tag":"a"}},"text-print":{"paragraph":"Print","link":{"destination":"#","tag":"a"}},"toggle":{"label-open":"Open menu","label-close":"Close menu"},"icon-closed":{"svg":{"value":"fa-solid fa-bars","library":"fa-solid"}},"icon-open":{"svg":{"value":"fa-solid fa-xmark","library":"fa-solid"}}}
```

## Settings

- `collapse-breakpoint`: `tablet` (default), `mobile`, `mobile_extra`, `tablet_extra`, `laptop` (active site breakpoints only), `desktop`, `widescreen` (only when active), or `none` (never collapses). `desktop` collapses at every width when Widescreen is off, below Widescreen otherwise. Use `desktop`/`widescreen` only if asked.
- `collapsed-position`: `overlay` (default), `in-flow`. `collapsed-submenus`: `one-per-level` (default), `multiple`. `open-submenus-on`: `click` (default), `hover`.
- `menu-name`: text (default "Menu"). Toggle `label-open` / `label-close`: text (default "Open menu" / "Close menu").
- Pro `e-menu-submenu`: `position-relative-to` is `menu-item` (default), `menu-container` or `viewport`; `horizontal-alignment` is `start` (default), `center` or `end`.

## Errors and fixes

Unsaved: resend the full Menu. Replacing a Menu: `get-page-structure` first for its id; after the new Menu saves, delete the old one with `elementor/manage-elements` (id from `resolved_xml`).

| Code | Reason text (starts with) | Fix |
|-|-|-|
| `menu_structure_element_removed` | "A Menu needs ...", "The <e-menu-toggle> ...", "The <e-menu-items> ...", "The Menu already has ...", "A Menu entry needs an <e-menu-item>"; "The Submenu of <e-menu-entry ...> is off" | Resend with the part fixed; for an off Submenu, resend with `submenu: true` or without the Submenu |
| `menu_submenu_refused` | "Submenu creation is not available" | Resend with flat entries |
| `menu_structure_operation_skipped` | "It is a locked part", "It is the last entry of", "cannot be placed inside", "A Submenu holds only links" | Edit a locked part, do not delete it; move others into an entry or item |
| `menu_toggle_icon_added` | "The <e-menu-toggle-closed> or <e-menu-toggle-open> of a Menu had no icon" | Default added; replace via manage-elements |

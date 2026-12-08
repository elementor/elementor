# MENU GUIDE (e-menu)

Use `e-menu` for every navigation, dropdown or hamburger. Build the whole menu in one call. This guide covers structure and settings only.

## Structure

```
e-menu                  root <nav>
├─ e-menu-items         exactly 1; 1+ entries
│  └─ e-menu-entry      one per top-level link; sub-links are never entries; setting submenu; exactly 1 item
│     ├─ e-menu-item    exactly 1; setting link; holds one label: e-paragraph, unless the prompt asks for another text widget (the server accepts any V4 element)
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
- An `e-menu-entry` inside `e-menu-submenu`. Every sub-link is one `e-paragraph` with a link directly inside the submenu.
- A second `e-menu-items`, `e-menu-toggle` or `e-menu-item` in one parent.
- A link on a label inside an `e-menu-item`; links are stripped there. Put them on the item or on sub-link paragraphs.
- Hand-written ARIA, roles or open/close behavior; values outside Settings.

## Links

- `destination` on `e-menu-item`: the URL the prompt gives, an anchor such as `#about`, or `#` or the prompt's placeholder. Never invent paths; list placeholders in the final line.
- `tag`: `a`. `isTargetBlank`: `true` opens a new tab (default false).

## Header

Add a header only if the prompt names a logo, header or CTA; else the menu is the flat root.

```xml
<e-flexbox configuration-id="header">
  <e-heading configuration-id="brand"/>
  <e-menu configuration-id="menu">...</e-menu>
  <e-button configuration-id="cta"/>
</e-flexbox>
```

Text logo is `e-heading`. Image logo is `e-image` with an asset from `elementor/list-assets`.

## Skeleton

Icons: `elementor/find-icons` output. One `item-<name>` and one `text-<name>` key per link; a sub-link takes one `text-<name>` key. Each sub-link is one `e-paragraph` with a link, never an `e-menu-entry`.

```xml
<e-menu configuration-id="menu">
  <e-menu-items configuration-id="items">
    <e-menu-entry configuration-id="entry-home"><e-menu-item configuration-id="item-home"><e-paragraph configuration-id="text-home"/></e-menu-item></e-menu-entry>
    <e-menu-entry configuration-id="entry-services"><e-menu-item configuration-id="item-services"><e-paragraph configuration-id="text-services"/></e-menu-item><e-menu-submenu configuration-id="submenu-services"><e-paragraph configuration-id="text-branding"/><e-paragraph configuration-id="text-web-design"/><e-paragraph configuration-id="text-print"/></e-menu-submenu></e-menu-entry>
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
  "item-home": { "link": { "destination": "#", "tag": "a" } },
  "text-home": { "paragraph": "Home" },
  "entry-services": { "submenu": true },
  "item-services": { "link": { "destination": "#", "tag": "a" } },
  "text-services": { "paragraph": "Services" },
  "text-branding": { "paragraph": "Branding", "link": { "destination": "#", "tag": "a" } },
  "text-web-design": { "paragraph": "Web design", "link": { "destination": "#", "tag": "a" } },
  "text-print": { "paragraph": "Print", "link": { "destination": "#", "tag": "a" } },
  "toggle": { "label-open": "Open menu", "label-close": "Close menu" },
  "icon-closed": { "svg": { "value": "fa-solid fa-bars", "library": "fa-solid" } },
  "icon-open": { "svg": { "value": "fa-solid fa-xmark", "library": "fa-solid" } }
}
```

## Submenus

- Set `submenu` to true and write the sub-links in the same call (see Skeleton).
- `e-menu-submenu` settings (Pro): `position-relative-to` is `menu-item` (default) or `menu-container`; `horizontal-alignment` is `start` (default), `center` or `end`.

## Collapse and menu settings

- `collapse-breakpoint`: `tablet` (default), `mobile`, `mobile_extra`, `tablet_extra`, `laptop`, `desktop`, `widescreen`, or `none`. The keys offered depend on the site's breakpoints. `none` never collapses. `desktop` collapses at every width when Widescreen is off, below Widescreen otherwise. Use `desktop` or `widescreen` only if the prompt asks; else `tablet`.
- `collapsed-position`: `overlay` (default) or `in-flow`.
- `collapsed-submenus`: `one-per-level` (default) or `multiple`.
- `open-submenus-on`: `click` (default) or `hover`.
- `menu-name`: text (default "Menu").
- Toggle `label-open` and `label-close`: text (defaults "Open menu" and "Close menu").

## Errors and fixes

Unsaved menus: resend the full Menu. Replacing an existing menu: call `get-page-structure` first for its id. Delete an old Menu with `elementor/manage-elements` (id from `resolved_xml`) after the new one saves.

| Code | Reason text (starts with) | Fix |
|------|---------------------------|-----|
| `menu_structure_element_removed` | "A Menu needs ...", "The <e-menu-toggle> ...", "The Menu already has ...", "A Menu entry needs an <e-menu-item>" | Resend with the part fixed |
| `menu_structure_element_removed` | "The Submenu of <e-menu-entry ...> is off" | Resend with `submenu: true`, or without the Submenu |
| `menu_submenu_refused` | "Submenu creation is not available" | Resend with flat entries |
| `menu_structure_operation_skipped` | "It is a locked part", "It is the last entry of", "cannot be placed inside", "A Submenu holds only links" | Edit a locked part, do not delete it; move others into an entry or item |
| `menu_toggle_icon_added` | "The <e-menu-toggle-closed> or <e-menu-toggle-open> of a Menu had no icon" | Default added; replace via manage-elements |

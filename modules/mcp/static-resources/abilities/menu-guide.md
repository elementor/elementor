# MENU GUIDE (e-menu)

Read this guide before building anything. Use `e-menu` for every navigation, dropdown or hamburger. Build the whole menu in one call. Set `submenu: true` on every entry that has a dropdown, in the same call as its links; without it the server drops the dropdown and returns a `menu_structure_element_removed` warning. If the server returns `elementor_editor_unsaved_changes` (409), stop and ask the user to save or discard their editor changes; do not retry.

## Structure

```
e-menu                   root <nav>; required: menu-name
├─ e-menu-items          exactly 1; 1+ entries
│  └─ e-menu-entry       one per top-level link; exactly 1 e-menu-item; setting submenu
│     ├─ e-menu-item     exactly 1; set link (else a span); one label (e-paragraph unless the prompt asks for another V4 element)
│     └─ e-menu-submenu  Pro; only when submenu is true; sub-links, each a direct-child e-paragraph with a link
└─ e-menu-toggle        exactly 1; required: label-open, label-close, both states with an e-svg
```

The server adds `e-menu-submenu-trigger`; never write it.

## Forbidden

- `e-menu-submenu` unless `submenu` is true; `e-menu-entry` inside a submenu.
- A second `e-menu-items`, `e-menu-toggle` or `e-menu-item` in one parent.
- A link on a label inside `e-menu-item` (stripped): put it on the item or the sub-link paragraph.
- Hand-written ARIA, roles or open/close behavior; values outside Settings.

## Links

- `link` on each `e-menu-item`: `destination` is the prompt's URL, `#anchor`, `#` or placeholder; never invent paths; list placeholders in the final line. Schemes: http(s), mailto, tel, `#anchor`. `tag` is `a`.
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
{"menu":{"menu-name":"Main"},"item-home":{"link":{"destination":"#","tag":"a"}},"text-home":{"paragraph":"Home"},"entry-services":{"submenu":true},"item-services":{"link":{"destination":"#","tag":"a"}},"text-services":{"paragraph":"Services"},"text-branding":{"paragraph":"Branding","link":{"destination":"#","tag":"a"}},"text-web-design":{"paragraph":"Web design","link":{"destination":"#","tag":"a"}},"text-print":{"paragraph":"Print","link":{"destination":"#","tag":"a"}},"toggle":{"label-open":"Open menu","label-close":"Close menu"},"icon-closed":{"svg":{"value":"<value from find-icons>","library":"<library from find-icons>"}},"icon-open":{"svg":{"value":"<value from find-icons>","library":"<library from find-icons>"}}}
```

## Settings

- `collapse-breakpoint`: `tablet` (default), `mobile`, `mobile_extra`, `tablet_extra`, `laptop` (active site breakpoints only), `desktop`, `widescreen` (only when active), or `none` (never collapses). `desktop` collapses at every width when Widescreen is off, below Widescreen otherwise. Use `desktop`/`widescreen` only if asked.
- `collapsed-position`: `overlay` (default), `in-flow`. `collapsed-submenus`: `one-per-level` (default), `multiple`. `open-submenus-on`: `click` (default), `hover`.
- `menu-name`: text (default "Menu"). Toggle `label-open` / `label-close`: text (default "Open menu" / "Close menu").

## Errors and fixes

Unsaved: resend the full Menu. To replace a Menu, get its id with `get-page-structure`. Delete the old Menu with `elementor/manage-elements` (the id you read before saving, never the id in `resolved_xml`, which belongs to the new Menu) after the new one saves, and only if the user named it or this session created it; otherwise ask first.

| Code | Reason contains | Fix |
|-|-|-|
| `menu_structure_element_removed` | "A Menu needs ...", "The <e-menu-toggle> ...", "The <e-menu-items> ...", "The Menu already has ...", "A Menu entry needs an <e-menu-item>"; "The Submenu of <e-menu-entry ...> is off" | Resend with the part fixed; for an off Submenu, resend with `submenu: true` or without the Submenu |
| `menu_submenu_refused` | "Submenu creation is not available" | Resend with flat entries |
| `menu_structure_operation_skipped` | "was skipped and nothing changed. " + "It is a locked part", "It is the last entry of", "cannot be placed inside", "A Submenu holds only links" | Edit a locked part, do not delete it; move others into an entry or item |
| `menu_toggle_icon_added` | "The <e-menu-toggle-closed> of a Menu had no icon" (or the open state) | Default added; replace via manage-elements |
| `menu_submenu_layers_added` | "The default <...> was added to <e-menu-entry> because its settings turn it on." (warning) | Automatic, the Menu is saved: nothing to fix; report it, do not resend |

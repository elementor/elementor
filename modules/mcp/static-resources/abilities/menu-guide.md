# MENU GUIDE (e-menu)

Read this guide before building anything. Use `e-menu` for every navigation, dropdown or hamburger. Build the whole menu in one call. Set `submenu: true` on every entry that has a dropdown, in the same call as its links; without it the server drops the dropdown and returns a `menu_structure_element_removed` warning. If the server returns `elementor_editor_unsaved_changes` (409), stop and ask the user to save or discard their editor changes; do not retry.

## Structure

```
e-menu                   root <nav>; required: menu-name
├─ e-menu-items          exactly 1; 1+ entries
│  ├─ e-menu-entry       one per top-level link; exactly 1 e-menu-item; setting submenu
│  │  ├─ e-menu-item     exactly 1; set link (else a span); one label (e-paragraph unless the prompt asks for another V4 element)
│  │  └─ e-menu-submenu  Pro; only when submenu is true; sub-links, each a direct-child e-paragraph with a link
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

Header: `display: flex; align-items: center; gap: 1.5rem;`. Menu: `flex: 1 1 auto; justify-content: flex-end;`. Collapsed, the menu is `position: relative` and `flex-end` keeps the toggle at the inline end; the open list anchors to that edge (see Collapsed layout).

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

## Styling

Nothing is colored by default: text is black, backgrounds are transparent. Every style defaults to unset or transparent, and a value is set only when the prompt asks for it. Required style pass (the keys, not the values): the bar (`menu`), each row, item and label (`entry-home`, `item-home`, `text-home`...), `toggle`, `icon-closed`, `icon-open`, each card (`submenu-services`). No wildcards.

Hardcode colors, fonts and sizes the prompt gives. Use only the variables the prompt names (`var(--label)`); never invent one. When a fallback is needed, use a hex value directly. Global classes only when asked. Glow (`text-shadow`) is plain CSS: ignore a `custom_css_fallback` warning on it. It is kept only when Pro is active; a dropped declaration is named in the final line.

| Element | Part | Rules |
|-|-|-|
| `menu` | bar, `<nav>` | `background` only if asked. Keep the base `display: flex; padding: 0`. |
| `entry-*` | row, `<li>` | Keep the base `display: flex; align-items: center; gap: 4px`. Add `margin: 0` to the items. |
| `item-*` | link wrapper (span, or `a` when linked) | `padding: 0`; `text-decoration: none` when linked; `color` only if asked. `&:hover` only if asked. `&:current`, `&:current-ancestor` and `&:expanded` only if asked; the server accepts them only on `e-menu-item`. |
| `text-*` | label, `e-paragraph` | No `color` and no hover (it inherits from the item). `margin: 0`. Font only if asked. |
| `submenu-*` | card, `e-menu-submenu` (Pro) | Pro defaults to a white background, a 1px #e6e6e6 border, a shadow and 20px padding. Override explicitly unless the prompt asks: `background: transparent; border-style: none; box-shadow: none; padding: 0;`. Keep the base `position`, `inset-block-start`, `inset-inline-start`, `z-index` and `gap`. |
| `toggle` | button | `background: transparent; border-style: none; padding: 0; cursor: pointer;`. `color` only if asked; the icons inherit it through `currentColor`. Do not set `display`. |
| `icon-closed`, `icon-open` | `e-svg` | `width` and `height` only if asked; otherwise the collapse variable sets 24px. Color inherits. |

## Direction (RTL)

The site may be RTL. Use logical properties only: `inset-inline-start/end`, `padding-inline-*`, `margin-inline-*`, `border-start-start-radius`, `text-align: start`. Never `left`, `right`, `margin-left`, `float`, or a sideways `translate`. Anchors and alignment already follow the flow. Never set `transform` on the chevron (Pro rotates it). Asymmetric offsets and `to left` gradients do not flip: omit them unless asked.

## Hover

`&:hover` goes on `item-*` only; the label inherits it. The chevron is a sibling of the item and is never styled.

## Submenu placement

Desktop Submenus open from their item's start edge. On a Menu at the end of the header, set `horizontal-alignment: end` on the entries nearest that end. A collapsed Submenu opens in flow inside the panel; placement does not apply there.

## Collapsed layout (styling)

Links collapse behind the toggle at `collapse-breakpoint`. Recipe is for `tablet`; other keys: `@media(--<key>)`. Desktop item rules apply without a media query; with `none`, add no collapse styles.

- `items` in `@media(--tablet)`: `flex-direction: column; flex-basis: auto; width: 320px; min-width: 0;`. Fixed width, never `max-content` or `auto` (an open Submenu would widen the panel); `flex-basis: auto` stops Core's `flex-basis: 100%` overriding it in-flow. With the toggle at the end of the header, add `inset-inline-end: 0; inset-inline-start: auto;`. `background`, `border`, `border-radius`, `box-shadow` and `padding` only if asked. Keep the base `display` and `list-style`. Do not set `position`, `inset-block-start` or `z-index`.
- Collapsed `submenu-*`: Pro sets `width: 100%`; the card reset keeps it inside the panel. Pro's 20px padding and border would make it about 42px wider than the panel.

## Unverified

The Pro submenu defaults above rely on Pro's branch. The browser's own link color and underline on `a` are not overridden unless asked.

## Settings

- `collapse-breakpoint`: `tablet` (default), `mobile`, `mobile_extra`, `tablet_extra`, `laptop`, `desktop`, `widescreen` or `none`. Pick an active breakpoint.
- `collapsed-position`: `overlay` (default), `in-flow`.
- `collapsed-submenus`: `one-per-level` (default), `multiple`. `open-submenus-on`: `click` (default), `hover`.
- `menu-name`: text (default "Menu"). Toggle `label-open` / `label-close`: text (default "Open menu" / "Close menu").
- Setting details, for `collapse-breakpoint`, `collapsed-submenus` or `open-submenus-on`: read `elementor://tools/menu-guide/settings/<name>`.

## Replacing a Menu

Unsaved: resend the full Menu. To replace a Menu, get its id with `get-page-structure`. Delete the old Menu with `elementor/manage-elements` (the id you read before saving, never the id in `resolved_xml`, which belongs to the new Menu) after the new one saves, and only if the user named it or this session created it; otherwise ask first.

## Resend rule

Check the response's `omitted` list. An entry with `element_type` `e-menu` means the Menu was left out: fix the reason it gives and resend the full Menu once. An entry whose reason ends "so the replacement was left out" means the replacement was not saved: fix it and resend the replacement. Any other entry means the Menu was saved: report the warning and do not resend, because a resend in append mode duplicates the Menu.

## Error codes

For a warning with a `menu_` code, read `elementor://tools/menu-guide/errors/<code>` before acting. Codes: `menu_structure_element_removed`, `menu_structure_operation_skipped`, `menu_submenu_refused`, `menu_submenu_layers_added`, `menu_submenu_layers_removed`, `menu_toggle_icon_added`, `menu_structure_reordered`, `menu_item_state_not_supported`, `menu_item_empty`.

# MENU GUIDE (e-menu)

A menu is the site's navigation: the links a visitor uses to move around the site. Each link is one entry. An entry can open a list of sub-links from its label (a Submenu, Pro). On small screens the links collapse behind a toggle button. Build the menu so the links show at desktop width and the toggle reveals the same links on small screens.

Use `e-menu` for every navigation, nav links, dropdown or hamburger. Never build links from plain containers.

## Structure

```
e-menu                           root <nav>. Settings: menu-name, collapse-breakpoint, open-submenus-on, collapsed-submenus, collapsed-position
├─ e-menu-items                  exactly 1. Locked list of entries. Needs at least 1 e-menu-entry
│  └─ e-menu-entry               one per link. Exactly 1 e-menu-item. Setting: submenu (true/false)
│     ├─ e-menu-item             exactly 1. The link: settings link. Holds the label, e.g. e-paragraph
│     ├─ e-menu-submenu-trigger  only while the entry's submenu is true. Added by the server
│     └─ e-menu-submenu          only while the entry's submenu is true (Pro). Holds the sub-links
└─ e-menu-toggle                 exactly 1. The button that opens the collapsed menu. Holds both states
   ├─ e-menu-toggle-closed       exactly 1. Shown while closed. Holds an e-svg icon
   └─ e-menu-toggle-open         exactly 1. Shown while open. Holds an e-svg icon
```

Required in every menu:
- one `e-menu` root with one `e-menu-items` and one `e-menu-toggle`
- at least one `e-menu-entry` inside `e-menu-items`
- exactly one `e-menu-item` inside each `e-menu-entry`
- both `e-menu-toggle-closed` and `e-menu-toggle-open` inside `e-menu-toggle`, each with an `e-svg` icon

Optional: `submenu: true` on an entry (Pro), `menu-name` on the root (set it, e.g. "Main"), `link` on each `e-menu-item` (set it for every link), `label-open` and `label-close` on the toggle (set them in the page language), and a header row (see HEADER).

Forbidden:
- Deleting, moving or duplicating a locked part: `e-menu-items`, `e-menu-toggle`, its two states, an entry's `e-menu-item`, its trigger or its Submenu.
- Writing `e-menu-submenu` or `e-menu-submenu-trigger` on an entry whose `submenu` is not true. The server removes them.
- A second `e-menu-items`, `e-menu-toggle`, `e-menu-item`, trigger or Submenu in the same parent.
- A link inside an `e-menu-item` that already has a `link`. The item's link removes links from the content inside it.
- A menu inside a link.
- Hand-written ARIA (`aria-expanded`, `aria-controls`, `role`) or open/close behavior. The runtime sets them.
- A hamburger built from containers. Use `e-menu-toggle`.
- Invented setting values. Use only the options listed below.

## Header (optional, decided from the prompt)

A header is a row that holds a brand (logo or text), the menu and optionally a call to action. Add a header when the page is a site header, for example a homepage or a full site layout. Leave it out when the prompt asks only for a menu, or when the menu already fits the page. Never force one.

When a header fits:
- Header row: `display: flex; align-items: center; gap: 1.5rem; position: relative;`. Use `gap` for spacing, not margins.
- The menu takes the free space: `flex: 1 1 auto; display: flex; align-items: center; justify-content: flex-end; gap: 1.5rem;`. The brand comes first and the call to action last.
- When collapsed, the menu holds only the toggle, so `justify-content: flex-end` keeps it at the right edge.
- The open list anchors to the menu's left edge, because the collapsed menu is `position: relative`.

## Settings and their options

| Part | Setting | Options (default first) |
|------|---------|-------------------------|
| `e-menu` | `menu-name` | any text (default "Menu") |
| `e-menu` | `collapse-breakpoint` | `tablet`, `mobile`, `mobile_extra`, `tablet_extra`, `laptop`, `desktop`, `widescreen` (only if the site has it active), `none` |
| `e-menu` | `open-submenus-on` | `click`, `hover` |
| `e-menu` | `collapsed-submenus` | `one-per-level`, `multiple` |
| `e-menu` | `collapsed-position` | `overlay`, `in-flow` |
| `e-menu-entry` | `submenu` | `false`, `true` (Pro; refused without Submenu access) |
| `e-menu-item` | `link` | a link object (see below) |
| `e-menu-toggle` | `label-open` / `label-close` | "Open menu" / "Close menu" |

`collapse-breakpoint` is the breakpoint at and below which the links collapse. `none` never collapses. `desktop` collapses at every width, or up to the Widescreen breakpoint when the site has Widescreen active.

Link shape on `e-menu-item` (and on `e-paragraph` inside a Submenu):

```json
{ "destination": "https://example.com/about", "isTargetBlank": false, "tag": "a" }
```

## Skeleton

Replace the names and links. Keep the structure.

```xml
<e-menu configuration-id="menu">
  <e-menu-items configuration-id="items">
    <e-menu-entry configuration-id="entry-home"><e-menu-item configuration-id="item-home"><e-paragraph configuration-id="text-home"/></e-menu-item></e-menu-entry>
    <e-menu-entry configuration-id="entry-services"><e-menu-item configuration-id="item-services"><e-paragraph configuration-id="text-services"/></e-menu-item><e-menu-submenu configuration-id="submenu-services"><e-paragraph configuration-id="sub-branding"/><e-paragraph configuration-id="sub-web"/></e-menu-submenu></e-menu-entry>
  </e-menu-items>
  <e-menu-toggle configuration-id="toggle">
    <e-menu-toggle-closed configuration-id="toggle-closed"><e-svg configuration-id="icon-closed"/></e-menu-toggle-closed>
    <e-menu-toggle-open configuration-id="toggle-open"><e-svg configuration-id="icon-open"/></e-menu-toggle-open>
  </e-menu-toggle>
</e-menu>
```

Matching `element_config`:

```json
{
  "menu": { "menu-name": "Main", "collapse-breakpoint": "tablet", "open-submenus-on": "click", "collapsed-position": "overlay" },
  "item-home": { "link": { "destination": "/", "isTargetBlank": false, "tag": "a" } },
  "text-home": { "paragraph": "Home" },
  "entry-services": { "submenu": true },
  "item-services": { "link": { "destination": "/services", "isTargetBlank": false, "tag": "a" } },
  "text-services": { "paragraph": "Services" },
  "sub-branding": { "paragraph": "Branding", "link": { "destination": "/services/branding", "isTargetBlank": false, "tag": "a" } },
  "sub-web": { "paragraph": "Web design", "link": { "destination": "/services/web", "isTargetBlank": false, "tag": "a" } },
  "icon-closed": { "svg": { "value": "fa-solid fa-bars", "library": "fa-solid" } },
  "icon-open": { "svg": { "value": "fa-solid fa-xmark", "library": "fa-solid" } }
}
```

Icons: resolve them with `elementor/find-icons` and copy `value` and `library` as returned. Do not assemble the names yourself.

## Submenus

- A Submenu exists only when its entry has `"submenu": true` in `element_config`. Without it, the trigger and Submenu are removed.
- Set `submenu: true` in the same call that writes the Submenu. Write the `e-menu-submenu` with its sub-links after the `e-menu-item`. Leave out `e-menu-submenu-trigger`; the server adds it.
- Fill every Submenu with the links the prompt names. Pro fills a Submenu the server adds with the placeholders "Category 1" and "Category 2". Replace them with real sub-links.
- A sub-link is an `e-paragraph` with a `link`, placed inside the Submenu and never inside an `e-menu-item`.
- If `elementor/get-license-status` returns `can_create_submenu: false`, do not write Submenus. Use flat entries: one entry per link, each with its own `e-menu-item`.

## Styling

Style the parts by configuration-id (`menu`, `items`, `item-*`, `toggle`, `icon-closed`, `icon-open`, `submenu-*`, `sub-*`) through the `style` map. Set only what you mean to change. Use `var(--label)` for kit variables.

- `items`: `display: flex; align-items: center; gap: 1.5rem;`. `item-*`: `font-size: 1rem; font-weight: 500; color: #1f2937; padding: 0.5rem 0; &:hover { color: #2563eb; }`.
- `toggle`: `color: #1f2937; font-size: 1.5rem; padding: 0.25rem; background: transparent; border: 0;`. `icon-closed` and `icon-open`: `width: 1.5rem; height: 1.5rem; color: #1f2937;`. Always set `color` on icons.
- `submenu-*`: `background: #ffffff; border: 1px solid #e5e7eb; border-radius: 12px; box-shadow: 0 16px 32px rgba(0,0,0,0.12); padding: 0.75rem; min-width: 220px;`. `sub-*`: `padding: 0.5rem 0.75rem; border-radius: 8px; &:hover { background: #f3f4f6; }`.
- On an `e-menu-item`, `&:current`, `&:current-ancestor` and `&:expanded` style the current page link, its ancestors and an open Submenu.

## Collapsed layout recipe

Core collapses the menu at `collapse-breakpoint` (default `tablet`). Put the collapsed-card styles inside the breakpoint block that matches it.

1. `menu` settings: `collapse-breakpoint: "tablet"`, `collapsed-position: "overlay"`, `open-submenus-on: "click"`.
2. Toggle with both states, each with an `e-svg` icon (see Skeleton). Without the icon, the state shows nothing.
3. `items` inside `@media(--tablet)`: `flex-direction: column; align-items: stretch; width: max-content; min-width: 220px; max-width: 320px; gap: 0.25rem; background: #ffffff; border: 1px solid #e5e7eb; border-radius: 12px; box-shadow: 0 16px 32px rgba(0,0,0,0.12); padding: 0.75rem;`.
4. `item-*` inside `@media(--tablet)`: `padding: 0.75rem 1rem;`.

Core already hides the items and shows them on toggle, and anchors the open card to the menu's left edge. Do not add that CSS.

## Runtime behavior (automatic, do not add)

The runtime sets `aria-expanded` and `aria-controls` on the toggle and switches its label. Escape closes an open menu and returns focus to the toggle. A click outside closes an overlay menu. Keyboard opening moves focus to the first link. The nav's name comes from `menu-name`.

## Error recovery

Apply the fix at once. Do not ask the user. Fix only the named part with `elementor/manage-elements` when the menu is already saved.

| Message or code | Cause | Fix |
|-----------------|-------|-----|
| "A Menu needs an <e-menu-items> child" | no `e-menu-items` | Add one `e-menu-items` holding the entries |
| "A Menu needs at least one valid entry" | no usable entry | Add an `e-menu-entry` with one `e-menu-item` |
| "A Menu entry needs an <e-menu-item>" (`entry_without_item`) | the entry has no item | Wrap its label in an `e-menu-item` and put the URL in its `link` |
| "A Menu needs an <e-menu-toggle> child" | no toggle | Add one `e-menu-toggle` with both states |
| "The <e-menu-toggle> ... needs both a closed and an open state" or "needs an <e-menu-toggle-closed>/<e-menu-toggle-open> child" | a state is missing | Add the missing state with an `e-svg` icon |
| "The Menu already has an <...>, so the new/extra one was left out" (`incomplete_menu`) | a second locked part | Keep one. Remove the duplicate from `xml_structure` |
| "The Submenu of <e-menu-entry> is off, so its trigger and Submenu ... were left out" (`unused_submenu_layer`) | Submenu written, `submenu` not true | Set `"submenu": true` on that entry, or remove the Submenu tag |
| `menu_submenu_refused` | the license cannot create Submenus | Remove the Submenu. Make flat entries for the sub-pages |
| `menu_structure_reordered` | children written out of order | None. Core reorders them |
| "It is a locked part of the Menu structure" (delete or duplicate skipped) | an operation on a locked part | Do not delete it. Edit the content inside it |
| "It is the last entry of <e-menu-items>" | deleting the only entry | Add the new entry first, then delete the old one, or edit the label |
| "That element cannot be placed inside this part of the Menu" (move skipped) | move into a locked part | Move it into an `e-menu-item`'s content or into `e-menu-items` |
| "The Menu was left out" on `replace_children` | the replacement lacks a required part | Resend the whole menu with its items and both toggle states |
| Unknown setting or value outside the options | a value not in the table above | Use a listed option. Fix only that field with `elementor/manage-elements` |

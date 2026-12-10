# menu_structure_element_removed

The entry's `element_type` says what was dropped. `e-menu` means the Menu was left out, and the reason ends "so the Menu was left out". A replace that failed ends "so the replacement was left out".

## Left out: `element_type` `e-menu`, or the reason ends "so the replacement was left out"

Nothing was saved. Fix the part the reason names, then resend the full Menu, or the replacement, once:

- "A Menu needs an <e-menu-items> child that holds its entries": add the `e-menu-items` shell with one entry.
- "A Menu needs at least one valid entry and none was left": add an `e-menu-entry` with an `e-menu-item`.
- "A Menu needs an <e-menu-toggle> child for the collapsed layout": add the `e-menu-toggle` with both states.
- "The <e-menu-toggle> of a Menu needs an <e-menu-toggle-closed> (or -open) child": add the missing state.
- "The <e-menu-items> of a Menu needs at least one entry, so the replacement was left out.": add an entry, then resend the replacement.
- "The <e-menu-toggle> of a Menu needs an <...> child, so the replacement was left out.": add the missing state, then resend the replacement.
- "A Menu entry needs an <e-menu-item> that holds its content, so the replacement was left out.": add the item with its content, then resend the replacement.

## Any other entry

The Menu was saved without that part. Do not resend: a resend in append mode duplicates the Menu. Report the warning and keep the saved Menu.

- "The Submenu of <e-menu-entry id="..."> is off, so its trigger and Submenu are not used and were left out.": the entry saved as a flat link. To add the dropdown later, set `submenu` to true on the entry with `elementor/manage-elements`.
- "A Submenu holds only links, so the entry was left out.": an entry was nested in a Submenu and dropped. Keep entries out of Submenus; a Submenu holds only `e-paragraph` links.
- "A Menu entry needs an <e-menu-item> that holds its content, so the entry was left out.": that entry was dropped; the rest saved. Report it.
- "The Menu already has an <...>, so the ... one was left out.": the existing part was kept. Edit that one instead.
- "The <e-menu-toggle> of a Menu needs both a closed and an open state, so the toggle was left out.": the existing toggle was kept.

# menu_structure_operation_skipped

A delete, move or duplicate with `elementor/manage-elements` was skipped and nothing changed. The reason follows "was skipped and nothing changed." and says why:

- "It is a locked part of the Menu structure": do not delete, move or duplicate it. Edit its settings or its content instead.
- "It is the last entry of ..., and a Menu needs at least one entry": add the new entry first, then remove this one.
- "That element cannot be placed inside this part of the Menu, so the move was left out.": move it to a part that accepts it. Links go in an `e-menu-item` or a Submenu; entries go in `e-menu-items`.
- "The Submenu of ... is turned on, so its trigger and Submenu are locked.": set `submenu` to false on the entry first, then change the layers.

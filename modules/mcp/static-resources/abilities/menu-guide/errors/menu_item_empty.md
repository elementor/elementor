# menu_item_empty

"e-menu-item is empty. Put the label inside it, for example an e-paragraph, and set its text through element_config." The item has no content, so its link has no label to show.

Fix it before saving: in the dry run nothing is saved yet. Put an `e-paragraph` inside the `e-menu-item`, set its text in `element_config`, then run the dry run again.

If the Menu was saved with the item still empty, report the warning and do not resend: a resend in append mode duplicates the Menu.

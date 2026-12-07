# @elementor/editor-navigator-indications

Interactions and Custom CSS badges on V4 elements in the Structure panel, and a filter for them.

The legacy Structure panel is not changed. `legacy/navigator-adapter.ts` attaches to its layout (the `show` event of
`elementor.navigator`) and works through the existing views and DOM:

- Badges are added to each row, next to its title. Clicking one opens the element's Interactions tab or Custom CSS section.
- The filter button is added to the header, and the empty state to the end of the list.
- Filtering hides rows and keeps ancestors of a match open.
- `legacy/focus-element-panel.ts` stores the tab, style and section the editing panel reads from session storage when it opens an element.
- `legacy/styles.ts` injects the package's own CSS, so no existing stylesheet changes.

Loaded only when V4 opt-in and atomic elements are both active (see `Structure_Indications` in the atomic widgets module).

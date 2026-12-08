# @elementor/editor-navigator-indications

Interactions and Custom CSS indications on V4 elements in the Structure panel.

- `indicators.ts` registers two inline indicators in `elementor.navigator.indicators`, the same registry Pro uses.
  They are always visible next to the row title; clicking one opens the element's Interactions tab or Custom CSS
  section (`focusElementPanel` from `@elementor/editor-editing-panel`).
- `data/layer-data.ts` reads everything from the row's own model.
- `sync-indicators.ts` re-renders only the changed rows, once per frame, and nothing while the Structure panel is closed.

## Structure filter

- `components/structure-filter-control.tsx` is the filter button in the Structure panel header, with a popover to show
  or hide each indication (saved in the user preferences) and to filter the structure by them.
- `components/structure-indications-ui.tsx` renders it, from the editor's React root, into slots the Structure panel
  layout provides (`getHeaderActionsElement`, `getElementsFooterElement`), and follows the layout through the
  `navigator/layout/show` and `navigator/layout/destroy` actions.
- `store/structure-filters.ts` keeps the filters per document for the browser session.
- `filter-sync.ts` walks the tree (`data/filter-tree.ts`) and hands the matches to `layout.applyStructureFilter()`, at most
  once per frame. Nothing runs while no filter is on, or while the Structure panel is closed. Elements whose children the
  panel doesn't list (e.g. loop items) are skipped. Clearing the filter restores each row's collapsed state.

Loaded only when V4 opt-in and atomic elements are both active (see `Structure_Indications` in the atomic widgets module).

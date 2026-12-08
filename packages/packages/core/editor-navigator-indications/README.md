# @elementor/editor-navigator-indications

Interactions and Custom CSS indications on V4 elements in the Structure panel.

- `indicators.ts` registers two inline indicators in `elementor.navigator.indicators`, the same registry Pro uses.
  They are always visible next to the row title; clicking one opens the element's Interactions tab or Custom CSS
  section (`focusElementPanel` from `@elementor/editor-editing-panel`).
- `data/layer-data.ts` reads everything from the row's own model.
- `sync-indicators.ts` re-renders only the changed rows, once per frame, and nothing while the Structure panel is closed.

Loaded only when V4 opt-in and atomic elements are both active (see `Structure_Indications` in the atomic widgets module).

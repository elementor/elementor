# @elementor/editor-navigator-indications

Interactions and Custom CSS badges on V4 elements in the Structure panel, and a filter for them.

It extends the legacy Structure panel through its hooks:

- `navigator/layout/show` and `navigator/layout/destroy` (actions): mount and unmount the filter UI.
- `navigator/element/badges` (filter): the badges each row shows.

Loaded only when V4 opt-in and atomic elements are both active (see `Structure_Indications` in the atomic widgets module).

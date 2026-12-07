Returns widget information for widget types promoted for discovery and new compositions. Types absent from this list are omitted on purpose (for example legacy containers you may still see in `elementor/get-page-structure`); call `elementor/get-widget-schemas` with an explicit `widget_type` when editing those nodes.

Default mode (`summary` omitted or true): Returns `{ widgets: [{ type, description }, ...] }`, the short index for widget discovery. Use it first to discover which widget types exist, then fetch schemas with `elementor/get-widget-schemas` and a `widget_type` array.

With `summary=false`: Returns a map of `widget_type` to JSON Schema for every widget. The output is very large; only use it when you really need every schema, and prefer `elementor/get-widget-schemas` with `widget_type`.

Values in the returned schemas are plain JSON. Send settings in `build-composition.element_config` and `manage-elements.settings` using this shape directly. Only keys listed under `properties` are accepted; put all visual styling in the `style` (CSS) input.

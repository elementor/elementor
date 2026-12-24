/**
 * The atom types a composite widget part may be, as `elementor/composite-widgets/allowed-part-types` lists them.
 * Named here so the agent does not reach for e-tabs, e-menu or an unmapped widget.
 */
export const COMPOSITE_PART_TYPES =
	'e-flexbox, e-div-block, e-grid, e-heading, e-paragraph, e-button, e-image, e-svg, e-divider, e-self-hosted-video';

/**
 * How the agent turns a classic (V3) widget into a saved atomic widget. Travels with the snapshot
 * tool's result, so the prompt the user sees stays one line.
 */
export const CONVERT_WIDGET_WORKFLOW = [
	'Rebuild this classic (V3) widget as a saved atomic widget with the same content, look and behavior. The classic widget stays on the page; do not change, move or delete anything on the page, and do not add the new widget to it.',
	'This snapshot holds the settings the user changed with their labels, the rendered HTML, the CSS from its settings, and the computed styles of each rendered node. If anything you need is missing, say what cannot be read and stop instead of guessing.',
	`Design the atomic widget as a composite widget: a template in the elementor/build-composition tag language with one root, part="name" on every element the panel targets, parts only of these types: ${ COMPOSITE_PART_TYPES }. Put the widget's content in element_config, reproduce the look in style as plain CSS from the computed styles (hover states included), and use interactions with a code effect only for behavior the classic widget has.`,
	'Behavior such as counting, animating, toggling or sliding is a code effect: an interaction item whose animation.code_effect holds a Motion script. Read the resource elementor://interactions/schema (the item shape, with animation.code_effect) and the guide elementor://interactions/code-effects, then the sections its index names at elementor://interactions/code-effects/<section>, before writing one. These are editor resources: read them with the editor resource getter. Do not report that code effects are unavailable without reading them.',
	'Keep the shape in any container: e-flexbox and e-div-block parts stretch to the full width by default, so give a part that hugs its content (an icon wrapper, a badge) an explicit width and height or width: fit-content, and give the part that should take the remaining space flex-grow: 1 with min-width: 0.',
	'Give it a panel: general sections with one field per content setting (title, description, icon, image, link; lists as a repeater; optional parts removable), and style sections with the choices that matter for this widget as presets or quick edits.',
	'Save it with elementor/manage-widget: action "create" with dry_run true first, fix every warning, then create it for real. Name it after the classic widget, with a one-sentence description.',
	'A new saved widget is in progress and has no panel tile yet: publish it with elementor/manage-widget action "publish" and its widget id, so it shows in My Elements.',
	'Finish by telling the user the widget is in My Elements in the elements panel, and offer to insert it.',
].join( '\n\n' );

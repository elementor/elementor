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
	"This snapshot holds the settings the user changed with their labels, the rendered HTML, the CSS from its settings, the stylesheet rules and @keyframes that apply to its nodes (rules: the widget's own frontend CSS, animations included), and the computed styles of each rendered node. If anything you need is missing, say what cannot be read and stop instead of guessing.",
	'Reproduce what the HTML and rules show, not an approximation of it: inline SVG decorations (highlight strokes, dividers, shapes) become an e-svg part with the same markup, and a CSS animation in rules becomes a code effect with the same motion, timing, delay and looping (an SVG stroke drawn with stroke-dasharray or pathLength stays a drawn stroke).',
	'Never drop media or states: a background image in the computed styles stays a background image on the matching part (its overlay, usually a ::before or ::after in rules, becomes a child e-div-block with that color, under the content), an <img> becomes an e-image part with the same src, and :hover rules (zoom, color or background changes) become hover styles of the part or a hover code effect.',
	`Design the atomic widget as a composite widget: a template in the elementor/build-composition tag language with one root, part="name" on every element the panel targets, parts only of these types: ${ COMPOSITE_PART_TYPES }. Put the widget's content in element_config, reproduce the look in style as plain CSS from the computed styles (hover states included), and use interactions with a code effect only for behavior the classic widget has.`,
	'Behavior such as counting, animating, toggling or sliding is a code effect: an interaction item whose animation.code_effect holds a Motion script. Read the resource elementor://interactions/schema (the item shape, with animation.code_effect) and the guide elementor://interactions/code-effects, then the sections its index names at elementor://interactions/code-effects/<section>, before writing one. These are editor resources: read them with the editor resource getter. Do not report that code effects are unavailable without reading them.',
	'Keep the shape in any container: e-flexbox and e-div-block parts stretch to the full width by default, so give a part that hugs its content (an icon wrapper, a badge) an explicit width and height or width: fit-content, and give the part that should take the remaining space flex-grow: 1 with min-width: 0.',
	'Give it a panel: general sections with one field per content setting (title, description, icon, image, link; lists as a repeater; optional parts removable), and style sections with the choices that matter for this widget as presets or quick edits.',
	'Save it with elementor/manage-widget: action "create" with dry_run true first, fix every warning, then create it for real. Name it after the classic widget, with a one-sentence description.',
	'A new saved widget is in progress and has no panel tile yet: publish it with elementor/manage-widget action "publish" and its widget id, so it gets a tile under My Widgets.',
	"Finish by telling the user the widget's name and that its tile is under My Widgets in the elements panel; dragging the tile onto the page shows it. Do not insert it on the page and do not offer to.",
].join( '\n\n' );

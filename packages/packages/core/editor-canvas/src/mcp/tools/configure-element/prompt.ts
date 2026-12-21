import { toolPrompts } from '@elementor/editor-mcp';

import { DYNAMIC_TAGS_URI } from '../../resources/dynamic-tags-resource';
import { WIDGET_SCHEMA_URI } from '../../resources/widgets-schema-resource';

const ICONS_SECTION = `# Icons (the \`svg\` property on e-svg)
The \`svg\` property accepts two variants. Prefer a library icon for iconography (carts, arrows, social marks, check marks) — it needs no upload and inherits \`color\` via \`currentColor\`. Use an uploaded file only for custom artwork such as a brand logo.

Resolve the icon with the \`find-icons\` tool FIRST, then copy its \`value\` and \`library\` verbatim. Never assemble those strings yourself: Font Awesome renamed many icons between major versions (\`shopping-cart\` became \`cart-shopping\`), so a plausible guess renders nothing. \`find-icons\` matches on names, aliases, human search terms, and categories, so describe the intent — "add to cart" finds \`cart-shopping\`. It takes a batch of \`queries\`, so resolve every icon you need in one call.

Library icon (note the nested PropValues — \`value\` and \`library\` are each a \`string\` PropValue):
{ "$$type": "icon", "value": { "value": { "$$type": "string", "value": "fa-solid fa-cart-shopping" }, "library": { "$$type": "string", "value": "fa-solid" } } }

Uploaded SVG file:
{ "$$type": "svg-src", "value": { "id": { "$$type": "image-attachment-id", "value": 123 } } }

Size and colour an e-svg through \`style\` (\`width\`, \`height\`, \`color\`), never through \`propertiesToChange\`.
`;

const ICON_EXAMPLE = `
Setting a Font Awesome icon on an e-svg, after resolving it with \`find-icons\`:

\`\`\`json
{
  propertiesToChange: {
    svg: {
      $$type: 'icon',
      value: {
        value: { $$type: 'string', value: 'fa-solid fa-cart-shopping' },
        library: { $$type: 'string', value: 'fa-solid' }
      }
    }
  },
  style: {
    'width': '1.25rem',
    'height': '1.25rem',
    'color': '#1a1a1a'
  },
  elementId: 'element-id',
  elementType: 'e-svg'
};
\`\`\`
`;

export const CONFIGURE_ELEMENT_GUIDE_URI = 'elementor://canvas/tools/configure-element-guide';

export const generatePrompt = () => {
	const configureElementToolPrompt = toolPrompts( 'configure-element' );

	configureElementToolPrompt.description( `
Configure an existing element on the page.

# **CRITICAL - REQUIRED INFORMATION (Must read before using this tool)**
1. [${ WIDGET_SCHEMA_URI }] — schema for the element type. **V4** widgets (atomic) use PropType schemas; **V3** widgets and layout elements (\`container\`, \`section\`, \`column\`) use a V3 controls schema (\`version: "v3"\`).
2. [elementor://global-variables] — **Design tokens for styling**: use labels in CSS as \`var(--label)\` or \`var(--label, fallback)\`; only variables listed here are valid.
3. **Styling** (\`style\` parameter): flat map of CSS property → value strings — **not** PropValues. V4: converted to atomic styles; leftover declarations become custom CSS. V3: mapped to native widget/wrapper controls (with per-widget transformers for common widgets) or \`custom_css\` when Elementor Pro is active.
4. **Current state**: \`get-element-configuration-values\` returns V4 \`properties\` as PropValues and \`style\` in stored form; when writing V4, send raw CSS in \`style\`, not copied PropValues.

Before using this tool, read the schema at editor-canvas__elementor://widgets/schema/{widgetType}

# V4 elements (atomic_props_schema)
\`propertiesToChange\` uses PropValues with \`$$type\` wrappers. \`style\` is raw CSS converted server-side to atomic styles.

# V3 elements (no atomic_props_schema)
Includes legacy widgets and layout elements \`container\`, \`section\`, \`column\`. \`propertiesToChange\` uses plain control values matching the V3 controls schema at [${ WIDGET_SCHEMA_URI }] — **no** \`$$type\` wrapper. \`style\` is raw CSS mapped to native controls (e.g. \`heading\`, \`button\`, \`text-editor\`, \`image\`, \`container\` transformers) and unmapped declarations fall back to \`custom_css\` when Elementor Pro is active (otherwise skipped with a warning).

# When to use this tool
When a user requires to change anything in an element, such as updating text, colors, sizes, or other configurable properties.
This tool handles elements of type "widget".
This tool handles styling elements, using the "style" parameter (raw CSS as a property → value map).

To CLEAR a property (i.e., set it to default or none), provide null as a value - example: \`background-color: null\`.

The element's schema must be known before using this tool.

**V4 PropValue structure (for \`propertiesToChange\` on V4 elements only — not for \`style\`):**
{
    "$$type": string, // MANDATORY as defined in the PropType schema under the "key" property
    value: unknown // The value according to the PropType schema for kinds of "array", use array with PropValues items inside. For "object", read the shape property of the PropType schema. For "plain", use strings.
}

<IMPORTANT>
ALWAYS MAKE SURE you have the PropType schemas for the element you are configuring. If you are not sure, retrieve the schema from the resources mentioned above.
</IMPORTANT>

You can use multiple property changes at once by providing multiple entries in the propertiesToChange object.
Some properties are nested, use the root property name, then objects with nested values inside, as the complete schema suggests.

Make sure you have the "widget-schema-by-type" resource available to retrieve the schema for the element type you are configuring.

# How to configure V4 elements
We use a dedicated PropType Schema for configuring V4 element properties (propertiesToChange). When you configure an element property, you must use the EXACT PropType Value as defined in the schema.
For styling, use the "style" parameter with raw CSS declarations (property → value strings) - e.g. \`color: var(--primary-text, #000); height: 4rem;\`;
For all non-primitive entries in \`propertiesToChange\`, provide the schema \`key\` as \`$$type\` in the generated object, as it is MANDATORY for parsing.

Use the EXACT PropType schema given, and ALWAYS include the \`key\` from the schema for every property you are changing in \`propertiesToChange\`.

# Dynamic tags
A value can be made dynamic wherever its schema exposes a variant with "$$type": "dynamic". This may be the property root OR a NESTED field: for example an image is made dynamic on its "src" (the root stays "image"), NOT on the whole "image" value.
Put the dynamic object EXACTLY at the node whose schema offers the "dynamic" variant, in place of the static variant. The variant's "name" enumerates the tags allowed at that node.
1. Read the [${ DYNAMIC_TAGS_URI }] resource for each allowed tag's settings schema.
2. Provide, at that node:
{
  "$$type": "dynamic",
  "value": {
    "name": "<allowed tag name>",
    "settings": { /* strictly per the tag's settings schema */ }
  }
}
Image example: { "$$type": "image", "value": { "src": { "$$type": "dynamic", "value": { "name": "<image tag>", "settings": { ... } } } } }
Do NOT send "group" (it is resolved automatically). Use { "settings": {} } only when the tag has no settings.

${ ICONS_SECTION }` );

	configureElementToolPrompt.parameter( 'elementId', 'The ID of the element to configure. MANDATORY.' );

	configureElementToolPrompt.parameter(
		'elementType',
		'The type of the element to configure (e.g. e-heading, e-button, heading, container). MANDATORY.'
	);

	configureElementToolPrompt.parameter(
		'propertiesToChange',
		'An object containing the properties to change, with their new values. MANDATORY. When updating a style only, provide an empty object.'
	);

	configureElementToolPrompt.parameter(
		'style',
		'A flat map of raw CSS declarations (property → value), e.g. { "line-height": "1.25rem", "color": "var(--primary-text, #000)" }. font-family must be a single Google Font name or a var(--label) — no fallback stacks. Set a value to null to reset that property to its default. OPTIONAL.'
	);

	configureElementToolPrompt.parameter(
		'breakpoint',
		'Breakpoint id the "style" declarations are written to, e.g. "tablet" or "mobile". Omit it to write to desktop, which applies to all screen sizes unless a smaller breakpoint overrides it. When the request names a screen size, or the context names the active breakpoint, pass it. OPTIONAL.'
	);

	configureElementToolPrompt.example( `
\`\`\`json
{
  propertiesToChange: {
    // List of properties TO CHANGE, following the PropType schema for the element as defined in the resource [${ WIDGET_SCHEMA_URI }]
    title: {
      $$type: 'string',
      value: 'New Title Text'
    },
    border: {
      $$type: 'boolean',
      value: false
    },
  },
  style: {
    'line-height': '1.25rem',
    'color': 'var(--primary-text, #000)'
  },
  elementId: 'element-id',
  elementType: 'element-type'
};
\`\`\`
` );

	configureElementToolPrompt.example( ICON_EXAMPLE );

	configureElementToolPrompt.instruction(
		'For V4 elements, the $$type property is MANDATORY for every value in propertiesToChange; for V3 elements, pass plain control values without $$type. Neither uses $$type in the style parameter (raw CSS only).'
	);

	configureElementToolPrompt.instruction(
		"Turning a Menu entry's Submenu on while Submenu creation is not available on the license does not fail the call: the Submenu is left off, the other changes are applied, and the refusal is reported in the response warnings. The server tools (build-composition, manage-elements) behave the same way."
	);

	configureElementToolPrompt.instruction( `
V4 only: If MCP fails, give manual steps using V4 UI.

V4 Editor structure:
Panel tabs: General (→ Settings section: ID, Tag, and Link where the widget supports it), Style, Interactions.
NO Advanced tab. Never mention Advanced tab.
Note: \`link\` is valid only when the element's PropType schema (which you must already have) includes a \`link\` property. Sending \`link\` to a widget whose schema lacks it is skipped and reported in the response \`warnings\` (other changes still apply) and the link is lost.
` );

	return configureElementToolPrompt.prompt();
};

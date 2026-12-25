import { type MCPRegistryEntry } from '@elementor/editor-mcp';

import { initSaveGuidedTourTool } from './save-guided-tour-tool';
import { initScreenLabelsTool } from './screen-labels-tool';
import { initStartGuidedTourTool } from './start-guided-tour-tool';

export const GUIDED_TOURS_MCP_NAMESPACE = 'guided_tours';

export const GUIDED_TOURS_MCP_INSTRUCTIONS =
	'Walk the user through the live editor with a generated guided tour: screen-labels lists what is on screen, start-guided-tour highlights it step by step.';

export const GUIDED_TOURS_MCP_DOCS = `# Guided tours
Explain a feature by walking the user through the live editor instead of describing it. A tour is a sequence of
driver.js popovers, each pinned to an element of the editor chrome (top bar, left rail, side panel, structure
panel, open menus). The preview canvas is never a target.

## Workflow
1. Call \`screen-labels\` first, every time. It returns the labels visible right now, grouped by region, with a
   \`handle\` per entry (\`region:Label#index\`). Write steps against these; never invent labels.
2. Adapt to the current state. If the element the user asks about is not on the page, start by inserting one:
   target its card in the elements panel ("Add Element" in the sidebar opens the panel if it is closed) and set
   \`clickBeforeNext: true\` so advancing inserts it and opens its editing panel.
   A tour can only click; it cannot type or pick options. When the feature needs something to exist first (a
   global class, a variable, a component, a page), create it with the matching tool before the tour, say so to
   the user, and then tour the result: the class applied in the Classes field, the variable in its picker.
3. Call \`start-guided-tour\` with 4–8 steps. One idea per step, in the order a user would do it. Plain text only.
4. Read the result: steps whose target is not on screen (and does not follow a click that could reveal it) are
   skipped and listed; tell the user which parts you could not show.
5. Saving: the popover offers "Save tour". If the user asks you to keep the tour, call \`save-guided-tour\`;
   saved tours replay from Help > Tours in the editor sidebar, and the user can delete them there.

## Writing steps
- \`target\`: always a handle from \`screen-labels\` (\`region:Label#index\`). A plain label also works but
  collides easily: "Structure" is both the top-bar button and the panel section ("Structure section"), and an
  exact match anywhere beats the one you meant. Matching is exact, then case-insensitive, then substring; the
  handle's region wins ties, otherwise the first match on screen.
- A target must be visible when its step is reached. Controls inside a collapsed section or an unselected tab
  need a preceding step that clicks the section header or the tab (\`clickBeforeNext: true\`).
- \`title\`: 2–5 words. \`text\`: 1–2 sentences on what this control does and why it matters here.
- \`clickBeforeNext: true\` clicks the target when the user presses Next: use it to open a panel, insert an
  element, switch a tab, or expand a section before the next step points into it. It is ignored on the last
  step. The step after a click may target something that only appears after it.
- \`side\`: where the popover sits relative to the target (top, right, bottom, left); omit to let driver.js pick.
- \`intro\` (optional): one or two sentences shown centered before the first step. \`title\` names the tour.
- Labels repeat (several "Size" controls, every card has "Add to Favorites"): pick the handle with the right
  index, or point at the section heading instead.

## Example
\`\`\`json
{
  "title": "Collection loop",
  "intro": "A collection loop repeats a template for every post of a query. Let's add one and tune it.",
  "steps": [
    { "target": "panel:Loop#0", "title": "Insert a loop", "text": "This card adds a Collection Loop to the page. Press Next to insert it.", "clickBeforeNext": true },
    { "target": "panel:Source#0", "title": "Choose the source", "text": "Pick which content the loop repeats: posts, pages or a custom type." },
    { "target": "panel:Items per page#0", "title": "How many items", "text": "Limits the number of items each page of results shows." },
    { "target": "panel:Order by#0", "title": "Sorting", "text": "Date, title or a custom field decide the order." }
  ]
}
\`\`\``;

export function initMcp( reg: MCPRegistryEntry ) {
	reg.setMCPDescription( GUIDED_TOURS_MCP_INSTRUCTIONS );
	initScreenLabelsTool( reg );
	initStartGuidedTourTool( reg );
	initSaveGuidedTourTool( reg );
}

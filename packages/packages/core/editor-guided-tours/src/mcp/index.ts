import { type MCPRegistryEntry } from '@elementor/editor-mcp';

import { initSaveGuidedTourTool } from './save-guided-tour-tool';
import { initScreenLabelsTool } from './screen-labels-tool';
import { initStartGuidedTourTool } from './start-guided-tour-tool';

export const GUIDED_TOURS_MCP_NAMESPACE = 'guided_tours';

export const GUIDED_TOURS_MCP_INSTRUCTIONS =
	'Walk the user through the live editor with a generated guided tour: screen-labels lists what is on screen, start-guided-tour prepares the tour the user starts with one click. ' +
	'Start one at once when the user asks to be shown or walked through something ("show me", "walk me through", "guide me", "where is"); for a plain how-to question answer in text and offer to show it in the editor.';

export const GUIDED_TOURS_MCP_DOCS = `# Guided tours
Explain a feature by walking the user through the live editor instead of describing it. A tour is a sequence of
driver.js popovers, each pinned to an element of the editor chrome (top bar, left rail, side panel, structure
panel, open menus). The preview canvas is never a target. A tour can only click; it cannot type, pick options or
create anything.

## When to make a tour
- Start one right away when the user asks to be shown: "show me", "walk me through", "guide me", "take me
  through", "where is", "where do I find", or when they accept an offer to show them.
- A plain how-to question about the editor ("how do I add an animation?") gets a short text answer, then one
  line offering the tour: "Want me to show you in the editor?". Build the tour only when they say yes.
- Conceptual or general questions ("what is a variable?", "does Elementor support X?", pricing, plans, help
  center topics) get a text answer and no tour offer.
- Never make a tour the user did not ask for or accept: it takes over the editor and may change the page.

## Workflow
1. Prepare the state before anything else. Whatever the tour points at has to exist: a class to apply, a
   variable to pick, a component in the Components panel. Create it with that feature's own tool first
   (manage-classes + apply-global-class, manage-global-variable, manage-component) and tell the user what you
   created. \`start-guided-tour\` refuses a tour about classes, variables or components while none exist. This
   does not replace doing it in the tour: when the point of the tour is creating the thing, the user still
   creates one inside the tour (see "The tour has to make it happen"); your prepared one only makes sure the
   panels the tour visits are not empty.
2. Always start the tour by inserting a fresh element of the right kind, even if a similar one is already on the
   page or selected: target its card in the elements panel ("Add Element" in the sidebar opens the panel if it
   is closed) with \`clickBeforeNext: true\`, so advancing inserts it and opens its editing panel. The only
   exception is when the user asks about an element that is already on the page. Inserting an element switches
   the panel to that element's settings, so before inserting another one add a step that clicks "Add Element"
   in the sidebar (\`sidebar:Add Element#0\`, \`clickBeforeNext\`) to bring the elements panel back.
3. Call \`screen-labels\` right before writing the steps, every time. It returns the labels visible now, grouped by
   region, with a \`handle\` per entry (\`region:Label#index\`). Write steps against these; never invent labels.
   The elements panel groups its cards in collapsible categories (Layout, Content, Media, Interactive, Form).
   A collapsed category's cards are not on screen and not in the list, but the category header is, with
   \`expanded: false\`. A card you expect but do not see (Menu, Tabs, Accordion, Loop) is inside such a category:
   add a step on the header with \`clickBeforeNext: true\` and target the card in the next step. Never ask the
   user to search or scroll the panel for you.
4. Walk the path before you write it. A tour is a sequence of clicks that gets the user to the result, and you
   can only target what you have seen, so open each stop yourself first with \`screen-labels\` and \`open\`:
   \`open: "sidebar:Site content#0"\` lists the Site content panel (Add new, Pages, Posts), then
   \`open: "panel:Add new#0"\` lists what that offers, and so on until the control that finishes the task. The
   result marks the labels each click revealed; those are the targets of the step after the one that clicks it.
   When you call \`start-guided-tour\`, the editor is put back as it was before the walk, so write the tour from
   the user's starting screen: the first step clicks what opens the path, it does not assume it is open.
   The walk only opens and selects things in the editor chrome. It never builds, changes or deletes anything on
   the page: a tour is never prepared with \`build-composition\`, \`configure-element\` or \`delete-element\`,
   and the user never sees a temporary element. An element's settings are on screen only while it is selected:
   when the user asks about an element already on the page, select it in the structure panel
   (\`open: "structure:Flexbox#0"\`) and open its tabs and sections to read them. When the tour inserts a new
   element, read the settings steps from an existing element of the same kind; if the page has none, the tour
   ends at inserting it and the chat reply says to ask again for its settings once it is on the page.
   A step after a click may only target what \`screen-labels\` listed behind that click; a label you have not
   seen is refused.
   A click in the walk that changes the page (Create an interaction, Add item) is allowed: \`screen-labels\`
   says so in its message, the change is undone when the tour starts, and the tour step that clicks it makes
   it for real, so the steps behind it find what you saw.
   The settings of a selected element sit in collapsible sections listed as \`panel:Layout section#0\`,
   \`panel:Spacing section#0\` and so on, with \`expanded\`; the fields inside (Direction, Gaps, Wrap) are listed
   only while the section is open, so open it with \`open\` to see them. At run time a step on such a field
   opens its section by itself, so no step on the header is needed unless the header is the point.
5. Call \`start-guided-tour\` with as many steps as the path needs, usually 3–8 and sometimes one or two.
   One idea per step, in the order a user would do it. The tour does
   not start by itself: a "Start tour" prompt (title, intro, Start tour / Dismiss) appears at the top of the canvas and the user clicks it when ready.
6. Read the result. When a target is not on screen the tour is not started and the missing targets are listed
   with close labels. If the missing control is the feature itself (the Loop card when the site has no Pro, a
   panel this page type does not have), do not try again with the step removed: answer in text that the feature
   is not available here and what would make it available. Otherwise fix those targets and call again.
7. After the tour is ready, keep the chat reply to two or three short sentences: what it will show, "click Start
   tour when you're ready", and an offer to keep the tour for later. Do not repeat the steps in chat and do not
   add a manual how-to next to the tour. If the user says yes to keeping it, call \`save-guided-tour\`; saved
   tours replay from Help > Tours in the editor sidebar, where the user can also delete them.

## A tour is made of clicks, not pointers
A tour for "how do I add a page" opens Site content, clicks Add new, picks Page and ends on the new page with
Publish highlighted: the user did the thing by pressing Next. A tour that points at the menu, the panel icon,
the Structure button and Publish with a sentence under each is a slideshow and teaches nothing. At least one
step in any how-to tour has \`clickBeforeNext\` or \`rightClickBeforeNext\`, and the steps follow the order of
the clicks you walked with \`screen-labels\` + \`open\`.

## The tour ends where the question is answered
The last step shows the thing the user asked about, done: the submenu item in the Menu items list, the new
variable in its panel, the animation set on the element. A tour that inserts the element and stops at its first
setting is not a tour of the feature. If reaching that state needs the user to act on a control (add an item,
pick a value), the step highlights that control and says what to do, and a later step shows the result.

## When the element is not on the page yet
Settings exist only on an element that is on the page, and the walk never inserts one. When the user asks about
an element the page does not have (a responsive Flexbox, a hero, a form), the tour is the insert: the steps that
reach its card and insert it, and nothing after. Do not pad it with steps that are on screen but beside the
point, such as switching device views or opening unrelated panels. Say in the chat reply that the tour puts the
element on the page and that asking again once it is there gives a tour of its settings; the second tour reads
those settings from the real element.

## No filler steps
Every step is part of doing the thing the user asked about. Never pad a tour with steps that only point at a
panel that is already open ("the elements panel, already open here"), at the search field, at the Structure
button, or at Publish at the end. If the feature's own controls are not on screen and no click in the tour
brings them, there is no tour to make: say so in text.

## The tour has to make it happen
A tour that only describes an action teaches nothing. Every action the feature needs is done inside the tour:
either a step does it (\`clickBeforeNext\` inserts, opens, switches; \`rightClickBeforeNext\` opens a context
menu) or the user does it on the control the step highlights (clicks a menu item, types a name in a dialog).
The tour then goes on to show the result (the new item in its panel, the editor in its new mode). Never write
"the tour can't do this part" or end before the thing exists. If an action is only reachable by a right-click,
use \`rightClickBeforeNext\` on the element in the Structure panel and target the menu item in the next step.

## Wording
- Say what the user does or gets, not what the thing "is": "Save a font once and reuse it anywhere on the
  site", not "A font variable is a named font you define once". No definitions, no jargon.
- The intro is one or two short sentences on what the tour will do. Each step: one sentence on what this is,
  one on what to do (or what happens on Next). Under 25 words per step.

## Writing steps
- \`target\`: always a handle from \`screen-labels\` (\`region:Label#index\`). A plain label also works but
  collides easily: "Structure" is both the top-bar button and the panel section ("Structure section"), and an
  exact match anywhere beats the one you meant. A handle is matched exactly, then case-insensitively, then by
  substring, but only inside its region; a plain label searches the whole screen.
- The highlight covers the whole control a label belongs to (the field row for "Font family", an open section
  with its body, a panel title with its whole panel), so target the label of the thing you explain.
- A target must be visible when its step is reached. Controls inside a collapsed section or an unselected tab
  need a preceding step on the section header or the tab with \`clickBeforeNext: true\`. A tab or section opens
  as soon as that step appears, so the user sees it open while reading: write "This is the Style tab", never
  "Press Next to open it". A section that is already open is left open, never toggled closed.
- \`clickBeforeNext: true\` on anything else (insert an element, open a panel from the sidebar, press a button)
  clicks the target when the user presses Next, so the page changes only after the user read why. It is ignored
  on the last step. The step after a click may target something that only appears after it. It is never applied to Publish,
  Update, Delete, Discard or Trash: the step highlights such a control and the user clicks it themselves.
- \`rightClickBeforeNext: true\` opens the context menu of the target when the user presses Next, instead of
  clicking it. Use it for actions that live in a right-click menu, such as "Create component" on a container in
  the Structure panel: one step on the container with \`rightClickBeforeNext\`, then a step whose target is the
  menu item's label. The user clicks the item and fills in any dialog themselves; the tour waits while the dialog
  is open and continues afterwards. Never tell the user the tour cannot right-click: it can.
- Some panels need a saved page: opening the Design System with unsaved changes shows a "save first" dialog.
  The tour pauses while the dialog is open and resumes when the user closes it, but it is better to save the
  page yourself after your preparation, or to say in the intro that the editor will ask to save.
- \`side\`: where the popover sits relative to the target (top, right, bottom, left); omit to let driver.js pick.
- \`intro\` (optional): one or two sentences shown at the top of the canvas before the first step. \`title\`
  names the tour on the prompt and in Help > Tours.
- Labels repeat (several "Size" controls, every card has "Add to Favorites"): pick the handle with the right
  index, or point at the section heading instead.

## Writing the text
- Plain words a first-time user knows. No jargon, no metaphors ("plug into", "lives in"), no marketing.
- \`title\`: 2–5 words naming the control as the UI names it ("Font family", "Classes field").
- \`text\`: one sentence on what the control does, one on what to do here. Name buttons and tabs exactly as the
  UI does. Say "Press Next to open it" when the step clicks something.
- Example: "Variables can be used in style fields such as font family and text color. Press Next to open the
  Typography section." Not: "Variables plug into style fields."

## Example
\`\`\`json
{
  "title": "Collection loop",
  "intro": "A collection loop repeats a template for every post of a query. Let's add one and tune it.",
  "steps": [
    { "target": "panel:Loop#0", "title": "Insert a loop", "text": "This card adds a Collection Loop to the page. Press Next to insert it.", "clickBeforeNext": true },
    { "target": "panel:Source#0", "title": "Source", "text": "Choose which content the loop repeats: posts, pages or a custom type." },
    { "target": "panel:Items per page#0", "title": "Items per page", "text": "Sets how many items one page of results shows." },
    { "target": "panel:Order by#0", "title": "Order by", "text": "Choose the field that decides the order: date, title or a custom field." }
  ]
}
\`\`\``;

export function initMcp( reg: MCPRegistryEntry ) {
	reg.setMCPDescription( GUIDED_TOURS_MCP_INSTRUCTIONS );
	initScreenLabelsTool( reg );
	initStartGuidedTourTool( reg );
	initSaveGuidedTourTool( reg );
}

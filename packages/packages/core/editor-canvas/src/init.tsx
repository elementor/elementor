import { injectIntoLogic, injectIntoTop } from '@elementor/editor';
import { getMCPByDomain } from '@elementor/editor-mcp';

import { ClassesRename } from './components/classes-rename';
import { ElementsOverlays } from './components/elements-overlays';
import { InteractionsRenderer } from './components/interactions-renderer';
import { StyleRenderer } from './components/style-renderer';
import { initFormAncestorEnforcement } from './form-structure/enforce-form-ancestor-commands';
import { initFormAtomAddedHints } from './form-structure/form-atom-added-hints';
import { initHiddenFieldHint } from './form-structure/hidden-field-hint';
import { initDuplicateFormAtomsPrevention } from './form-structure/prevent-duplicate-form-atoms-commands';
import { initFormNestingPrevention } from './form-structure/prevent-form-nesting-commands';
import { initSettingsTransformers } from './init-settings-transformers';
import { initStyleTransformers } from './init-style-transformers';
import { initLegacyViews } from './legacy/init-legacy-views';
import { initListType } from './legacy/list-type';
import { initViewReplacements } from './legacy/replacements/manager';
import { initTabsModelExtensions } from './legacy/tabs-model-extensions';
import { initCanvasMcp } from './mcp/canvas-mcp';
import { mcpDescription } from './mcp/mcp-description';
import { initMenuPlacementPrevention } from './menu-structure/prevent-menu-placement-commands';
import { initBlockInPhrasingPrevention } from './phrasing-structure/prevent-block-in-phrasing-commands';
import { initPhrasingChildrenSync } from './phrasing-structure/sync-phrasing-children';
import { initLinkInLinkPrevention } from './prevent-link-in-link-commands';
import { initStructureLock } from './structure-lock/init-structure-lock';
import { initStyleCommands } from './style-commands/init-style-commands';

export function init() {
	initStyleTransformers();
	initStyleCommands();

	initMenuPlacementPrevention();
	initLinkInLinkPrevention();
	initBlockInPhrasingPrevention();
	initPhrasingChildrenSync();
	initFormNestingPrevention();
	initFormAncestorEnforcement();
	initHiddenFieldHint();
	initDuplicateFormAtomsPrevention();
	initFormAtomAddedHints();
	initStructureLock();

	initViewReplacements();

	initLegacyViews();

	initSettingsTransformers();

	injectIntoTop( {
		id: 'elements-overlays',
		component: ElementsOverlays,
	} );

	injectIntoTop( {
		id: 'canvas-style-render',
		component: StyleRenderer,
	} );

	injectIntoTop( {
		id: 'canvas-interactions-render',
		component: InteractionsRenderer,
	} );

	injectIntoLogic( {
		id: 'classes-rename',
		component: ClassesRename,
	} );

	initCanvasMcp(
		getMCPByDomain( 'canvas', {
			instructions: `Everything related to V4 ( Atomic ) canvas.
# Canvas workflow
- Configure element settings and styles with configure-element
- Delete existing V3 or V4 elements with delete-element
- Get page structure and element configuration values
`,
			docs: mcpDescription,
		} )
	);

	initTabsModelExtensions();
	initListType();
}

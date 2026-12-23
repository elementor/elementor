import { type MCPRegistryEntry } from '@elementor/editor-mcp';
import { Schema } from '@elementor/editor-props';

import { initAvailableWidgetsResource } from './resources/available-widgets-resource';
import { initBestPracticesResource } from './resources/best-practices-resource';
import { initBreakpointsResource } from './resources/breakpoints-resource';
import { initDocumentStructureResource } from './resources/document-structure-resource';
import { initDynamicTagsResource } from './resources/dynamic-tags-resource';
import { initEditorStateResource } from './resources/editor-state-resource';
import { initGeneralContextResource } from './resources/general-context-resource';
import { initSelectedElementResource } from './resources/selected-element-resource';
import { initWidgetsSchemaResource } from './resources/widgets-schema-resource';
import { initBuildCompositionTool } from './tools/build-composition/tool';
import { initConfigureElementTool } from './tools/configure-element/tool';
import { initDeleteElementTool } from './tools/delete-element/tool';
import { initFindIconsTool } from './tools/find-icons/tool';
import { initGetPageStructureTool } from './tools/get-page-structure/tool';
import { getDynamicTagNamesByCategories } from './utils/resolve-dynamic-tag';

export const initCanvasMcp = ( reg: MCPRegistryEntry, interactionsMcpEntry: MCPRegistryEntry ) => {
	// TODO: Remove this comment once 4.2 released
	// NOTE: Style schema removed in favor of css-to-schema functionality [ED-24441]
	// Reference code can be found at any commit prior to `d338e816f0c97b90b52fe2f1ef0bfe2aad816ab0`
	Schema.setDynamicTagNamesResolver( getDynamicTagNamesByCategories );
	initWidgetsSchemaResource( reg );
	initAvailableWidgetsResource( reg );
	initDocumentStructureResource( reg );
	initDynamicTagsResource( reg );
	initSelectedElementResource( reg );
	initEditorStateResource( reg );
	initGeneralContextResource( reg );
	initBestPracticesResource( reg );
	initConfigureElementTool( reg );
	initDeleteElementTool( reg );
	initFindIconsTool( reg );
	initGetPageStructureTool( reg );
	initBuildCompositionTool( reg );
	[ reg, interactionsMcpEntry ].forEach( ( entry ) => initBreakpointsResource( entry ) );
};

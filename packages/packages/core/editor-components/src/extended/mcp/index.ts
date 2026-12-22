import { type MCPRegistryEntry } from '@elementor/editor-mcp';

import { initComponentsListResource } from './components-list-resource';
import { initManageComponentTool } from './manage-component-tool';

export function initMcp( reg: MCPRegistryEntry ) {
	const { setMCPDescription, waitForReady } = reg;

	setMCPDescription( `Components V4 MCP Server - Tools for creating and managing reusable components.` );

	waitForReady().then( () => {
		initComponentsListResource( reg );
		initManageComponentTool( reg );
	} );
}

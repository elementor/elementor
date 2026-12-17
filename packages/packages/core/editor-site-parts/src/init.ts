import { getMCPByDomain } from '@elementor/editor-mcp';
import { hasProInstalled } from '@elementor/utils';

import { SITE_PARTS_MCP_INSTRUCTIONS } from './mcp/instructions';
import { initManageSitePartsTool } from './mcp/tools/manage-site-parts';

export function init(): void {
	if ( hasProInstalled() ) {
		return;
	}

	initManageSitePartsTool(
		getMCPByDomain( 'site_parts', {
			instructions: SITE_PARTS_MCP_INSTRUCTIONS,
		} )
	);
}

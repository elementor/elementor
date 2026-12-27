import { getMCPByDomain } from '@elementor/editor-mcp';

import { GUIDED_TOURS_MCP_DOCS, GUIDED_TOURS_MCP_INSTRUCTIONS, GUIDED_TOURS_MCP_NAMESPACE, initMcp } from './mcp';

export function init() {
	initMcp(
		getMCPByDomain( GUIDED_TOURS_MCP_NAMESPACE, {
			instructions: GUIDED_TOURS_MCP_INSTRUCTIONS,
			docs: GUIDED_TOURS_MCP_DOCS,
		} )
	);
}

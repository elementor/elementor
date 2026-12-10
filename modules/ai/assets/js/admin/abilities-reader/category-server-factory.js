import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { buildCategoryServerCapabilities } from './ability-registration/category-server-capabilities';
import { registerAbilitiesOnServer } from './ability-registration/register-abilities-on-server';
import {
	buildCategoryMcpServerInternalName,
	buildCategoryServerInstructions,
	buildCategoryServerTitle,
} from './category-server-metadata';

export function createCategoryMcpServer( args ) {
	const capabilities = buildCategoryServerCapabilities( args.abilities );
	const server = new McpServer( {
		name: buildCategoryMcpServerInternalName( args.slug ),
		version: args.version,
		title: buildCategoryServerTitle( args.label ),
	}, {
		instructions: buildCategoryServerInstructions( args, capabilities ),
		capabilities: capabilities.resources ? { resources: capabilities.resources } : {},
	} );

	registerAbilitiesOnServer( server, args.abilities );

	return server;
}

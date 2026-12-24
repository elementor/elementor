import { zodToJsonSchema } from 'zod-to-json-schema';
import { type MCPRegistryEntry } from '@elementor/editor-mcp';
import { httpService } from '@elementor/http-client';
import { z } from '@elementor/schema';
import { isProActive } from '@elementor/utils';

import { baseSchema, proSchema } from '../tools/schema';

export const INTERACTIONS_SCHEMA_URI = 'elementor://interactions/schema';

const MCP_PROXY_URL = 'elementor/v1/mcp-proxy';

type ProxyResourceResponse = {
	data?: unknown;
};

/**
 * The site serves the full interaction item schema (code effects included when the experiment is on)
 * at the same URI. The editor registers this URI too, and an editor resource wins over the site's, so
 * it has to serve the site's schema; the legacy panel schema is only a fallback for when the site
 * cannot be reached.
 */
const readSiteSchema = async (): Promise< string | null > => {
	try {
		const response = await httpService().get< ProxyResourceResponse >( MCP_PROXY_URL, {
			params: { uri: INTERACTIONS_SCHEMA_URI },
		} );

		const data = response.data?.data;

		if ( typeof data === 'string' && data.length > 0 ) {
			return data;
		}

		return data && typeof data === 'object' ? JSON.stringify( data ) : null;
	} catch {
		return null;
	}
};

const legacySchemaText = (): string => {
	const schema = isProActive() ? { ...baseSchema, ...proSchema } : baseSchema;

	return JSON.stringify( zodToJsonSchema( z.object( schema ) ) );
};

export const initInteractionsSchemaResource = ( reg: MCPRegistryEntry ) => {
	const { resource } = reg;

	resource(
		'interactions-schema',
		INTERACTIONS_SCHEMA_URI,
		{
			description:
				'Schema of one interaction item: trigger, animation (presets and, when code interactions are on, animation.code_effect with a Motion script), timing and breakpoints.',
		},
		async () => {
			const text = ( await readSiteSchema() ) ?? legacySchemaText();

			return {
				contents: [
					{
						uri: INTERACTIONS_SCHEMA_URI,
						mimeType: 'application/json',
						text,
					},
				],
			};
		}
	);
};

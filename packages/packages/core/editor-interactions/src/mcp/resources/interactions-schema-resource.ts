import { zodToJsonSchema } from 'zod-to-json-schema';
import { type MCPRegistryEntry } from '@elementor/editor-mcp';
import { z } from '@elementor/schema';
import { isProActive } from '@elementor/utils';

import { baseSchema, proSchema } from '../tools/schema';
import { readSiteResource } from './site-resource';

export const INTERACTIONS_SCHEMA_URI = 'elementor://interactions/schema';

/**
 * The site serves the full interaction item schema (code effects included when the experiment is on)
 * at the same URI. The editor registers this URI too, and an editor resource wins over the site's, so
 * it has to serve the site's schema; the legacy panel schema is only a fallback for when the site
 * cannot be reached.
 */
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
			const text = ( await readSiteResource( INTERACTIONS_SCHEMA_URI ) ) ?? legacySchemaText();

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

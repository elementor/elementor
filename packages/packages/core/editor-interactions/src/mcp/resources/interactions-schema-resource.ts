import { type MCPRegistryEntry } from '@elementor/editor-mcp';
import { type HttpResponse, httpService } from '@elementor/http-client';

export const INTERACTIONS_SCHEMA_URI = 'elementor://interactions/schema';

const MCP_PROXY_URL = 'elementor/v1/mcp-proxy';

const fetchInteractionsSchema = async (): Promise< string > => {
	const { data } = await httpService().get< HttpResponse< string > >( MCP_PROXY_URL, {
		params: { uri: INTERACTIONS_SCHEMA_URI },
	} );

	return data.data ?? '{}';
};

export const initInteractionsSchemaResource = ( reg: MCPRegistryEntry ) => {
	const { resource } = reg;

	resource(
		'interactions-schema',
		INTERACTIONS_SCHEMA_URI,
		{
			description: 'Native interaction item schema: shape, allowed enums, and defaults.',
			mimeType: 'application/json',
		},
		async ( uri: URL ) => {
			return {
				contents: [
					{
						uri: uri.href,
						mimeType: 'application/json',
						text: await fetchInteractionsSchema(),
					},
				],
			};
		}
	);
};

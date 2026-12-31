import { httpService } from '@elementor/http-client';

const MCP_PROXY_URL = 'elementor/v1/mcp-proxy';

type ProxyResourceResponse = {
	data?: unknown;
};

/**
 * Reads a resource the site exposes through the MCP proxy, by its URI. Null when the site has
 * no such resource or cannot be reached.
 *
 * @param uri
 */
export const readSiteResource = async ( uri: string ): Promise< string | null > => {
	try {
		const response = await httpService().get< ProxyResourceResponse >( MCP_PROXY_URL, {
			params: { uri },
		} );

		const data = response.data?.data;

		if ( typeof data === 'string' ) {
			return data.length > 0 ? data : null;
		}

		return data && typeof data === 'object' ? JSON.stringify( data ) : null;
	} catch {
		return null;
	}
};

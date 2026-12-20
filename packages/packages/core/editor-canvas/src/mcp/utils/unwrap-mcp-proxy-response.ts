import { type HttpResponse } from '@elementor/http-client';

export function unwrapMcpProxyResponse< T >( response: HttpResponse< T > | unknown, operation: string ): T {
	if ( response && typeof response === 'object' && 'data' in response && response.data !== undefined ) {
		return ( response as HttpResponse< T > ).data;
	}

	const responseType = typeof response;
	throw new Error(
		`Unexpected response from mcp-proxy for ${ operation } (expected JSON envelope with data, received ${ responseType }).`
	);
}

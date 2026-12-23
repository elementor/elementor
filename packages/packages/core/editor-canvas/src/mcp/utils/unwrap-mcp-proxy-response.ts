import { type HttpResponse } from '@elementor/http-client';

export function unwrapMcpProxyResponse< T >( response: HttpResponse< T >, operation: string ): T {
	const value: unknown = response;

	if ( value && typeof value === 'object' && 'data' in value && value.data !== undefined && value.data !== null ) {
		return ( value as HttpResponse< T > ).data;
	}

	const responseType = typeof value;
	throw new Error(
		`Unexpected response from mcp-proxy for ${ operation } (expected JSON envelope with data, received ${ responseType }).`
	);
}

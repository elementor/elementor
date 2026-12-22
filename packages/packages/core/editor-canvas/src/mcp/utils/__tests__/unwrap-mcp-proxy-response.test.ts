import { type HttpResponse } from '@elementor/http-client';

import { unwrapMcpProxyResponse } from '../unwrap-mcp-proxy-response';

describe( 'unwrapMcpProxyResponse', () => {
	it( 'returns data when response has a valid envelope', () => {
		// Arrange
		const response = { data: { elements: [] }, meta: {} };

		// Act
		const result = unwrapMcpProxyResponse( response, 'get-page-structure' );

		// Assert
		expect( result ).toEqual( { elements: [] } );
	} );

	it( 'throws an actionable error when response is a non-JSON string', () => {
		// Arrange
		const response = '<!DOCTYPE html><html></html>' as unknown as HttpResponse< unknown >;

		// Act & Assert
		expect( () => unwrapMcpProxyResponse( response, 'get-page-structure' ) ).toThrow(
			'Unexpected response from mcp-proxy for get-page-structure (expected JSON envelope with data, received string).'
		);
	} );

	it( 'throws an actionable error when response envelope is missing data', () => {
		// Arrange
		const response = { meta: {} } as unknown as HttpResponse< unknown >;

		// Act & Assert
		expect( () => unwrapMcpProxyResponse( response, 'build-composition' ) ).toThrow(
			'Unexpected response from mcp-proxy for build-composition (expected JSON envelope with data, received object).'
		);
	} );

	it( 'throws an actionable error when response envelope has null data', () => {
		// Arrange
		const response = { data: null, meta: {} } as unknown as HttpResponse< unknown >;

		// Act & Assert
		expect( () => unwrapMcpProxyResponse( response, 'get-page-structure' ) ).toThrow(
			'Unexpected response from mcp-proxy for get-page-structure (expected JSON envelope with data, received object).'
		);
	} );
} );

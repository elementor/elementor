import { httpService } from '@elementor/http-client';

import { initInteractionsSchemaResource, INTERACTIONS_SCHEMA_URI } from '../interactions-schema-resource';

jest.mock( '@elementor/http-client', () => ( {
	httpService: jest.fn(),
} ) );

const mockedHttpService = httpService as jest.MockedFunction< typeof httpService >;

type ResourceHandler = ( uri: URL ) => Promise< { contents: { uri: string; mimeType: string; text: string }[] } >;

const captureHandler = (): ResourceHandler => {
	const resource = jest.fn();
	initInteractionsSchemaResource( { resource } as never );
	return resource.mock.calls[ 0 ][ 3 ] as ResourceHandler;
};

const readSchema = async () => {
	const handler = captureHandler();
	return handler( new URL( INTERACTIONS_SCHEMA_URI ) );
};

describe( 'interactions-schema-resource', () => {
	beforeEach( () => {
		jest.clearAllMocks();
	} );

	it( 'returns the interactions schema fetched from the server mcp-proxy', async () => {
		// Arrange
		const serverSchema = JSON.stringify( {
			type: 'object',
			properties: {
				animation: {
					properties: {
						effect: { enum: [ 'fade', 'slide', 'scale', 'code' ] },
						code_effect: { type: 'object' },
					},
				},
			},
		} );

		const get = jest.fn().mockResolvedValue( {
			data: { data: serverSchema },
		} );
		mockedHttpService.mockReturnValue( { get } as never );

		// Act
		const result = await readSchema();

		// Assert
		expect( get ).toHaveBeenCalledWith( 'elementor/v1/mcp-proxy', {
			params: { uri: INTERACTIONS_SCHEMA_URI },
		} );
		expect( result.contents ).toEqual( [
			{
				uri: INTERACTIONS_SCHEMA_URI,
				mimeType: 'application/json',
				text: serverSchema,
			},
		] );
	} );

	it( 'returns an empty json object string when the server returns no data', async () => {
		// Arrange
		const get = jest.fn().mockResolvedValue( { data: {} } );
		mockedHttpService.mockReturnValue( { get } as never );

		// Act
		const result = await readSchema();

		// Assert
		expect( result.contents[ 0 ].text ).toBe( '{}' );
	} );
} );

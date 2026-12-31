import { type MCPRegistryEntry } from '@elementor/editor-mcp';
import { httpService } from '@elementor/http-client';
import { isProActive } from '@elementor/utils';

import { initInteractionsSchemaResource, INTERACTIONS_SCHEMA_URI } from '../interactions-schema-resource';

jest.mock( '@elementor/http-client', () => ( {
	httpService: jest.fn(),
} ) );

jest.mock( '@elementor/utils', () => ( {
	...jest.requireActual( '@elementor/utils' ),
	isProActive: jest.fn( () => false ),
} ) );

const mockedHttpService = httpService as jest.MockedFunction< typeof httpService >;

type ResourceHandler = () => Promise< { contents: Array< { uri: string; mimeType: string; text: string } > } >;

const registerResource = () => {
	const resource = jest.fn();

	initInteractionsSchemaResource( { resource } as unknown as MCPRegistryEntry );

	const [ name, uri, options, handler ] = resource.mock.calls[ 0 ];

	return { name, uri, options, handler: handler as ResourceHandler };
};

describe( 'interactions schema resource', () => {
	beforeEach( () => {
		jest.clearAllMocks();
		( isProActive as jest.Mock ).mockReturnValue( false );
	} );

	it( 'registers the site schema URI', () => {
		mockedHttpService.mockReturnValue( { get: jest.fn() } as never );

		const { name, uri, options } = registerResource();

		expect( name ).toBe( 'interactions-schema' );
		expect( uri ).toBe( INTERACTIONS_SCHEMA_URI );
		expect( options.description ).toContain( 'code_effect' );
	} );

	it( 'serves the schema the site exposes at the same URI', async () => {
		const siteSchema = JSON.stringify( {
			type: 'object',
			properties: { animation: { properties: { code_effect: {} } } },
		} );
		const get = jest.fn().mockResolvedValue( { data: { data: siteSchema } } );
		mockedHttpService.mockReturnValue( { get } as never );

		const { handler } = registerResource();
		const result = await handler();

		expect( get ).toHaveBeenCalledWith( 'elementor/v1/mcp-proxy', {
			params: { uri: INTERACTIONS_SCHEMA_URI },
		} );
		expect( result.contents[ 0 ] ).toEqual( {
			uri: INTERACTIONS_SCHEMA_URI,
			mimeType: 'application/json',
			text: siteSchema,
		} );
	} );

	it( 'falls back to a plain JSON schema of the legacy options when the site cannot be read', async () => {
		const get = jest.fn().mockRejectedValue( new Error( 'offline' ) );
		mockedHttpService.mockReturnValue( { get } as never );

		const { handler } = registerResource();
		const result = await handler();
		const schema = JSON.parse( result.contents[ 0 ].text );

		expect( schema.type ).toBe( 'object' );
		expect( schema.properties.trigger.enum ).toEqual( [ 'load', 'scrollIn' ] );
		expect( result.contents[ 0 ].text ).not.toContain( '_def' );
	} );

	it( 'includes the pro options in the fallback when pro is active', async () => {
		( isProActive as jest.Mock ).mockReturnValue( true );
		const get = jest.fn().mockResolvedValue( { data: { data: '' } } );
		mockedHttpService.mockReturnValue( { get } as never );

		const { handler } = registerResource();
		const schema = JSON.parse( ( await handler() ).contents[ 0 ].text );

		expect( schema.properties.effect.enum ).toContain( 'custom' );
	} );
} );

import { ANGIE_REQUIRED_RESOURCES, getMCPByDomain, getRegisteredMcpServers } from '@elementor/editor-mcp';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';

import { initMcpInteractions } from '..';

jest.mock( '@elementor/editor-mcp', () => jest.requireActual( '@elementor/editor-mcp' ) );
jest.mock( '@elementor/http-client', () => ( {
	httpService: jest.fn( () => ( {
		get: jest.fn().mockResolvedValue( { data: { data: '{}' } } ),
	} ) ),
} ) );

// The registry returns a no-op mock while `globalThis.jest` is defined, so it is hidden while the server is created.
const withoutJestGlobal = ( fn: () => void ) => {
	const globals = globalThis as { jest?: unknown };
	const jestGlobal = globals.jest;

	Reflect.deleteProperty( globalThis, 'jest' );

	try {
		fn();
	} finally {
		globals.jest = jestGlobal;
	}
};

const connectToInteractionsServer = async () => {
	const [ , server ] = getRegisteredMcpServers().find( ( [ key ] ) => key === 'interactions' ) ?? [];

	if ( ! server ) {
		throw new Error( 'MCP server "interactions" is not registered' );
	}

	const client = new Client( { name: 'test-client', version: '1.0.0' } );
	const [ clientTransport, serverTransport ] = InMemoryTransport.createLinkedPair();

	await Promise.all( [ server.connect( serverTransport ), client.connect( clientTransport ) ] );

	return client;
};

describe( 'manage-element-interaction required resources', () => {
	it( 'should be readable from the interactions server', async () => {
		// Arrange.
		withoutJestGlobal( () => initMcpInteractions( getMCPByDomain( 'interactions' ) ) );

		const client = await connectToInteractionsServer();
		const { tools } = await client.listTools();
		const tool = tools.find( ( { name } ) => name === 'manage-element-interaction' );
		const requiredResources = ( tool?._meta?.[ ANGIE_REQUIRED_RESOURCES ] ?? [] ) as { uri: string }[];
		const requiredUris = requiredResources.map( ( { uri } ) => uri );

		// Act.
		const results = await Promise.allSettled( requiredUris.map( ( uri ) => client.readResource( { uri } ) ) );
		const unreadableUris = requiredUris.filter( ( _, index ) => results[ index ].status === 'rejected' );

		// Assert.
		expect( requiredUris ).toContain( 'elementor://breakpoints/list' );
		expect( unreadableUris ).toEqual( [] );
	} );
} );

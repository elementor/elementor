import {
	ANGIE_REQUIRED_RESOURCES,
	getMCPByDomain,
	getRegisteredMcpServers,
	signalMcpReady,
} from '@elementor/editor-mcp';
import { httpService } from '@elementor/http-client';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';

import { initMcp } from '..';

jest.mock( '@elementor/editor-mcp', () => jest.requireActual( '@elementor/editor-mcp' ) );
jest.mock( '@elementor/http-client', () => ( {
	...jest.requireActual( '@elementor/http-client' ),
	httpService: jest.fn(),
} ) );
jest.mock( '@elementor/store', () => ( {
	...jest.requireActual( '@elementor/store' ),
	__subscribeWithSelector: jest.fn(),
} ) );
jest.mock( '../../../store/selectors', () => ( {
	componentsSelectors: { getComponents: () => [], getUnpublishedComponents: () => [] },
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

const connectToComponentsServer = async () => {
	const [ , server ] = getRegisteredMcpServers().find( ( [ key ] ) => key === 'components' ) ?? [];

	if ( ! server ) {
		throw new Error( 'MCP server "components" is not registered' );
	}

	const client = new Client( { name: 'test-client', version: '1.0.0' } );
	const [ clientTransport, serverTransport ] = InMemoryTransport.createLinkedPair();

	await Promise.all( [ server.connect( serverTransport ), client.connect( clientTransport ) ] );

	return client;
};

describe( 'manage-component required resources', () => {
	it( 'should be readable from the components server', async () => {
		// Arrange.
		( httpService as jest.Mock ).mockReturnValue( {
			post: jest.fn().mockResolvedValue( { data: { data: { schemas: { 'e-heading': { title: 'Heading' } } } } } ),
		} );

		withoutJestGlobal( () => initMcp( getMCPByDomain( 'components' ) ) );
		signalMcpReady();
		await Promise.resolve();

		const client = await connectToComponentsServer();
		const { tools } = await client.listTools();
		const tool = tools.find( ( { name } ) => name === 'manage-component' );
		const requiredResources = ( tool?._meta?.[ ANGIE_REQUIRED_RESOURCES ] ?? [] ) as { uri: string }[];
		const readableUris = requiredResources.map( ( { uri } ) => uri.replace( '{widgetType}', 'e-heading' ) );

		// Act.
		const results = await Promise.allSettled( readableUris.map( ( uri ) => client.readResource( { uri } ) ) );
		const unreadableUris = readableUris.filter( ( _, index ) => results[ index ].status === 'rejected' );

		// Assert.
		expect( readableUris ).toEqual( [
			'elementor://components/list',
			'elementor://document/structure',
			'elementor://widgets/schema/e-heading',
		] );
		expect( unreadableUris ).toEqual( [] );
	} );
} );

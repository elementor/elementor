import { init as initInteractions } from '@elementor/editor-interactions';
import { ANGIE_REQUIRED_RESOURCES, getMCPByDomain, getRegisteredMcpServers } from '@elementor/editor-mcp';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';

import { initCanvasMcp } from '../canvas-mcp';

jest.mock( '@elementor/editor-mcp', () => jest.requireActual( '@elementor/editor-mcp' ) );
jest.mock( '@elementor/editor-v1-adapters', () => ( {
	...jest.requireActual( '@elementor/editor-v1-adapters' ),
	registerDataHook: jest.fn(),
} ) );

jest.mock( '../resources/available-widgets-resource', () => ( { initAvailableWidgetsResource: jest.fn() } ) );
jest.mock( '../resources/best-practices-resource', () => ( { initBestPracticesResource: jest.fn() } ) );
jest.mock( '../resources/document-structure-resource', () => ( { initDocumentStructureResource: jest.fn() } ) );
jest.mock( '../resources/dynamic-tags-resource', () => ( { initDynamicTagsResource: jest.fn() } ) );
jest.mock( '../resources/editor-state-resource', () => ( { initEditorStateResource: jest.fn() } ) );
jest.mock( '../resources/general-context-resource', () => ( { initGeneralContextResource: jest.fn() } ) );
jest.mock( '../resources/selected-element-resource', () => ( { initSelectedElementResource: jest.fn() } ) );
jest.mock( '../resources/widgets-schema-resource', () => ( {
	CANVAS_SERVER_NAME: 'editor-canvas',
	initWidgetsSchemaResource: jest.fn(),
} ) );
jest.mock( '../tools/build-composition/tool', () => ( { initBuildCompositionTool: jest.fn() } ) );
jest.mock( '../tools/configure-element/tool', () => ( { initConfigureElementTool: jest.fn() } ) );
jest.mock( '../tools/find-icons/tool', () => ( { initFindIconsTool: jest.fn() } ) );
jest.mock( '../tools/get-page-structure/tool', () => ( { initGetPageStructureTool: jest.fn() } ) );
jest.mock( '../utils/resolve-dynamic-tag', () => ( { getDynamicTagNamesByCategories: jest.fn() } ) );

// The registry returns a no-op mock while `globalThis.jest` is defined, so it is hidden while the servers are created.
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

const connectToServer = async ( namespace: string ) => {
	const [ , server ] = getRegisteredMcpServers().find( ( [ key ] ) => key === namespace ) ?? [];

	if ( ! server ) {
		throw new Error( `MCP server "${ namespace }" is not registered` );
	}

	const client = new Client( { name: 'test-client', version: '1.0.0' } );
	const [ clientTransport, serverTransport ] = InMemoryTransport.createLinkedPair();

	await Promise.all( [ server.connect( serverTransport ), client.connect( clientTransport ) ] );

	return client;
};

describe( 'manage-element-interaction required resources', () => {
	it( 'should be readable from the interactions server', async () => {
		// Arrange.
		withoutJestGlobal( () => {
			initInteractions();
			initCanvasMcp( getMCPByDomain( 'canvas' ), getMCPByDomain( 'interactions' ) );
		} );

		const client = await connectToServer( 'interactions' );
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

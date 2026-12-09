import { ANGIE_MODEL_PREFERENCES } from '../angie-annotations';

const mockRegisterTool = jest.fn();

jest.mock( '@modelcontextprotocol/sdk/server/mcp.js', () => ( {
	McpServer: jest.fn().mockImplementation( () => ( {
		registerTool: mockRegisterTool,
		registerResource: jest.fn(),
		sendToolListChanged: jest.fn(),
		server: { sendResourceUpdated: jest.fn() },
	} ) ),
} ) );

// eslint-disable-next-line @typescript-eslint/consistent-type-imports
type McpRegistryModule = typeof import('../mcp-registry');

// The registry returns a no-op mock while `globalThis.jest` is defined, so it is hidden while loading and calling it.
const withoutJestGlobal = < T >( fn: () => T ): T => {
	const globals = globalThis as { jest?: unknown };
	const jestGlobal = globals.jest;

	Reflect.deleteProperty( globalThis, 'jest' );

	try {
		return fn();
	} finally {
		globals.jest = jestGlobal;
	}
};

const registerTool = ( modelPreferences?: { hints: Array< { name: string } > } ) => {
	jest.resetModules();

	withoutJestGlobal( () => {
		const { getMCPByDomain } = require( '../mcp-registry' ) as McpRegistryModule;

		getMCPByDomain( 'testing' ).addTool( {
			name: 'test-tool',
			description: 'A test tool',
			handler: () => 'done',
			modelPreferences,
		} );
	} );

	return mockRegisterTool.mock.calls[ 0 ][ 1 ]._meta as Record< string, unknown >;
};

describe( 'getMCPByDomain - addTool model preferences', () => {
	beforeEach( () => {
		mockRegisterTool.mockClear();
	} );

	it( 'should not set a model preferences hint when the tool does not define one', () => {
		// Act.
		const meta = registerTool();

		// Assert.
		expect( meta ).not.toHaveProperty( ANGIE_MODEL_PREFERENCES );
	} );

	it( 'should set the model preferences hint when the tool defines one', () => {
		// Arrange.
		const modelPreferences = { hints: [ { name: 'claude-sonnet-4-6' } ] };

		// Act.
		const meta = registerTool( modelPreferences );

		// Assert.
		expect( meta[ ANGIE_MODEL_PREFERENCES ] ).toEqual( modelPreferences );
	} );
} );

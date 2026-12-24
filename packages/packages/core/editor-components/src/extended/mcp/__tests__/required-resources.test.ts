import { type MCPRegistryEntry } from '@elementor/editor-mcp';

import { initMcp } from '..';

jest.mock( '@elementor/editor-mcp', () => jest.requireActual( '@elementor/editor-mcp' ) );
jest.mock( '@elementor/store', () => ( {
	...jest.requireActual( '@elementor/store' ),
	__subscribeWithSelector: jest.fn(),
} ) );

type RegisteredTool = { name: string; requiredResources?: { uri: string }[] };
type UriOrTemplate = string | { uriTemplate: { toString: () => string } };

const toUri = ( uriOrTemplate: UriOrTemplate ) =>
	typeof uriOrTemplate === 'string' ? uriOrTemplate : uriOrTemplate.uriTemplate.toString();

describe( 'manage-component required resources', () => {
	it( 'should all be registered on the components server', async () => {
		// Arrange.
		const addTool = jest.fn();
		const resource = jest.fn();
		const ready = Promise.resolve();

		// Act.
		initMcp( {
			addTool,
			resource,
			sendResourceUpdated: jest.fn(),
			setMCPDescription: jest.fn(),
			waitForReady: () => ready,
		} as unknown as MCPRegistryEntry );
		await ready;

		// Assert.
		const tools = addTool.mock.calls.map( ( [ tool ] ) => tool as RegisteredTool );
		const tool = tools.find( ( { name } ) => name === 'manage-component' );
		const requiredUris = tool?.requiredResources?.map( ( { uri } ) => uri );
		const registeredUris = resource.mock.calls.map( ( [ , uriOrTemplate ] ) => toUri( uriOrTemplate ) );

		expect( requiredUris ).toEqual( [
			'elementor://components/list',
			'elementor://document/structure',
			'elementor://widgets/schema/{widgetType}',
		] );
		expect( registeredUris ).toEqual( expect.arrayContaining( requiredUris ?? [] ) );
	} );
} );

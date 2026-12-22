import { getCurrentDocument } from '@elementor/editor-documents';
import { getCurrentDocumentContainer } from '@elementor/editor-elements';
import { httpService } from '@elementor/http-client';

import { initGetPageStructureTool } from '../tool';

jest.mock( '@elementor/http-client', () => ( {
	httpService: jest.fn(),
	AxiosError: class AxiosError extends Error {},
} ) );

jest.mock( '@elementor/editor-documents', () => ( {
	getCurrentDocument: jest.fn(),
} ) );

jest.mock( '@elementor/editor-elements', () => ( {
	getCurrentDocumentContainer: jest.fn(),
} ) );

type ToolConfig = {
	handler: ( input: Record< string, unknown > ) => Promise< Record< string, unknown > >;
};

const CURRENT_POST_ID = 12;
const OTHER_POST_ID = 99;
const LIVE_TREE = [
	{
		id: 'entry1',
		elType: 'e-menu-entry',
		settings: { submenu: { $$type: 'boolean', value: true } },
		elements: [
			{ id: 'item1', elType: 'e-menu-item', elements: [] },
			{ id: 'trig1', elType: 'e-menu-submenu-trigger', elements: [] },
			{ id: 'sub1', elType: 'e-menu-submenu', elements: [] },
		],
	},
];

const toJsonMock = jest.fn( () => LIVE_TREE );

const documentContainer = {
	id: 'document',
	model: {
		get: () => ( { toJSON: toJsonMock } ),
	},
};

const captureTool = (): ToolConfig => {
	const addTool = jest.fn();
	initGetPageStructureTool( { addTool } as never );

	return addTool.mock.calls[ 0 ][ 0 ] as ToolConfig;
};

const givenServerResponse = ( elements: unknown[] ) => {
	const post = jest.fn().mockResolvedValue( { data: { data: { elements } } } );
	jest.mocked( httpService ).mockReturnValue( { post } as never );

	return post;
};

describe( 'get-page-structure tool', () => {
	beforeEach( () => {
		jest.clearAllMocks();
		jest.mocked( getCurrentDocument ).mockReturnValue( { id: CURRENT_POST_ID } as never );
		jest.mocked( getCurrentDocumentContainer ).mockReturnValue( documentContainer as never );
	} );

	it( 'sends live document_elements when reading the currently open document', async () => {
		// Arrange.
		const post = givenServerResponse( LIVE_TREE );

		// Act.
		const result = await captureTool().handler( { elementId: 'entry1', includeContent: true } );

		// Assert.
		expect( toJsonMock ).toHaveBeenCalledWith( {
			remove: [ 'default', 'editSettings', 'defaultEditSettings' ],
		} );
		expect( post ).toHaveBeenCalledWith( 'elementor/v1/mcp-proxy', {
			tool: 'get-page-structure',
			input: {
				post_id: CURRENT_POST_ID,
				element_id: 'entry1',
				include_content: true,
				document_elements: LIVE_TREE,
			},
		} );
		expect( result ).toEqual( { elements: LIVE_TREE } );
	} );

	it( 'sends live document_elements when postId matches the currently open document', async () => {
		// Arrange.
		const post = givenServerResponse( LIVE_TREE );

		// Act.
		await captureTool().handler( { postId: CURRENT_POST_ID } );

		// Assert.
		expect( post ).toHaveBeenCalledWith( 'elementor/v1/mcp-proxy', {
			tool: 'get-page-structure',
			input: {
				post_id: CURRENT_POST_ID,
				document_elements: LIVE_TREE,
			},
		} );
	} );

	it( 'omits document_elements when postId targets a different document', async () => {
		// Arrange.
		const post = givenServerResponse( [] );

		// Act.
		await captureTool().handler( { postId: OTHER_POST_ID } );

		// Assert.
		expect( post ).toHaveBeenCalledWith( 'elementor/v1/mcp-proxy', {
			tool: 'get-page-structure',
			input: {
				post_id: OTHER_POST_ID,
			},
		} );
	} );

	it( 'omits document_elements when the document container is unavailable', async () => {
		// Arrange.
		jest.mocked( getCurrentDocumentContainer ).mockReturnValue( null as never );
		const post = givenServerResponse( [] );

		// Act.
		await captureTool().handler( {} );

		// Assert.
		expect( post ).toHaveBeenCalledWith( 'elementor/v1/mcp-proxy', {
			tool: 'get-page-structure',
			input: {
				post_id: CURRENT_POST_ID,
			},
		} );
	} );

	it( 'throws when no postId is provided and no active document exists', async () => {
		// Arrange.
		jest.mocked( getCurrentDocument ).mockReturnValue( null as never );

		// Act & Assert.
		await expect( captureTool().handler( {} ) ).rejects.toThrow(
			'No post ID provided and no active document found.'
		);
	} );
} );

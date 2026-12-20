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

const CURRENT_POST_ID = 42;
const OTHER_POST_ID = 99;
const LIVE_ELEMENTS = [
	{
		id: 'unsaved-v4',
		elType: 'e-div-block',
		settings: {},
		elements: [
			{
				id: 'unsaved-heading',
				elType: 'widget',
				widgetType: 'e-heading',
				settings: {},
				elements: [],
			},
		],
	},
	{
		id: 'unsaved-v3',
		elType: 'container',
		settings: {},
		elements: [
			{
				id: 'unsaved-v3-widget',
				elType: 'widget',
				widgetType: 'heading',
				settings: { title: 'Unsaved V3 Heading' },
				elements: [],
			},
		],
	},
];

const documentContainer = {
	id: 'document',
	model: {
		get: () => ( { toJSON: () => LIVE_ELEMENTS } ),
	},
};

const captureTool = (): ToolConfig => {
	const addTool = jest.fn();
	initGetPageStructureTool( { addTool } as never );

	return addTool.mock.calls[ 0 ][ 0 ] as ToolConfig;
};

const givenServerResponse = ( elements: Array< Record< string, unknown > > ) => {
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

	it( 'sends live serialized document elements when postId is omitted', async () => {
		// Arrange
		const serverElements = [ { id: 'unsaved-v4', elType: 'e-div-block' } ];
		const post = givenServerResponse( serverElements );

		// Act
		const result = await captureTool().handler( {} );

		// Assert
		expect( post ).toHaveBeenCalledWith( 'elementor/v1/mcp-proxy', {
			tool: 'get-page-structure',
			input: {
				post_id: CURRENT_POST_ID,
				document_elements: LIVE_ELEMENTS,
			},
		} );
		expect( result ).toEqual( { elements: serverElements } );
	} );

	it( 'sends live serialized document elements when postId matches the currently open document', async () => {
		// Arrange
		const serverElements = [ { id: 'unsaved-heading', elType: 'widget', widgetType: 'e-heading' } ];
		const post = givenServerResponse( serverElements );

		// Act
		const result = await captureTool().handler( {
			postId: CURRENT_POST_ID,
			elementId: 'unsaved-heading',
			includeContent: true,
		} );

		// Assert
		expect( post ).toHaveBeenCalledWith( 'elementor/v1/mcp-proxy', {
			tool: 'get-page-structure',
			input: {
				post_id: CURRENT_POST_ID,
				element_id: 'unsaved-heading',
				include_content: true,
				document_elements: LIVE_ELEMENTS,
			},
		} );
		expect( result ).toEqual( { elements: serverElements } );
	} );

	it( 'does not send document_elements when querying a different postId', async () => {
		// Arrange
		const serverElements = [ { id: 'other-el', elType: 'container' } ];
		const post = givenServerResponse( serverElements );

		// Act
		const result = await captureTool().handler( { postId: OTHER_POST_ID } );

		// Assert
		expect( post ).toHaveBeenCalledWith( 'elementor/v1/mcp-proxy', {
			tool: 'get-page-structure',
			input: {
				post_id: OTHER_POST_ID,
			},
		} );
		expect( result ).toEqual( { elements: serverElements } );
	} );

	it( 'throws when no postId is provided and no active document exists', async () => {
		// Arrange
		jest.mocked( getCurrentDocument ).mockReturnValue( null as never );

		// Act & Assert
		await expect( captureTool().handler( {} ) ).rejects.toThrow(
			'No post ID provided and no active document found.'
		);
	} );
} );

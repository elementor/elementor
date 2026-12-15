import { initGeneralContextResource } from '../general-context-resource';

jest.mock( '@elementor/editor-v1-adapters', () => ( {
	__privateListenTo: jest.fn(),
	commandEndEvent: jest.fn(),
} ) );

type ResourceHandler = () => Promise< { contents: { text: string }[] } >;
type GeneralContextWindow = { elementor?: unknown };

const PREVIOUS_POST_ID = 10;
const CURRENT_POST_ID = 20;
const KIT_DOCUMENT_ID = 99;

type MockDocument = { id: number; config: { settings: { post_title: string } } };

const givenDocuments = ( {
	current,
	initialId,
	byId = {},
}: {
	current: MockDocument | null;
	initialId?: number | null;
	byId?: Record< number, MockDocument >;
} ) => {
	( window as unknown as GeneralContextWindow ).elementor = {
		documents: {
			getCurrent: () => current,
			...( initialId !== undefined && { getInitialId: () => initialId } ),
			get: ( id: number ) => byId[ id ] ?? null,
		},
	};
};

const readPayload = async () => {
	const resource = jest.fn();
	initGeneralContextResource( { resource, sendResourceUpdated: jest.fn() } as never );

	const handler = resource.mock.calls[ 0 ][ 3 ] as ResourceHandler;
	const result = await handler();

	return JSON.parse( result.contents[ 0 ].text );
};

describe( 'general-context-resource', () => {
	beforeEach( () => {
		history.replaceState( {}, '', `/wp-admin/post.php?post=${ PREVIOUS_POST_ID }&action=elementor` );
	} );

	afterEach( () => {
		delete ( window as unknown as GeneralContextWindow ).elementor;
	} );

	it( 'uses the current document after a switch, before the editor updates the URL', async () => {
		// Arrange.
		const pageB = { id: CURRENT_POST_ID, config: { settings: { post_title: 'Page B' } } };
		givenDocuments( {
			current: pageB,
			initialId: CURRENT_POST_ID,
			byId: { [ CURRENT_POST_ID ]: pageB },
		} );

		// Act.
		const payload = await readPayload();

		// Assert.
		expect( payload.postId ).toBe( CURRENT_POST_ID );
		expect( payload.currentPage ).toEqual( {
			pageName: 'Page B',
			pageTitle: 'Page B',
			pageUrl: `/wp-admin/post.php?post=${ CURRENT_POST_ID }&action=elementor`,
		} );
	} );

	it( 'keeps the page document when a kit is the current document', async () => {
		// Arrange.
		const page = { id: CURRENT_POST_ID, config: { settings: { post_title: 'Page B' } } };
		const kit = { id: KIT_DOCUMENT_ID, config: { settings: { post_title: 'Default Kit' } } };
		givenDocuments( {
			current: kit,
			initialId: CURRENT_POST_ID,
			byId: { [ CURRENT_POST_ID ]: page, [ KIT_DOCUMENT_ID ]: kit },
		} );

		// Act.
		const payload = await readPayload();

		// Assert.
		expect( payload.postId ).toBe( CURRENT_POST_ID );
		expect( payload.currentPage ).toEqual( {
			pageName: 'Page B',
			pageTitle: 'Page B',
			pageUrl: `/wp-admin/post.php?post=${ CURRENT_POST_ID }&action=elementor`,
		} );
	} );

	it( 'falls back to the URL post id when no document is loaded', async () => {
		// Arrange.
		givenDocuments( { current: null, initialId: null } );

		// Act.
		const payload = await readPayload();

		// Assert.
		expect( payload.postId ).toBe( PREVIOUS_POST_ID );
	} );
} );

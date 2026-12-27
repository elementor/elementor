import { __privateListenTo as listenTo } from '@elementor/editor-v1-adapters';

import type * as documentStructure from '../document-structure-resource';

type DocumentStructureModule = typeof documentStructure;

jest.mock( '@elementor/editor-v1-adapters', () => ( {
	__privateListenTo: jest.fn(),
	commandEndEvent: ( command: string ) => ( { type: 'command', name: command } ),
} ) );
jest.mock( '@elementor/editor-elements', () => ( { getWidgetsCache: jest.fn() } ) );

const mockActiveDocument = ( title: string ) => {
	( window as unknown as { elementor: unknown } ).elementor = {
		documents: {
			getCurrent: () => ( {
				id: 1,
				config: { type: 'wp-page', settings: { post_title: title } },
				container: {},
			} ),
		},
	};
};

const loadModule = (): DocumentStructureModule => {
	let module!: DocumentStructureModule;

	jest.isolateModules( () => {
		module = jest.requireActual( '../document-structure-resource' );
	} );

	return module;
};

const createEntry = () => ( { resource: jest.fn(), sendResourceUpdated: jest.fn() } );

describe( 'document-structure-resource', () => {
	beforeEach( () => {
		jest.clearAllMocks();
		mockActiveDocument( 'First title' );
	} );

	it( 'should listen to document changes once when registered on several servers', () => {
		// Arrange.
		const { initDocumentStructureResource } = loadModule();

		// Act.
		initDocumentStructureResource( createEntry() as never );
		initDocumentStructureResource( createEntry() as never );

		// Assert.
		expect( listenTo ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should notify every server once when the document structure changes', () => {
		// Arrange.
		const { initDocumentStructureResource } = loadModule();
		const canvas = createEntry();
		const components = createEntry();

		initDocumentStructureResource( canvas as never );
		initDocumentStructureResource( components as never );
		canvas.sendResourceUpdated.mockClear();
		components.sendResourceUpdated.mockClear();

		const onDocumentChange = ( listenTo as jest.Mock ).mock.calls[ 0 ][ 1 ] as () => void;

		// Act.
		mockActiveDocument( 'Second title' );
		onDocumentChange();

		// Assert.
		expect( canvas.sendResourceUpdated ).toHaveBeenCalledTimes( 1 );
		expect( components.sendResourceUpdated ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should not notify when the document structure did not change', () => {
		// Arrange.
		const { initDocumentStructureResource } = loadModule();
		const canvas = createEntry();

		initDocumentStructureResource( canvas as never );
		canvas.sendResourceUpdated.mockClear();

		const onDocumentChange = ( listenTo as jest.Mock ).mock.calls[ 0 ][ 1 ] as () => void;

		// Act.
		onDocumentChange();

		// Assert.
		expect( canvas.sendResourceUpdated ).not.toHaveBeenCalled();
	} );
} );

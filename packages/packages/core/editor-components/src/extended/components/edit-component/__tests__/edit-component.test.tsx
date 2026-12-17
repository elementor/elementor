import * as React from 'react';
import { createDOMElement, createMockDocument, dispatchCommandAfter, renderWithStore } from 'test-utils';
import {
	getV1DocumentsManager,
	invalidateDocumentData,
	switchToDocument,
	type V1Document,
	type V1DocumentsManager,
} from '@elementor/editor-documents';
import { __createStore, __registerSlice as registerSlice, type SliceState, type Store } from '@elementor/store';
import { act, fireEvent, screen } from '@testing-library/react';

import { apiClient } from '../../../../api';
import { slice } from '../../../../store/store';
import { switchToComponent } from '../../../../utils/switch-to-component';
import { COMPONENT_DOCUMENT_TYPE } from '../../../consts';
import { EditComponent } from '../edit-component';

jest.mock( '../component-modal', () => ( {
	ComponentModal: ( { onClose }: { onClose: () => void } ) =>
		// eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
		( <div aria-label="mock-backdrop" onClick={ onClose }></div> ) as unknown as React.ComponentType< {
			onClose: () => void;
		} >,
} ) );

jest.mock( '@elementor/editor-documents', () => ( {
	getV1DocumentsManager: jest.fn(),
	switchToDocument: jest.fn(),
	invalidateDocumentData: jest.fn(),
} ) );

jest.mock( '../../../../api', () => ( {
	apiClient: { loadAssets: jest.fn(), lockComponent: jest.fn(), unlockComponent: jest.fn() },
} ) );

jest.mock( '../../../../utils/switch-to-component', () => ( {
	switchToComponent: jest.fn(),
} ) );

const MOCK_DOCUMENT_ID = 1;
const MOCK_COMPONENT_ID = 123;
const MOCK_NESTED_COMPONENT_ID = 456;

const MOCK_POST_DATA = {
	[ MOCK_DOCUMENT_ID ]: mockDocument( MOCK_DOCUMENT_ID ),
	[ MOCK_COMPONENT_ID ]: mockDocument( MOCK_COMPONENT_ID, true ),
	[ MOCK_NESTED_COMPONENT_ID ]: mockDocument( MOCK_NESTED_COMPONENT_ID, true ),
};

describe( '<EditComponent />', () => {
	let store: Store< SliceState< typeof slice > >;
	let editedDocument: V1Document;
	const switchDocumentCallback = jest.fn();

	beforeEach( () => {
		jest.clearAllMocks();
		jest.useFakeTimers();
		registerSlice( slice );
		store = __createStore();

		editedDocument = MOCK_POST_DATA[ MOCK_DOCUMENT_ID ];

		jest.mocked( getV1DocumentsManager ).mockReturnValue( {
			getCurrent: () => editedDocument,
			getCurrentId: () => editedDocument.id,
			getInitialId: () => MOCK_DOCUMENT_ID,
			invalidateCache: jest.fn(),
			get: ( id: number ) => MOCK_POST_DATA[ id as keyof typeof MOCK_POST_DATA ],
			documents: {},
		} as unknown as V1DocumentsManager );

		jest.mocked( switchDocumentCallback ).mockImplementation( ( { id }: { id: number } ) => {
			editedDocument = MOCK_POST_DATA[ id as keyof typeof MOCK_POST_DATA ];

			updateCurrentDocument();
		} );

		jest.mocked( switchToDocument ).mockImplementation( async ( id, options ) => {
			switchDocumentCallback( { id, ...options } );
		} );

		jest.mocked( switchToComponent ).mockImplementation( async ( componentId, componentInstanceId ) => {
			const selector = componentInstanceId ? `[data-id="${ componentInstanceId }"]` : undefined;

			invalidateDocumentData( componentId );

			await switchToDocument( componentId, {
				selector,
				mode: 'autosave',
				setAsInitial: false,
				shouldScroll: false,
			} );
		} );
	} );

	afterEach( () => {
		jest.useRealTimers();
	} );

	it( 'should show the modal when a component is edited', () => {
		// Arrange.
		editedDocument = MOCK_POST_DATA[ MOCK_DOCUMENT_ID ];
		renderWithStore( <EditComponent />, store );
		updateCurrentDocument();

		// Assert.
		expect( screen.queryByLabelText( 'mock-backdrop' ) ).not.toBeInTheDocument();

		// Act.
		editedDocument = MOCK_POST_DATA[ MOCK_COMPONENT_ID ];
		updateCurrentDocument();

		// Assert.
		expect( screen.getByLabelText( 'mock-backdrop' ) ).toBeInTheDocument();
	} );

	it( 'should close the modal when the backdrop is clicked', () => {
		// Arrange.
		editedDocument = MOCK_POST_DATA[ MOCK_COMPONENT_ID ];
		renderWithStore( <EditComponent />, store );
		updateCurrentDocument();

		// Assert.
		expect( screen.getByLabelText( 'mock-backdrop' ) ).toBeInTheDocument();

		// Act.
		const backdrop = screen.getByLabelText( 'mock-backdrop' );
		fireEvent.click( backdrop );

		// Assert.
		expect( switchDocumentCallback ).toHaveBeenCalledWith( {
			id: MOCK_DOCUMENT_ID,
			mode: 'autosave',
			setAsInitial: false,
			shouldScroll: false,
		} );
		expect( screen.queryByLabelText( 'mock-backdrop' ) ).not.toBeInTheDocument();

		expect( apiClient.unlockComponent ).toHaveBeenCalledTimes( 1 );
		expect( apiClient.unlockComponent ).toHaveBeenCalledWith( MOCK_COMPONENT_ID );
	} );

	it( 'should responsively go back upon backdrop clicks through components ancestry chain', () => {
		// Arrange.
		editedDocument = MOCK_POST_DATA[ MOCK_DOCUMENT_ID ];
		renderWithStore( <EditComponent />, store );
		updateCurrentDocument();

		// Assert.
		expect( screen.queryByLabelText( 'mock-backdrop' ) ).not.toBeInTheDocument();

		[ MOCK_COMPONENT_ID, MOCK_NESTED_COMPONENT_ID ].forEach( ( id ) => {
			editedDocument = MOCK_POST_DATA[ id as keyof typeof MOCK_POST_DATA ];
			updateCurrentDocument();

			// Assert.
			expect( screen.getByLabelText( 'mock-backdrop' ) ).toBeInTheDocument();
		} );

		expect( apiClient.unlockComponent ).toHaveBeenNthCalledWith( 1, MOCK_COMPONENT_ID );

		// Act.
		let backdrop = screen.getByLabelText( 'mock-backdrop' );
		fireEvent.click( backdrop );

		// Assert.
		expect( switchToComponent ).toHaveBeenNthCalledWith( 1, MOCK_COMPONENT_ID, '123' );

		expect( apiClient.unlockComponent ).toHaveBeenNthCalledWith( 2, MOCK_NESTED_COMPONENT_ID );

		// Act.
		backdrop = screen.getByLabelText( 'mock-backdrop' );
		fireEvent.click( backdrop );

		// Assert.
		expect( screen.queryByLabelText( 'mock-backdrop' ) ).not.toBeInTheDocument();
		expect( switchToComponent ).toHaveBeenNthCalledWith( 2, MOCK_DOCUMENT_ID );

		expect( apiClient.unlockComponent ).toHaveBeenNthCalledWith( 3, MOCK_COMPONENT_ID );
		expect( apiClient.unlockComponent ).toHaveBeenCalledTimes( 3 );
	} );
} );

function mockDocument( id: number, isComponent: boolean = false ) {
	return {
		...createMockDocument( {
			id,
		} ),
		container: {
			view: {
				el: createDOMElement( {
					tag: 'div',
					attrs: isComponent ? { 'data-id': id.toString() } : {},
					children: [
						createDOMElement( {
							tag: 'div',
							children: [ createDOMElement( { tag: 'div' } ) ],
						} ),
					],
				} ),
			},
		},
		config: {
			type: isComponent ? COMPONENT_DOCUMENT_TYPE : 'wp-page',
		},
	} as unknown as V1Document;
}

function updateCurrentDocument() {
	act( () => {
		dispatchCommandAfter( 'editor/documents/open' );
	} );
}

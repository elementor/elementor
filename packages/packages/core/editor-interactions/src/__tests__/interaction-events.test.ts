import { getElementInteractions, getElements } from '@elementor/editor-elements';
import { notify } from '@elementor/editor-notifications';

import { type ElementInteractions } from '../types';
import { getInteractionsConfig } from '../utils/get-interactions-config';
import {
	findListenersOf,
	getDocumentFiredEvents,
	getFiredEvents,
	warnAboutOrphanedListeners,
} from '../utils/interaction-events';

jest.mock( '@elementor/editor-elements' );
jest.mock( '@elementor/editor-notifications' );
jest.mock( '../utils/get-interactions-config' );

const interactionsOf = ( { fires, listens }: { fires?: string; listens?: string } ): ElementInteractions => ( {
	version: 1,
	items: [
		{
			$$type: 'interaction-item',
			value: {
				trigger: { $$type: 'string', value: listens ? 'event' : 'load' },
				animation: {
					$$type: 'animation-preset-props',
					value: {
						...( fires && { fires_event: { $$type: 'string', value: fires } } ),
						...( listens && { event: { $$type: 'string', value: listens } } ),
					},
				},
			},
		} as never,
	],
} );

const mockDocument = ( interactionsById: Record< string, ElementInteractions > ) => {
	jest.mocked( getElements ).mockReturnValue( Object.keys( interactionsById ).map( ( id ) => ( { id } ) as never ) );
	jest.mocked( getElementInteractions ).mockImplementation( ( id ) => interactionsById[ id ] );
};

describe( 'interaction events', () => {
	beforeEach( () => {
		jest.mocked( getInteractionsConfig ).mockReturnValue( { codeInteractionsEnabled: true } as never );
	} );

	it( 'should list the events an element fires', () => {
		// Act.
		const result = getFiredEvents( interactionsOf( { fires: 'ready' } ) );

		// Assert.
		expect( result ).toEqual( [ 'ready' ] );
	} );

	it( 'should list the unique events fired across the document, skipping excluded elements', () => {
		// Arrange.
		mockDocument( {
			first: interactionsOf( { fires: 'ready' } ),
			second: interactionsOf( { fires: 'ready' } ),
			third: interactionsOf( { fires: 'done' } ),
		} );

		// Act.
		const result = getDocumentFiredEvents( [ 'third' as never ] );

		// Assert.
		expect( result ).toEqual( [ 'ready' ] );
	} );

	it( 'should find events that are listened to elsewhere and fired nowhere else', () => {
		// Arrange.
		mockDocument( {
			emitter: interactionsOf( { fires: 'ready' } ),
			listener: interactionsOf( { listens: 'ready' } ),
		} );

		// Act.
		const result = findListenersOf( [ 'ready' ], [ 'emitter' as never ] );

		// Assert.
		expect( result ).toEqual( [ 'ready' ] );
	} );

	it( 'should ignore events that another element still fires', () => {
		// Arrange.
		mockDocument( {
			emitter: interactionsOf( { fires: 'ready' } ),
			other: interactionsOf( { fires: 'ready' } ),
			listener: interactionsOf( { listens: 'ready' } ),
		} );

		// Act.
		const result = findListenersOf( [ 'ready' ], [ 'emitter' as never ] );

		// Assert.
		expect( result ).toEqual( [] );
	} );

	it( 'should ignore events that the same element still fires after removing one item', () => {
		// Arrange.
		mockDocument( {
			emitter: interactionsOf( { fires: 'ready' } ),
			listener: interactionsOf( { listens: 'ready' } ),
		} );

		// Act.
		const result = findListenersOf( [ 'ready' ], [ 'emitter' as never ], [ interactionsOf( { fires: 'ready' } ) ] );

		// Assert.
		expect( result ).toEqual( [] );
	} );

	it( 'should find a listener that stays on the same element as the removed emitter', () => {
		// Arrange.
		mockDocument( { element: interactionsOf( { fires: 'ready' } ) } );

		// Act.
		const result = findListenersOf(
			[ 'ready' ],
			[ 'element' as never ],
			[ interactionsOf( { listens: 'ready' } ) ]
		);

		// Assert.
		expect( result ).toEqual( [ 'ready' ] );
	} );

	it( 'should ignore events nobody listens to', () => {
		// Arrange.
		mockDocument( { emitter: interactionsOf( { fires: 'ready' } ) } );

		// Act.
		const result = findListenersOf( [ 'ready' ], [ 'emitter' as never ] );

		// Assert.
		expect( result ).toEqual( [] );
	} );

	it( 'should notify with the orphaned event names', () => {
		// Act.
		warnAboutOrphanedListeners( [ 'ready', 'done' ] );

		// Assert.
		expect( notify ).toHaveBeenCalledWith(
			expect.objectContaining( { type: 'default', message: expect.stringContaining( 'ready, done' ) } )
		);
	} );

	it( 'should not find listeners when code interactions are disabled', () => {
		// Arrange.
		jest.mocked( getInteractionsConfig ).mockReturnValue( { codeInteractionsEnabled: false } as never );
		mockDocument( {
			emitter: interactionsOf( { fires: 'ready' } ),
			listener: interactionsOf( { listens: 'ready' } ),
		} );

		// Act.
		const result = findListenersOf( [ 'ready' ], [ 'emitter' as never ] );

		// Assert.
		expect( result ).toEqual( [] );
	} );
} );

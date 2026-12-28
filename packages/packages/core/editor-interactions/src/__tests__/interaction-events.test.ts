import { getCurrentDocument } from '@elementor/editor-documents';
import { getContainer, getElementInteractions, getElements } from '@elementor/editor-elements';
import { notify } from '@elementor/editor-notifications';

import { type ElementInteractions } from '../types';
import { getInteractionsConfig } from '../utils/get-interactions-config';
import {
	findListenersOf,
	getDocumentFiredEvents,
	getFiredEvents,
	getReachableFiredEvents,
	registerDeclaredEventsProvider,
	warnAboutOrphanedListeners,
} from '../utils/interaction-events';

jest.mock( '@elementor/editor-documents', () => ( {
	COMPONENT_DOCUMENT_TYPE: 'elementor_component',
	getCurrentDocument: jest.fn(),
} ) );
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

	describe( 'reachable fired events', () => {
		type TreeNode = { id: string; children?: TreeNode[] };

		const PAGE_TREE: TreeNode = {
			id: 'document',
			children: [
				{
					id: 'section',
					children: [ { id: 'target', children: [ { id: 'child' } ] }, { id: 'sibling' } ],
				},
			],
		};

		const FIRED_EVENTS: Record< string, ElementInteractions > = {
			section: interactionsOf( { fires: 'section-ready' } ),
			target: interactionsOf( { fires: 'target-ready' } ),
			child: interactionsOf( { fires: 'child-ready' } ),
			sibling: interactionsOf( { fires: 'sibling-ready' } ),
		};

		const mockTree = ( root: TreeNode, documentType = 'wp-page' ) => {
			const containers: Record< string, { id: string; parent?: unknown; subtree: string[] } > = {};

			const register = ( node: TreeNode, parent?: unknown ): string[] => {
				const container = { id: node.id, parent, subtree: [] as string[] };
				containers[ node.id ] = container;
				container.subtree = [
					node.id,
					...( node.children ?? [] ).flatMap( ( child ) => register( child, container ) ),
				];

				return container.subtree;
			};

			register( root );

			jest.mocked( getCurrentDocument ).mockReturnValue( { type: { value: documentType } } as never );
			jest.mocked( getContainer ).mockImplementation( ( id ) => ( containers[ id ] as never ) ?? null );
			jest.mocked( getElements ).mockImplementation( ( id = root.id ) =>
				( containers[ id ]?.subtree ?? [] ).map( ( subtreeId ) => ( { id: subtreeId } ) as never )
			);
			jest.mocked( getElementInteractions ).mockImplementation( ( id ) => FIRED_EVENTS[ id ] );
		};

		it( 'should list the events fired by the element, its ancestors and its descendants', () => {
			// Arrange.
			mockTree( PAGE_TREE );

			// Act.
			const result = getReachableFiredEvents( 'target' as never );

			// Assert.
			expect( result ).toEqual( [ 'section-ready', 'target-ready', 'child-ready' ] );
		} );

		it( 'should list every event fired in a component document, siblings included', () => {
			// Arrange.
			mockTree( PAGE_TREE, 'elementor_component' );

			// Act.
			const result = getReachableFiredEvents( 'target' as never );

			// Assert.
			expect( result ).toEqual( [ 'section-ready', 'target-ready', 'child-ready', 'sibling-ready' ] );
		} );

		it( 'should list the events declared for the element', () => {
			// Arrange.
			mockTree( PAGE_TREE );
			const unregister = registerDeclaredEventsProvider( ( id ) => ( id === 'target' ? [ 'item-enter' ] : [] ) );

			// Act.
			const result = getReachableFiredEvents( 'target' as never );
			const siblingResult = getReachableFiredEvents( 'sibling' as never );
			unregister();

			// Assert.
			expect( result ).toEqual( [ 'section-ready', 'target-ready', 'child-ready', 'item-enter' ] );
			expect( siblingResult ).not.toContain( 'item-enter' );
		} );

		it( 'should list nothing for an element that is not in the document', () => {
			// Arrange.
			mockTree( PAGE_TREE );

			// Act.
			const result = getReachableFiredEvents( 'missing' as never );

			// Assert.
			expect( result ).toEqual( [] );
		} );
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

	it( 'should ignore listeners to an event that is declared for them', () => {
		// Arrange.
		mockDocument( {
			emitter: interactionsOf( { fires: 'ready' } ),
			listener: interactionsOf( { listens: 'ready' } ),
		} );
		const unregister = registerDeclaredEventsProvider( () => [ 'ready' ] );

		// Act.
		const result = findListenersOf( [ 'ready' ], [ 'emitter' as never ] );
		unregister();

		// Assert.
		expect( result ).toEqual( [] );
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

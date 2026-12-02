import {
	createElements,
	duplicateElements,
	moveElements,
	removeElements,
	type V1ElementData,
} from '@elementor/editor-elements';

import { WIDGET_STRUCTURE_ORIGIN } from '../../closed-structure/widget-structure-origin';
import { addRepeaterItem, duplicateRepeaterItems, moveRepeaterItem, removeRepeaterItems } from '../repeater-actions';
import {
	cleanupRepeaterFixture,
	FEATURES_REPEATER,
	type RepeaterFixture,
	setupRepeaterFixture,
} from './repeater-fixture';

jest.mock( '@elementor/editor-elements', () => ( {
	...jest.requireActual( '@elementor/editor-elements' ),
	createElements: jest.fn(),
	duplicateElements: jest.fn(),
	removeElements: jest.fn(),
	moveElements: jest.fn(),
	getElementLabel: jest.fn( () => 'Features list' ),
} ) );

describe( 'repeater actions', () => {
	let fixture: RepeaterFixture;
	let actionArgs: Parameters< typeof addRepeaterItem >[ 0 ];

	beforeEach( () => {
		fixture = setupRepeaterFixture();
		actionArgs = { rootId: fixture.root.id, repeater: FEATURES_REPEATER };
	} );

	afterEach( () => {
		cleanupRepeaterFixture();
		jest.clearAllMocks();
	} );

	it( 'should add the prototype after the last item, with new ids and locked parts', () => {
		// Act
		addRepeaterItem( actionArgs );

		// Assert
		const [ { elements, origin } ] = jest.mocked( createElements ).mock.calls[ 0 ];
		const [ { container, model, options } ] = elements;
		const item = model as V1ElementData;
		const lastItemIndex = fixture.features.children?.indexOf( fixture.items[ 1 ] ) ?? -1;

		expect( origin ).toBe( WIDGET_STRUCTURE_ORIGIN );
		expect( container ).toBe( fixture.features );
		expect( options?.at ).toBe( lastItemIndex + 1 );
		expect( item ).toEqual(
			expect.objectContaining( { part: 'feature', isLocked: true, id: expect.any( String ) } )
		);
		expect( item.elements?.map( ( { part, isLocked } ) => ( { part, isLocked } ) ) ).toEqual( [
			{ part: 'feature_icon', isLocked: true },
			{ part: 'feature_text', isLocked: true },
		] );
		expect( item.styles ).toBeUndefined();
	} );

	it( 'should duplicate and remove items with the widget structure origin', () => {
		// Arrange
		const itemIds = [ fixture.items[ 0 ].id ];

		// Act
		duplicateRepeaterItems( { ...actionArgs, itemIds } );
		removeRepeaterItems( { ...actionArgs, itemIds } );

		// Assert
		expect( duplicateElements ).toHaveBeenCalledWith(
			expect.objectContaining( { elementIds: itemIds, origin: WIDGET_STRUCTURE_ORIGIN } )
		);
		expect( removeElements ).toHaveBeenCalledWith(
			expect.objectContaining( { elementIds: itemIds, origin: WIDGET_STRUCTURE_ORIGIN } )
		);
	} );

	it( "should not remove items below the repeater's minimum", () => {
		// Arrange
		const itemIds = fixture.items.map( ( { id } ) => id );
		const minItems = FEATURES_REPEATER.min ?? 0;

		// Act
		removeRepeaterItems( { ...actionArgs, itemIds } );

		// Assert
		expect( removeElements ).toHaveBeenCalledWith(
			expect.objectContaining( { elementIds: itemIds.slice( 0, itemIds.length - minItems ) } )
		);
	} );

	it( 'should remove nothing when the list is already at its minimum', () => {
		// Arrange
		const repeater = { ...FEATURES_REPEATER, min: fixture.items.length };

		// Act
		removeRepeaterItems( { ...actionArgs, repeater, itemIds: [ fixture.items[ 0 ].id ] } );

		// Assert
		expect( removeElements ).not.toHaveBeenCalled();
	} );

	it( "should move an item to the target item's position in the container", () => {
		// Act
		moveRepeaterItem( { ...actionArgs, from: 1, to: 0 } );

		// Assert
		const [ { moves, origin } ] = jest.mocked( moveElements ).mock.calls[ 0 ];
		const targetIndex = fixture.features.children?.indexOf( fixture.items[ 0 ] );

		expect( origin ).toBe( WIDGET_STRUCTURE_ORIGIN );
		expect( moves ).toEqual( [
			{ element: fixture.items[ 1 ], targetContainer: fixture.features, options: { at: targetIndex } },
		] );
	} );
} );

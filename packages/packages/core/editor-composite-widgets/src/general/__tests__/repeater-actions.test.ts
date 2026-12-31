import {
	createElements,
	duplicateElements,
	moveElements,
	removeElements,
	type V1ElementData,
} from '@elementor/editor-elements';

import { setCompositeWidgetDefinitions } from '../../__tests__/set-composite-widget-definitions';
import { WIDGET_STRUCTURE_ORIGIN } from '../../closed-structure/widget-structure-origin';
import { addRepeaterItem, duplicateRepeaterItems, moveRepeaterItem, removeRepeaterItems } from '../repeater-actions';
import {
	cleanupRepeaterFixture,
	FEATURES_REPEATER,
	REPEATER_DEFINITION,
	REPEATER_WIDGET_ID,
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
		actionArgs = { rootId: fixture.root.id, repeater: FEATURES_REPEATER, followers: [] };
	} );

	afterEach( () => {
		cleanupRepeaterFixture();
		jest.clearAllMocks();
	} );

	it( 'should keep removable list parts when adding an item to an empty list', () => {
		// Arrange
		const repeater = {
			...FEATURES_REPEATER,
			list_fields: [ { label: 'List icon', target: { part: 'feature_icon', prop: 'svg' }, removable: true } ],
		};

		setCompositeWidgetDefinitions( {
			[ REPEATER_WIDGET_ID ]: { ...REPEATER_DEFINITION, general: [ repeater ] },
		} );
		fixture.features.children?.splice( 0 );
		fixture.features.model.set( 'elements', [] );

		// Act
		addRepeaterItem( { rootId: fixture.root.id, repeater, followers: [] } );

		// Assert
		const [ { elements } ] = jest.mocked( createElements ).mock.calls[ 0 ];
		const item = elements[ 0 ].model as V1ElementData;

		expect( item.elements?.map( ( { part } ) => part ) ).toEqual( [ 'feature_icon', 'feature_text' ] );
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

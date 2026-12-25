import { createMockElement } from 'test-utils';
import { type V1Element } from '@elementor/editor-elements';

import { findWidgetPart, findWidgetPartIds, findWidgetParts } from '../find-widget-part';
import { getRepeaterItemElements, getRepeaterItemIds } from '../use-repeater-items';
import { FEATURES_REPEATER } from './repeater-fixture';
import { cleanupRepeaterFixture, type RepeaterFixture, setupRepeaterFixture } from './repeater-fixture';

type V1Model = V1Element[ 'model' ];

describe( 'repeated part lookups', () => {
	let fixture: RepeaterFixture;

	beforeEach( () => {
		fixture = setupRepeaterFixture();
	} );

	afterEach( () => {
		cleanupRepeaterFixture();
	} );

	it( 'should find every instance of a repeated part', () => {
		// Act
		const texts = findWidgetParts( fixture.root, 'feature_text' );

		// Assert
		expect( texts.map( ( { id } ) => id ) ).toEqual( fixture.texts.map( ( { id } ) => id ) );
	} );

	it( "should list the ids of a new item's parts before they render", () => {
		// Arrange
		const icon = createMockElement( {
			model: { id: 'feature-icon-duplicate', widgetType: 'e-svg', part: 'feature_icon' },
		} );
		const item = createMockElement( {
			model: { id: 'feature-duplicate', elType: 'e-flexbox', part: 'feature', elements: [ icon.model ] as never },
		} );
		( fixture.features.model.get( 'elements' ) as unknown as V1Model[] ).push( item.model );

		// Act
		const iconIds = findWidgetPartIds( fixture.root, 'feature_icon' );

		// Assert
		expect( iconIds ).toEqual( [ ...fixture.icons.map( ( { id } ) => id ), 'feature-icon-duplicate' ] );
		expect( findWidgetParts( fixture.root, 'feature_icon' ) ).toHaveLength( fixture.icons.length );
	} );

	it( 'should include the root when it is the part', () => {
		// Act
		const rootIds = findWidgetPartIds( fixture.root, 'root' );

		// Assert
		expect( rootIds ).toEqual( [ fixture.root.id ] );
	} );

	it( 'should find the part inside one item only', () => {
		// Act
		const text = findWidgetPart( fixture.root, 'feature_text', fixture.items[ 1 ] );

		// Assert
		expect( text?.id ).toBe( fixture.texts[ 1 ].id );
	} );

	it( 'should list repeater item ids from the model before item views mount', () => {
		// Arrange
		const restoredItem = createMockElement( {
			model: { id: 'feature-restored', elType: 'e-flexbox', part: 'feature' },
		} );
		( fixture.features.model.get( 'elements' ) as unknown as V1Model[] ).push( restoredItem.model );

		// Act
		const itemIds = getRepeaterItemIds( fixture.root, FEATURES_REPEATER );
		const mountedItemIds = getRepeaterItemElements( fixture.root, FEATURES_REPEATER ).map( ( { id } ) => id );

		// Assert
		expect( itemIds ).toEqual( [ ...fixture.items.map( ( { id } ) => id ), 'feature-restored' ] );
		expect( mountedItemIds ).toEqual( fixture.items.map( ( { id } ) => id ) );
	} );
} );

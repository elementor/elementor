import { type V1Element } from '@elementor/editor-elements';

import {
	addSlotToItems,
	cleanupRepeaterFixture,
	REPEATER_WIDGET_ID,
	type RepeaterFixture,
	setupRepeaterFixture,
} from '../../../general/__tests__/repeater-fixture';
import { getApplyToAllState, isRepeatedPart } from '../repeated-part';

describe( 'repeated part', () => {
	let fixture: RepeaterFixture;

	beforeEach( () => {
		fixture = setupRepeaterFixture();
	} );

	afterEach( () => {
		cleanupRepeaterFixture();
	} );

	const registerElement = ( element: V1Element ) => {
		const { elementor } = window as unknown as {
			elementor: { getContainer: ( id: string ) => V1Element | undefined };
		};
		const getRegistered = elementor.getContainer;

		elementor.getContainer = ( id ) => ( id === element.id ? element : getRegistered( id ) );
	};

	const switchOff = ( ...ids: string[] ) =>
		fixture.root.model.set( 'widget', {
			id: REPEATER_WIDGET_ID,
			version: 1,
			values: { apply_to_all_off: ids },
		} );

	it( 'should recognize an item, its parts and its slot only', () => {
		// Arrange.
		const [ slot ] = addSlotToItems( fixture );
		registerElement( slot );
		const isRepeated = ( { id }: { id: string } ) => isRepeatedPart( { id, type: 'e-svg' } );

		// Act & Assert.
		expect( [ fixture.items[ 0 ], fixture.icons[ 0 ], slot ].map( isRepeated ) ).toEqual( [ true, true, true ] );
		expect( [ fixture.root, fixture.features, fixture.heading ].map( isRepeated ) ).toEqual( [
			false,
			false,
			false,
		] );
	} );

	it( 'should link the same part of the other items by default', () => {
		// Act.
		const state = getApplyToAllState( fixture.icons[ 1 ].id );

		// Assert.
		expect( state ).toEqual( {
			rootId: fixture.root.id,
			itemId: fixture.items[ 1 ].id,
			itemIndex: 1,
			isOn: true,
			linkedElementIds: [ fixture.icons[ 0 ].id ],
		} );
	} );

	it( 'should link nothing to a switched off part', () => {
		// Arrange.
		switchOff( fixture.icons[ 0 ].id );

		// Act.
		const state = getApplyToAllState( fixture.icons[ 0 ].id );

		// Assert.
		expect( state ).toMatchObject( { isOn: false, linkedElementIds: [] } );
	} );

	it( "should leave other items' switched off parts out, per part", () => {
		// Arrange.
		switchOff( fixture.icons[ 0 ].id );

		// Act & Assert.
		expect( getApplyToAllState( fixture.icons[ 1 ].id )?.linkedElementIds ).toEqual( [] );
		expect( getApplyToAllState( fixture.texts[ 1 ].id )?.linkedElementIds ).toEqual( [ fixture.texts[ 0 ].id ] );
	} );
} );

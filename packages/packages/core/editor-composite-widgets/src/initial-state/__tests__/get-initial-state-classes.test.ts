import { type PropsSchema } from '@elementor/editor-props';

import { setCompositeWidgetDefinitions } from '../../__tests__/set-composite-widget-definitions';
import {
	cleanupRepeaterFixture,
	REPEATER_DEFINITION,
	REPEATER_WIDGET_ID,
	type RepeaterFixture,
	setupRepeaterFixture,
} from '../../general/__tests__/repeater-fixture';
import { getInitialStateClasses } from '../get-initial-state-classes';

const SELECTED = 'e--selected';
const SETTING = 'initial_feature';
const DYNAMIC = { $$type: 'dynamic', value: { name: 'post-id' } };

const number = ( value: number ) => ( { $$type: 'number', value } );

describe( 'getInitialStateClasses', () => {
	let fixture: RepeaterFixture;

	const givenConfig = ( value: unknown ) =>
		fixture.root.model.set( 'widget', {
			id: REPEATER_WIDGET_ID,
			version: 1,
			config: { [ SETTING ]: value },
		} as never );

	const getSelectedIds = () =>
		fixture.items.map( ( { id } ) => id ).filter( ( id ) => getInitialStateClasses( id ).includes( SELECTED ) );

	beforeEach( () => {
		fixture = setupRepeaterFixture();

		setCompositeWidgetDefinitions( {
			[ REPEATER_WIDGET_ID ]: {
				...REPEATER_DEFINITION,
				settings: {
					schema: {
						[ SETTING ]: { kind: 'plain', key: 'number', default: number( 1 ) },
					} as unknown as PropsSchema,
					controls: [],
				},
				initial_states: [ { part: 'feature', state: SELECTED, setting: SETTING } ],
			},
		} );
	} );

	afterEach( () => {
		cleanupRepeaterFixture();
	} );

	it.each( [
		[ 'the default when unset', undefined, 'feature-0' ],
		[ 'the item at the position', number( 2 ), 'feature-1' ],
		[ 'the first item below range', number( 0 ), 'feature-0' ],
		[ 'the last item above range', number( 9 ), 'feature-1' ],
		[ 'the default for a dynamic value', DYNAMIC, 'feature-0' ],
	] )( 'should select %s', ( _case, value, expectedId ) => {
		// Arrange.
		givenConfig( value );

		// Act & Assert.
		expect( getSelectedIds() ).toEqual( [ expectedId ] );
	} );

	it( 'should select the previewed item, and return to the setting once it is gone', () => {
		// Arrange.
		fixture.root.model.set( 'editor_settings', { preview_item_id: 'feature-1' } as never );

		// Act.
		const whilePreviewing = getSelectedIds();
		fixture.root.model.set( 'editor_settings', { preview_item_id: 'removed' } as never );

		// Assert.
		expect( whilePreviewing ).toEqual( [ 'feature-1' ] );
		expect( getSelectedIds() ).toEqual( [ 'feature-0' ] );
	} );

	it( 'should give nothing to other parts', () => {
		// Act & Assert.
		expect( getInitialStateClasses( 'root' ) ).toEqual( [] );
		expect( getInitialStateClasses( 'feature-text-0' ) ).toEqual( [] );
	} );
} );

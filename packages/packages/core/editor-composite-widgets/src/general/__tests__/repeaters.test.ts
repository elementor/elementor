import { type CompositeWidgetDefinition } from '../../types';
import { findItemPart, findWidgetParts } from '../find-widget-part';
import { getRepeaterPrototype } from '../repeaters';
import {
	cleanupRepeaterFixture,
	FEATURES_REPEATER,
	REPEATER_DEFINITION,
	type RepeaterFixture,
	setupRepeaterFixture,
} from './repeater-fixture';

describe( 'repeaters', () => {
	it( 'should default the prototype to the first item of the container in the template', () => {
		// Act
		const prototype = getRepeaterPrototype( REPEATER_DEFINITION, FEATURES_REPEATER );

		// Assert
		expect( prototype?.part ).toBe( 'feature' );
		expect( prototype?.elements?.map( ( { part } ) => part ) ).toEqual( [ 'feature_icon', 'feature_text' ] );
	} );

	it( "should prefer the repeater's own prototype", () => {
		// Arrange
		const repeater = { ...FEATURES_REPEATER, prototype: { elType: 'e-flexbox', part: 'feature' } };

		// Act
		const prototype = getRepeaterPrototype( REPEATER_DEFINITION, repeater );

		// Assert
		expect( prototype ).toBe( repeater.prototype );
	} );

	it( 'should have no prototype when the container has no items', () => {
		// Arrange
		const definition: CompositeWidgetDefinition = {
			...REPEATER_DEFINITION,
			template: { elType: 'e-flexbox', part: 'root', elements: [ { elType: 'e-flexbox', part: 'features' } ] },
		};

		// Act
		const prototype = getRepeaterPrototype( definition, FEATURES_REPEATER );

		// Assert
		expect( prototype ).toBeNull();
	} );
} );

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

	it( 'should find the part inside one item only', () => {
		// Act
		const text = findItemPart( fixture.root, fixture.items[ 1 ], 'feature_text' );

		// Assert
		expect( text?.id ).toBe( fixture.texts[ 1 ].id );
	} );
} );

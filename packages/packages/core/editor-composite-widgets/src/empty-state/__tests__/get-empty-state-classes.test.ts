import { setCompositeWidgetDefinitions } from '../../__tests__/set-composite-widget-definitions';
import {
	cleanupRepeaterFixture,
	REPEATER_DEFINITION,
	REPEATER_WIDGET_ID,
	type RepeaterFixture,
	setupRepeaterFixture,
} from '../../general/__tests__/repeater-fixture';
import { EMPTY_STATE, getEmptyStateClasses } from '../get-empty-state-classes';

const DYNAMIC = { $$type: 'dynamic', value: { name: 'post-title' } };

const text = ( value: string ) => ( { $$type: 'escaped-html', value } );

describe( 'getEmptyStateClasses', () => {
	let fixture: RepeaterFixture;

	const givenText = ( value: unknown ) => fixture.texts[ 0 ].settings.set( 'paragraph', value as never );

	beforeEach( () => {
		fixture = setupRepeaterFixture();

		setCompositeWidgetDefinitions( {
			[ REPEATER_WIDGET_ID ]: {
				...REPEATER_DEFINITION,
				empty_states: [ { part: 'feature_text', prop: 'paragraph' } ],
			},
		} );
	} );

	afterEach( () => {
		cleanupRepeaterFixture();
	} );

	it.each( [
		[ 'empty text', text( '' ), true ],
		[ 'white space and no-break spaces', text( ' \u00a0&nbsp; ' ), true ],
		[ 'tags around nothing', text( '<strong> </strong>' ), true ],
		[ 'a line break and a zero-width space', text( '<br>&#8203;' ), true ],
		[ 'a script and nothing else, like the server', text( '<script>alert(1)</script>' ), true ],
		[ 'an entity that is a character', text( '&amp;' ), false ],
		[ 'text', text( 'Fast' ), false ],
		[ 'text in a tag', text( '<b>Fast</b>' ), false ],
		[ 'a setting that is not set, which shows the default', null, false ],
		[ 'a dynamic value, which only the server resolves', DYNAMIC, false ],
	] )( 'should tell whether %s is empty', ( _case, value, isEmpty ) => {
		// Arrange.
		givenText( value );

		// Act.
		const classes = getEmptyStateClasses( fixture.texts[ 0 ].id );

		// Assert.
		expect( classes ).toEqual( isEmpty ? [ EMPTY_STATE ] : [] );
	} );

	it( 'should not mark a part the definition does not list', () => {
		// Arrange.
		fixture.heading.settings.set( 'title', text( '' ) as never );

		// Act & Assert.
		expect( getEmptyStateClasses( fixture.heading.id ) ).toEqual( [] );
		expect( getEmptyStateClasses( fixture.root.id ) ).toEqual( [] );
	} );

	it( 'should not mark anything outside a composite widget', () => {
		// Act & Assert.
		expect( getEmptyStateClasses( 'document' ) ).toEqual( [] );
		expect( getEmptyStateClasses( 'missing' ) ).toEqual( [] );
	} );
} );

import { setCompositeWidgetDefinitions } from '../../__tests__/set-composite-widget-definitions';
import {
	cleanupClosedStructureFixture,
	setupClosedStructureFixture,
	WIDGET_DEFINITION,
	WIDGET_ID,
} from '../../closed-structure/__tests__/closed-structure-fixture';
import { type CompositeWidgetDefinition } from '../../types';
import { getDeclaredEvents } from '../get-declared-events';

const EVENTS = [
	{ name: 'label-change', part: 'label', label: 'Label changes' },
	{ name: 'content-open', part: 'tab_content', label: 'Content opens' },
];

describe( 'getDeclaredEvents', () => {
	const givenDefinition = ( overrides: Partial< CompositeWidgetDefinition > ) =>
		setCompositeWidgetDefinitions( { [ WIDGET_ID ]: { ...WIDGET_DEFINITION, events: EVENTS, ...overrides } } );

	beforeEach( () => {
		setupClosedStructureFixture();
	} );

	afterEach( () => {
		cleanupClosedStructureFixture();
	} );

	it.each( [
		[ 'the part that fires it', 'label', [ 'label-change' ] ],
		[ 'the root, an ancestor of every part', 'root', [ 'label-change', 'content-open' ] ],
		[ 'slot content, a descendant of its slot', 'slot-child', [ 'content-open' ] ],
		[ "a nested widget's part, by its own widget only", 'nested-part', [ 'label-change' ] ],
		[ 'an element outside the widget', 'page', [] ],
	] )( 'should list the events that reach %s', ( _case, elementId, expected ) => {
		// Arrange.
		givenDefinition( { has_frontend_handlers: true } );

		// Act & Assert.
		expect( getDeclaredEvents( elementId ) ).toEqual( expected );
	} );

	it( 'should list nothing for a widget without a handler', () => {
		// Arrange.
		givenDefinition( { has_frontend_handlers: false } );

		// Act & Assert.
		expect( getDeclaredEvents( 'label' ) ).toEqual( [] );
	} );
} );

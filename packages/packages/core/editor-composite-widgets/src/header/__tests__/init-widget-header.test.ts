import {
	cleanupClosedStructureFixture,
	type ClosedStructureFixture,
	setupClosedStructureFixture,
} from '../../closed-structure/__tests__/closed-structure-fixture';
import { isInsideWidgetStructure } from '../init-widget-header';

describe( 'isInsideWidgetStructure', () => {
	let fixture: ClosedStructureFixture;

	beforeEach( () => {
		fixture = setupClosedStructureFixture();
	} );

	afterEach( () => {
		cleanupClosedStructureFixture();
	} );

	it.each( [
		[ 'the widget root', 'root' ],
		[ 'a part', 'label' ],
		[ 'the slot itself', 'slot' ],
		[ 'a nested widget root inside a slot', 'nestedRoot' ],
		[ 'a part inside a nested widget', 'nestedPart' ],
	] as const )( 'matches %s', ( _, elementKey ) => {
		// Act.
		const result = isInsideWidgetStructure( { id: fixture[ elementKey ].id, type: 'e-flexbox' } );

		// Assert.
		expect( result ).toBe( true );
	} );

	it.each( [
		[ 'slot content', 'slotChild' ],
		[ 'a page element', 'page' ],
		[ 'a widget whose definition is not registered', 'unknownRoot' ],
		[ 'an unnamed node inside a widget', 'unnamedNode' ],
	] as const )( 'skips %s', ( _, elementKey ) => {
		// Act.
		const result = isInsideWidgetStructure( { id: fixture[ elementKey ].id, type: 'e-flexbox' } );

		// Assert.
		expect( result ).toBe( false );
	} );
} );

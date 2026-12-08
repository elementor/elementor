import { createMockElement } from 'test-utils';

import { resolveShowChildren } from '../init-structure-lock-navigator';

describe( 'resolveShowChildren', () => {
	it( 'hides the children of a locked container', () => {
		// Arrange.
		const { model } = createMockElement( { model: { structure_locked: true } } );

		// Act.
		const result = resolveShowChildren( true, model );

		// Assert.
		expect( result ).toBe( false );
	} );

	it.each( [ true, false ] )( 'keeps the incoming value %s for an unlocked container', ( show ) => {
		// Arrange.
		const { model } = createMockElement( { model: {} } );

		// Act.
		const result = resolveShowChildren( show, model );

		// Assert.
		expect( result ).toBe( show );
	} );
} );

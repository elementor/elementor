import { createMockElement } from 'test-utils';
import { type V1ElementModelProps } from '@elementor/editor-elements';

import { resolveShowChildren } from '../init-structure-lock-navigator';

function createFilterModel( props: Partial< V1ElementModelProps > ) {
	const { model } = createMockElement( { model: props } );

	return { get: ( key: string ) => model.get( key as keyof V1ElementModelProps ) };
}

describe( 'resolveShowChildren', () => {
	it( 'hides the children of a locked container', () => {
		// Arrange.
		const model = createFilterModel( { structure_locked: true } );

		// Act.
		const result = resolveShowChildren( true, model );

		// Assert.
		expect( result ).toBe( false );
	} );

	it.each( [ true, false ] )( 'keeps the incoming value %s for an unlocked container', ( show ) => {
		// Arrange.
		const model = createFilterModel( {} );

		// Act.
		const result = resolveShowChildren( show, model );

		// Assert.
		expect( result ).toBe( show );
	} );
} );

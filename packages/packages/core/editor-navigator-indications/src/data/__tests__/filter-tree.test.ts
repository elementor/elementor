import { createModel, createRoot } from '../../__tests__/test-helpers';
import { collectStructureFilter } from '../filter-tree';

describe( 'collectStructureFilter', () => {
	it( 'collects matching elements and every ancestor of a match', () => {
		// Arrange.
		const root = createRoot( [
			createModel( {
				id: 'outer',
				elType: 'e-flexbox',
				children: [
					createModel( {
						id: 'inner',
						elType: 'e-div-block',
						children: [ createModel( { id: 'match' } ) ],
					} ),
				],
			} ),
			createModel( { id: 'other' } ),
		] );

		// Act.
		const { matchIds, contextIds } = collectStructureFilter( root, ( model ) => 'match' === model.get( 'id' ) );

		// Assert.
		expect( [ ...matchIds ] ).toEqual( [ 'match' ] );
		expect( contextIds.has( 'outer' ) ).toBe( true );
		expect( contextIds.has( 'inner' ) ).toBe( true );
		expect( contextIds.has( 'other' ) ).toBe( false );
	} );

	it( 'never matches the document root', () => {
		// Arrange.
		const root = createRoot( [] );

		// Act.
		const { matchIds } = collectStructureFilter( root, () => true );

		// Assert.
		expect( matchIds.size ).toBe( 0 );
	} );
} );

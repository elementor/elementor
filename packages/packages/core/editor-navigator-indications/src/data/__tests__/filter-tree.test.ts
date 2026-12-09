import { shouldShowChildren } from '../../legacy/navigator';
import { type LegacyModel } from '../../legacy/types';
import { collectStructureFilter } from '../filter-tree';

jest.mock( '../../legacy/navigator' );

const node = ( id: string, children: LegacyModel[] = [], elType: string | null = 'e-flexbox' ): LegacyModel => {
	const props: Record< string, unknown > = { id, elType, elements: { models: children } };

	return { get: ( key: string ) => props[ key ] };
};

const root = ( children: LegacyModel[] ) => node( 'document', children, null );

describe( 'collectStructureFilter', () => {
	beforeEach( () => {
		jest.mocked( shouldShowChildren ).mockReturnValue( true );
	} );

	afterEach( () => {
		jest.clearAllMocks();
	} );

	it( 'collects matching elements and every ancestor of a match', () => {
		// Arrange.
		const tree = root( [ node( 'outer', [ node( 'inner', [ node( 'match' ) ] ) ] ), node( 'other' ) ] );

		// Act.
		const { matchIds, contextIds } = collectStructureFilter( tree, ( model ) => 'match' === model.get( 'id' ) );

		// Assert.
		expect( [ ...matchIds ] ).toEqual( [ 'match' ] );
		expect( [ ...contextIds ].sort() ).toEqual( [ 'document', 'inner', 'outer' ] );
	} );

	it( 'never matches the document root', () => {
		// Act.
		const { matchIds } = collectStructureFilter( root( [] ), () => true );

		// Assert.
		expect( matchIds.size ).toBe( 0 );
	} );

	it( 'skips children the Structure panel does not list', () => {
		// Arrange.
		const tree = root( [ node( 'loop', [ node( 'loop-item' ) ] ) ] );
		jest.mocked( shouldShowChildren ).mockImplementation( ( model ) => 'loop' !== model.get( 'id' ) );

		// Act.
		const { matchIds } = collectStructureFilter( tree, ( model ) => 'loop-item' === model.get( 'id' ) );

		// Assert.
		expect( matchIds.size ).toBe( 0 );
	} );
} );

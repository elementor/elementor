import { getStructureChildren } from '../../legacy/navigator';
import { type LegacyCollection, type LegacyModel } from '../../legacy/types';
import { collectStructureFilter } from '../filter-tree';

jest.mock( '../../legacy/navigator' );

const node = ( id: string, children: LegacyModel[] = [], elType: string | null = 'e-flexbox' ): LegacyModel => {
	const props: Record< string, unknown > = { id, elType, elements: { models: children } };

	return { get: ( key: string ) => props[ key ] };
};

const root = ( children: LegacyModel[] ) => node( 'document', children, null );

const getOwnChildren = ( model: LegacyModel ) => ( model.get( 'elements' ) as LegacyCollection ).models;

describe( 'collectStructureFilter', () => {
	beforeEach( () => {
		jest.mocked( getStructureChildren ).mockImplementation( getOwnChildren );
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
		jest.mocked( getStructureChildren ).mockImplementation( ( model ) =>
			'loop' === model.get( 'id' ) ? [] : getOwnChildren( model )
		);

		// Act.
		const { matchIds } = collectStructureFilter( tree, ( model ) => 'loop-item' === model.get( 'id' ) );

		// Assert.
		expect( matchIds.size ).toBe( 0 );
	} );

	it( 'follows the listed descendants and leaves out the hidden ones between', () => {
		// Arrange.
		const listed = node( 'listed', [ node( 'content' ) ] );
		const tree = root( [ node( 'locked', [ node( 'hidden', [ listed ] ) ] ) ] );
		jest.mocked( getStructureChildren ).mockImplementation( ( model ) =>
			'locked' === model.get( 'id' ) ? [ listed ] : getOwnChildren( model )
		);

		// Act.
		const { matchIds, contextIds } = collectStructureFilter( tree, ( model ) =>
			[ 'hidden', 'content' ].includes( model.get( 'id' ) as string )
		);

		// Assert.
		expect( [ ...matchIds ] ).toEqual( [ 'content' ] );
		expect( [ ...contextIds ].sort() ).toEqual( [ 'document', 'listed', 'locked' ] );
	} );
} );

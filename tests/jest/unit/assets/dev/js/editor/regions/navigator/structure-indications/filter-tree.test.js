jest.mock(
	'elementor/assets/dev/js/editor/regions/navigator/structure-indications/layer-data',
	() => ( {
		layerMatchesStructureFilter: jest.fn(),
	} ),
);

const { layerMatchesStructureFilter } = require(
	'elementor/assets/dev/js/editor/regions/navigator/structure-indications/layer-data',
);

describe( 'structure indications filter tree', () => {
	let collectFilterAncestors;
	let collectMatchingElements;
	let shouldKeepRowInFilteredTree;

	const createModel = ( id, children = [] ) => ( {
		get: ( key ) => {
			if ( 'id' === key ) {
				return id;
			}

			if ( 'elements' === key ) {
				return { models: children };
			}

			return undefined;
		},
	} );

	beforeAll( async () => {
		const filterTree = await import(
			'elementor/assets/dev/js/editor/regions/navigator/structure-indications/filter-tree'
		);

		collectFilterAncestors = filterTree.collectFilterAncestors;
		collectMatchingElements = filterTree.collectMatchingElements;
		shouldKeepRowInFilteredTree = filterTree.shouldKeepRowInFilteredTree;
	} );

	beforeEach( () => {
		jest.mocked( layerMatchesStructureFilter ).mockReset();
	} );

	it( 'collects matching element ids', () => {
		// Arrange.
		const child = createModel( 'child' );
		const root = createModel( 'root', [ child ] );

		layerMatchesStructureFilter.mockImplementation( ( model ) => 'child' === model.get( 'id' ) );

		// Act.
		const matches = collectMatchingElements( root, { interactions: true, css: false } );

		// Assert.
		expect( Array.from( matches ) ).toStrictEqual( [ 'child' ] );
	} );

	it( 'keeps ancestors of matching rows visible when filtering', () => {
		// Arrange.
		const child = createModel( 'child' );
		const root = createModel( 'root', [ child ] );
		const matches = new Set( [ 'child' ] );

		// Act.
		const ancestors = collectFilterAncestors( root, matches );

		// Assert.
		expect( Array.from( ancestors ) ).toStrictEqual( [ 'root' ] );
		expect( shouldKeepRowInFilteredTree( 'root', matches, ancestors, true ) ).toBe( true );
		expect( shouldKeepRowInFilteredTree( 'child', matches, ancestors, true ) ).toBe( true );
		expect( shouldKeepRowInFilteredTree( 'other', matches, ancestors, true ) ).toBe( false );
	} );

	it( 'returns all rows when filtering is inactive', () => {
		// Arrange.
		const matches = new Set();
		const ancestors = new Set();

		// Act & Assert.
		expect( shouldKeepRowInFilteredTree( 'any-id', matches, ancestors, false ) ).toBe( true );
	} );
} );

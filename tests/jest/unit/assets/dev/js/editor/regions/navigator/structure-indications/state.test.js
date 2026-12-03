jest.mock(
	'elementor/assets/dev/js/editor/regions/navigator/structure-indications/feature',
	() => ( {
		isStructureCustomCssAvailable: jest.fn(),
	} ),
);

const { isStructureCustomCssAvailable } = require(
	'elementor/assets/dev/js/editor/regions/navigator/structure-indications/feature',
);

describe( 'structure indications state', () => {
	let getStructureFilters;
	let setStructureFilters;

	const mockSessionStorage = () => {
		const store = new Map();

		jest.spyOn( Storage.prototype, 'getItem' ).mockImplementation( ( key ) => store.get( key ) ?? null );
		jest.spyOn( Storage.prototype, 'setItem' ).mockImplementation( ( key, value ) => {
			store.set( key, value );
		} );
	};

	beforeAll( async () => {
		const state = await import(
			'elementor/assets/dev/js/editor/regions/navigator/structure-indications/state'
		);

		getStructureFilters = state.getStructureFilters;
		setStructureFilters = state.setStructureFilters;
	} );

	beforeEach( () => {
		jest.mocked( isStructureCustomCssAvailable ).mockReset();
		global.elementor = {
			documents: {
				getCurrentId: () => 1,
			},
		};
		mockSessionStorage();
	} );

	afterEach( () => {
		jest.restoreAllMocks();
	} );

	it( 'clears the css filter when custom css is unavailable', () => {
		// Arrange.
		jest.mocked( isStructureCustomCssAvailable ).mockReturnValue( false );
		setStructureFilters( { interactions: false, css: true } );

		// Act.
		const filters = getStructureFilters();

		// Assert.
		expect( filters ).toStrictEqual( { interactions: false, css: false } );
	} );

	it( 'keeps the css filter when custom css is available', () => {
		// Arrange.
		jest.mocked( isStructureCustomCssAvailable ).mockReturnValue( true );
		setStructureFilters( { interactions: true, css: true } );

		// Act.
		const filters = getStructureFilters();

		// Assert.
		expect( filters ).toStrictEqual( { interactions: true, css: true } );
	} );
} );

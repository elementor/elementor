describe( 'structure indications custom css availability', () => {
	let isStructureCustomCssAvailable;
	let getIndicationVisibility;
	let getStructureFilters;
	let setStructureFilters;

	beforeAll( async () => {
		const feature = await import(
			'elementor/assets/dev/js/editor/regions/navigator/structure-indications/feature'
		);
		const state = await import(
			'elementor/assets/dev/js/editor/regions/navigator/structure-indications/state'
		);

		isStructureCustomCssAvailable = feature.isStructureCustomCssAvailable;
		getIndicationVisibility = state.getIndicationVisibility;
		getStructureFilters = state.getStructureFilters;
		setStructureFilters = state.setStructureFilters;
	} );

	afterEach( () => {
		delete global.elementor;
		jest.restoreAllMocks();
	} );

	it( 'shows custom css filter and indication options when license config grants access', () => {
		// Arrange.
		global.elementor = {
			config: {
				structureIndications: { isCustomCssAvailable: true },
				v4Promotions: { customCss: { title: 'Upgrade' } },
			},
			documents: { getCurrentId: () => 1 },
			settings: {
				editorPreferences: {
					model: {
						get: ( key ) => ( 'structure_indications_custom_css' === key ? 'yes' : 'yes' ),
					},
				},
			},
		};
		jest.spyOn( Storage.prototype, 'getItem' ).mockReturnValue( null );

		// Act.
		const available = isStructureCustomCssAvailable();
		const visibility = getIndicationVisibility();

		setStructureFilters( { interactions: false, css: true } );

		// Assert.
		expect( available ).toBe( true );
		expect( visibility.css ).toBe( true );
		expect( getStructureFilters().css ).toBe( true );
	} );

	it( 'hides custom css filter options when license config denies access', () => {
		// Arrange.
		global.elementor = {
			config: {
				structureIndications: { isCustomCssAvailable: false },
				v4Promotions: { customCss: { title: 'Upgrade' } },
			},
			documents: { getCurrentId: () => 1 },
			settings: {
				editorPreferences: {
					model: {
						get: ( key ) => ( 'structure_indications_custom_css' === key ? 'yes' : 'yes' ),
					},
				},
			},
		};
		jest.spyOn( Storage.prototype, 'getItem' ).mockReturnValue( null );

		// Act.
		const available = isStructureCustomCssAvailable();

		setStructureFilters( { interactions: false, css: true } );
		const filters = getStructureFilters();

		// Assert.
		expect( available ).toBe( false );
		expect( filters.css ).toBe( false );
	} );
} );

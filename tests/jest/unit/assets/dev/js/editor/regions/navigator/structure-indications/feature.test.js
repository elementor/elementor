describe( 'structure indications feature', () => {
	let isStructureCustomCssAvailable;

	beforeAll( async () => {
		const feature = await import(
			'elementor/assets/dev/js/editor/regions/navigator/structure-indications/feature'
		);

		isStructureCustomCssAvailable = feature.isStructureCustomCssAvailable;
	} );

	afterEach( () => {
		delete global.elementor;
	} );

	it( 'prefers editor config over v4 promotions', () => {
		// Arrange.
		global.elementor = {
			config: {
				structureIndications: { isCustomCssAvailable: true },
				v4Promotions: {
					customCss: { title: 'Upgrade' },
				},
			},
		};

		// Act & Assert.
		expect( isStructureCustomCssAvailable() ).toBe( true );
	} );

	it( 'falls back to promotion absence when config is missing', () => {
		// Arrange.
		global.elementor = { config: { v4Promotions: {} } };

		// Act & Assert.
		expect( isStructureCustomCssAvailable() ).toBe( true );
	} );

	it( 'hides custom css when config is false', () => {
		// Arrange.
		global.elementor = {
			config: {
				structureIndications: { isCustomCssAvailable: false },
				v4Promotions: {},
			},
		};

		// Act & Assert.
		expect( isStructureCustomCssAvailable() ).toBe( false );
	} );

	it( 'hides custom css when only the v4 promotion is present', () => {
		// Arrange.
		global.elementor = {
			config: {
				v4Promotions: {
					customCss: { title: 'Upgrade' },
				},
			},
		};

		// Act & Assert.
		expect( isStructureCustomCssAvailable() ).toBe( false );
	} );
} );

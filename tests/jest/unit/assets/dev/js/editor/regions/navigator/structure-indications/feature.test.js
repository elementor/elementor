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

	it( 'allows custom css controls when no v4 promotion is configured', () => {
		// Arrange.
		global.elementor = { config: { v4Promotions: {} } };

		// Act & Assert.
		expect( isStructureCustomCssAvailable() ).toBe( true );
	} );

	it( 'hides custom css controls when the custom css promotion is present', () => {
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
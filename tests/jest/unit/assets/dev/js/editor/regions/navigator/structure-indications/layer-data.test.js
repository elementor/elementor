jest.mock(
	'elementor/assets/dev/js/editor/regions/navigator/structure-indications/feature',
	() => ( {
		isV4NavigatorElement: () => true,
	} ),
);

describe( 'structure indications layer data', () => {
	let getInteractionCount;
	let hasCustomCssOnLayer;

	beforeAll( async () => {
		const layerData = await import(
			'elementor/assets/dev/js/editor/regions/navigator/structure-indications/layer-data'
		);

		getInteractionCount = layerData.getInteractionCount;
		hasCustomCssOnLayer = layerData.hasCustomCssOnLayer;
	} );

	const createModel = ( overrides = {} ) => ( {
		get: ( key ) => {
			const data = {
				id: 'abc123',
				interactions: { items: [ { id: '1' }, { id: '2' } ] },
				styles: {},
				settings: { attributes: {} },
				...overrides,
			};

			return data[ key ];
		},
	} );

	it( 'counts interactions from the model payload', () => {
		// Arrange.
		const model = createModel();

		// Act.
		const count = getInteractionCount( model );

		// Assert.
		expect( count ).toBe( 2 );
	} );

	it( 'detects local custom css on a v4 layer', () => {
		// Arrange.
		const model = createModel( {
			styles: {
				local: {
					id: 'local',
					variants: [ { custom_css: { raw: '.selector { color: red; }' } } ],
				},
			},
		} );

		// Act.
		const hasCss = hasCustomCssOnLayer( model );

		// Assert.
		expect( hasCss ).toBe( true );
	} );
} );

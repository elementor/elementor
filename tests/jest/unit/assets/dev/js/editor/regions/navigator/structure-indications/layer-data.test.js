jest.mock(
	'elementor/assets/dev/js/editor/regions/navigator/structure-indications/feature',
	() => ( {
		isV4NavigatorElement: () => true,
	} ),
);

describe( 'structure indications layer data', () => {
	let getInteractionCount;
	let hasCustomCssOnLayer;
	let resolveCustomCssNavigation;
	let layerMatchesStructureFilter;

	beforeEach( () => {
		global.elementor = {
			getContainer: () => null,
		};
		global.window = global.window || {};
		global.window.elementorV2 = {};
	} );

	afterEach( () => {
		delete global.elementor;
		delete global.window.elementorV2;
	} );

	beforeAll( async () => {
		const layerData = await import(
			'elementor/assets/dev/js/editor/regions/navigator/structure-indications/layer-data'
		);

		getInteractionCount = layerData.getInteractionCount;
		hasCustomCssOnLayer = layerData.hasCustomCssOnLayer;
		resolveCustomCssNavigation = layerData.resolveCustomCssNavigation;
		layerMatchesStructureFilter = layerData.layerMatchesStructureFilter;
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

	it( 'treats an empty interactions object as no interactions', () => {
		// Arrange.
		const model = createModel( { interactions: {} } );

		// Act.
		const count = getInteractionCount( model );

		// Assert.
		expect( count ).toBe( 0 );
	} );

	it( 'prefers editor elements api data when present', () => {
		// Arrange.
		global.window.elementorV2 = {
			editorElements: {
				getElementInteractions: () => ( { items: [ { id: '1' } ] } ),
			},
		};
		const model = createModel( { interactions: {} } );

		// Act.
		const count = getInteractionCount( model );

		// Assert.
		expect( count ).toBe( 1 );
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

	it( 'ignores whitespace-only custom css', () => {
		// Arrange.
		const model = createModel( {
			styles: {
				local: {
					id: 'local',
					variants: [ { custom_css: { raw: '   \n\t' } } ],
				},
			},
		} );

		// Act.
		const hasCss = hasCustomCssOnLayer( model );

		// Assert.
		expect( hasCss ).toBe( false );
	} );

	it( 'decodes base64 custom css raw values', () => {
		// Arrange.
		const encoded = Buffer.from( '.foo { margin: 1px; }' ).toString( 'base64' );
		global.window.elementorV2 = {
			utils: {
				decodeString: ( value, fallback ) => {
					try {
						return Buffer.from( value, 'base64' ).toString( 'utf8' );
					} catch {
						return fallback;
					}
				},
			},
		};
		const model = createModel( {
			styles: {
				local: {
					id: 'local',
					variants: [ { custom_css: { raw: encoded } } ],
				},
			},
		} );

		// Act.
		const navigation = resolveCustomCssNavigation( model );

		// Assert.
		expect( navigation ).toStrictEqual( { source: 'local', styleId: 'local' } );
	} );

	it( 'prefers local custom css over applied classes', () => {
		// Arrange.
		const model = createModel( {
			styles: {
				local: {
					id: 'local',
					variants: [ { custom_css: { raw: '.local { color: red; }' } } ],
				},
			},
			settings: {
				attributes: {
					classes: {
						$$type: 'classes',
						value: [ 'global-class-1' ],
					},
				},
			},
		} );
		global.window.elementorV2 = {
			editorStylesRepository: {
				stylesRepository: {
					all: () => [
						{
							id: 'global-class-1',
							variants: [ { custom_css: { raw: '.global { color: blue; }' } } ],
						},
					],
				},
			},
		};

		// Act.
		const navigation = resolveCustomCssNavigation( model );

		// Assert.
		expect( navigation ).toStrictEqual( { source: 'local', styleId: 'local' } );
	} );

	it( 'detects custom css from applied global classes', () => {
		// Arrange.
		const model = createModel( {
			settings: {
				attributes: {
					classes: {
						$$type: 'classes',
						value: [ 'global-class-1' ],
					},
				},
			},
		} );
		global.window.elementorV2 = {
			editorStylesRepository: {
				stylesRepository: {
					all: () => [
						{
							id: 'global-class-1',
							variants: [ { custom_css: { raw: '.global { color: blue; }' } } ],
						},
					],
				},
			},
		};

		// Act.
		const navigation = resolveCustomCssNavigation( model );

		// Assert.
		expect( navigation ).toStrictEqual( { source: 'class', styleId: 'global-class-1' } );
	} );

	it( 'reads styles from editor elements api when present', () => {
		// Arrange.
		global.window.elementorV2 = {
			editorElements: {
				getElementStyles: () => ( {
					local: {
						id: 'local',
						variants: [ { custom_css: { raw: '.from-api { padding: 2px; }' } } ],
					},
				} ),
			},
		};
		const model = createModel( { styles: {} } );

		// Act.
		const hasCss = hasCustomCssOnLayer( model );

		// Assert.
		expect( hasCss ).toBe( true );
	} );

	it( 'matches layers that have custom css when css filter is active', () => {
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
		const matches = layerMatchesStructureFilter( model, { interactions: false, css: true } );

		// Assert.
		expect( matches ).toBe( true );
	} );
} );

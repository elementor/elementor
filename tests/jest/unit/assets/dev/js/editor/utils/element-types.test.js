describe( 'element-types', () => {
	beforeEach( () => {
		global.elementor = {
			getConfig: () => ( {
				elements: {
					'e-tabs': { meta: { is_compound: true } },
					'e-div-block': { meta: { is_container: true } },
				},
			} ),
		};
	} );

	afterEach( () => {
		delete global.elementor;
		jest.resetModules();
	} );

	it( 'canSaveAtomicElementAsSiteTemplate allows layout atomics only', () => {
		// Arrange
		const {
			canSaveAtomicElementAsSiteTemplate,
		} = require( 'elementor-editor/utils/element-types' );

		// Assert
		expect( canSaveAtomicElementAsSiteTemplate( 'e-div-block' ) ).toBe( true );
		expect( canSaveAtomicElementAsSiteTemplate( 'e-flexbox' ) ).toBe( true );
		expect( canSaveAtomicElementAsSiteTemplate( 'e-grid' ) ).toBe( true );
		expect( canSaveAtomicElementAsSiteTemplate( 'e-form' ) ).toBe( false );
		expect( canSaveAtomicElementAsSiteTemplate( 'e-list' ) ).toBe( false );
	} );
} );

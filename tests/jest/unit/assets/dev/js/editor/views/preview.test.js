jest.mock( 'elementor-views/add-section/independent', () => class {} );

jest.mock( 'elementor-views/base-sections-container', () => ( {
	extend: ( prototype ) => prototype,
	prototype: { createElementFromModel: jest.fn() },
} ) );

const COMPOSITE_MARKER = { id: 'elementor/core/icon-button', version: 1 };

describe( 'Preview view createElementFromModel', () => {
	let Preview;
	let BaseSectionsContainer;

	const getShouldWrap = ( model ) => {
		Preview.createElementFromModel( model );

		const [ , options ] = BaseSectionsContainer.prototype.createElementFromModel.mock.lastCall;

		return options.shouldWrap;
	};

	beforeEach( () => {
		global.elementor = {
			getConfig: () => ( { elements: {} } ),
		};

		Preview = require( 'elementor-views/preview' );
		BaseSectionsContainer = require( 'elementor-views/base-sections-container' );
	} );

	afterEach( () => {
		delete global.elementor;
		jest.resetModules();
	} );

	it.each( [ 'e-flexbox', 'e-div-block' ] )( 'wraps a composite widget with a %s root', ( elType ) => {
		// Arrange
		const model = { elType, widget: COMPOSITE_MARKER };

		// Assert
		expect( getShouldWrap( model ) ).toBe( true );
	} );

	it( 'does not wrap a plain container', () => {
		// Arrange
		const model = { elType: 'e-flexbox' };

		// Assert
		expect( getShouldWrap( model ) ).toBe( false );
	} );
} );

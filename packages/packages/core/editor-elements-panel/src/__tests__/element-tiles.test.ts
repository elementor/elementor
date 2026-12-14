import type * as ElementTilesApi from '../element-tiles';

const ICON_BUTTON = {
	elType: 'e-flexbox',
	widgetType: 'elementor/icon-button',
	title: 'Icon button',
	groupId: 'basic',
};

const PRICING_CARD = {
	elType: 'e-flexbox',
	widgetType: 'elementor/pricing-card',
	title: 'Pricing card',
	groupId: 'basic',
};

describe( 'element tiles', () => {
	let api: typeof ElementTilesApi;

	beforeEach( () => {
		jest.isolateModules( () => {
			api = require( '../element-tiles' );
		} );
	} );

	it( 'should list the tiles of every source in registration order', () => {
		// Act.
		api.registerElementTiles( 'first', [ ICON_BUTTON ] );
		api.registerElementTiles( 'second', [ PRICING_CARD ] );

		// Assert.
		expect( api.getRegisteredElementTiles() ).toEqual( [ ICON_BUTTON, PRICING_CARD ] );
	} );

	it( 'should replace the tiles of a source registered again', () => {
		// Arrange.
		api.registerElementTiles( 'composite-widgets', [ ICON_BUTTON ] );

		// Act.
		api.registerElementTiles( 'composite-widgets', [ PRICING_CARD ] );

		// Assert.
		expect( api.getRegisteredElementTiles() ).toEqual( [ PRICING_CARD ] );
	} );

	it( 'should notify subscribers on registration', () => {
		// Arrange.
		const listener = jest.fn();
		api.subscribeToRegisteredElementTiles( listener );

		// Act.
		api.registerElementTiles( 'composite-widgets', [ ICON_BUTTON ] );

		// Assert.
		expect( listener ).toHaveBeenCalledTimes( 1 );
	} );
} );

import { buildCompositeWidgetId } from 'test-utils';

import type * as ElementTilesApi from '../element-tiles';

const ICON_BUTTON = {
	elType: 'e-flexbox',
	widgetType: buildCompositeWidgetId( 'icon-button' ),
	title: 'Icon button',
	groupId: 'basic',
};

const THIRD_PARTY_TILE = {
	elType: 'e-flexbox',
	widgetType: buildCompositeWidgetId( 'card', 'widgets', 'acme' ),
	title: 'Card',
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
		api.registerElementTiles( 'second', [ THIRD_PARTY_TILE ] );

		// Assert.
		expect( api.getRegisteredElementTiles() ).toEqual( [ ICON_BUTTON, THIRD_PARTY_TILE ] );
	} );

	it( 'should replace the tiles of a source registered again', () => {
		// Arrange.
		api.registerElementTiles( 'composite-widgets', [ ICON_BUTTON ] );

		// Act.
		api.registerElementTiles( 'composite-widgets', [ THIRD_PARTY_TILE ] );

		// Assert.
		expect( api.getRegisteredElementTiles() ).toEqual( [ THIRD_PARTY_TILE ] );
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

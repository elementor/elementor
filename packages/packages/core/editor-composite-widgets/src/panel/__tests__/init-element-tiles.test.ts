import { buildCompositeWidgetId, dispatchV1ReadyEvent } from 'test-utils';
import { registerElementTiles } from '@elementor/editor-elements-panel';
import {
	__createStore,
	__deleteStore,
	__dispatch as dispatch,
	__registerSlice as registerSlice,
} from '@elementor/store';

import { slice } from '../../store/store';
import { type CompositeWidgetDefinition } from '../../types';
import {
	CONTENT_GROUP_ID,
	ELEMENT_TILES_SOURCE_ID,
	initElementTiles,
	INTERACTIVE_GROUP_ID,
	toTile,
} from '../init-element-tiles';

jest.mock( '@elementor/editor-elements-panel', () => ( { registerElementTiles: jest.fn() } ) );

const ICON_BUTTON_ID = buildCompositeWidgetId( 'icon-button' );
const ROTATING_HEADLINE_ID = buildCompositeWidgetId( 'rotating-headline' );
const THIRD_PARTY_ID = buildCompositeWidgetId( 'card', 'widgets', 'acme' );
const SITE_WIDGET_ID = buildCompositeWidgetId( 'promo-card', 'site' );

const createDefinition = (
	id: string,
	overrides: Partial< CompositeWidgetDefinition > = {}
): CompositeWidgetDefinition => ( {
	id,
	version: 1,
	source: 'code',
	stage: 'published',
	title: id,
	icon: 'eicon-button',
	template: { elType: 'e-flexbox' } as CompositeWidgetDefinition[ 'template' ],
	...overrides,
} );

const registeredIds = ( call: number ) =>
	jest.mocked( registerElementTiles ).mock.calls[ call ][ 1 ].map( ( { widgetType } ) => widgetType );

describe( 'initElementTiles', () => {
	beforeEach( () => {
		registerSlice( slice );
		__createStore();
	} );

	afterEach( () => {
		__deleteStore();
		jest.clearAllMocks();
	} );

	it( 'should build a Content tile that drops the widget template', () => {
		// Act.
		const tile = toTile( createDefinition( ICON_BUTTON_ID, { title: 'Icon button', keywords: [ 'cta' ] } ) );

		// Assert.
		expect( tile ).toEqual( {
			elType: 'e-flexbox',
			widgetType: ICON_BUTTON_ID,
			title: 'Icon button',
			icon: 'eicon-button',
			keywords: [ 'cta' ],
			groupId: CONTENT_GROUP_ID,
			favoritable: false,
			custom: { originalWidget: 'e-flexbox', compositeWidgetId: ICON_BUTTON_ID },
		} );
	} );

	it( 'should pass the New badge version on for the panel to compare', () => {
		// Act.
		const tile = toTile( createDefinition( ICON_BUTTON_ID, { new_until_version: '4.5' } ) );

		// Assert.
		expect( tile.newUntilVersion ).toBe( '4.5' );
	} );

	it( 'should list the rotating headline under Interactive', () => {
		// Act.
		const tile = toTile( createDefinition( ROTATING_HEADLINE_ID ) );

		// Assert.
		expect( tile.groupId ).toBe( INTERACTIVE_GROUP_ID );
	} );

	it( 'should register insertable built-in widgets once the editor is ready and follow reloads', () => {
		// Arrange.
		dispatch(
			slice.actions.load( {
				[ ICON_BUTTON_ID ]: createDefinition( ICON_BUTTON_ID ),
				[ SITE_WIDGET_ID ]: createDefinition( SITE_WIDGET_ID, { source: 'site' } ),
				'elementor/hidden': createDefinition( 'elementor/hidden', { insertable: false } ),
			} )
		);
		initElementTiles();

		// Act.
		dispatchV1ReadyEvent();
		dispatch(
			slice.actions.load( {
				[ ICON_BUTTON_ID ]: createDefinition( ICON_BUTTON_ID ),
				[ THIRD_PARTY_ID ]: createDefinition( THIRD_PARTY_ID ),
			} )
		);

		// Assert.
		expect( jest.mocked( registerElementTiles ).mock.calls[ 0 ][ 0 ] ).toBe( ELEMENT_TILES_SOURCE_ID );
		expect( registeredIds( 0 ) ).toEqual( [ ICON_BUTTON_ID ] );
		expect( registeredIds( 1 ) ).toEqual( [ ICON_BUTTON_ID, THIRD_PARTY_ID ] );
	} );
} );

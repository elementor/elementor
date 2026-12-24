import { createMockElement } from 'test-utils';
import { __deleteStore as deleteStore } from '@elementor/store';
import { hasProInstalled } from '@elementor/utils';

import { setCompositeWidgetDefinitions } from '../../__tests__/set-composite-widget-definitions';
import { type CompositeWidgetDefinition } from '../../types';
import {
	getPlaceholderState,
	getWidgetGroup,
	getWidgetHandler,
	registerWidgetHandler,
	resetWidgetHandlers,
	WIDGET_GROUPS,
} from '../widget-handlers';

jest.mock( '@elementor/utils', () => ( {
	...jest.requireActual( '@elementor/utils' ),
	hasProInstalled: jest.fn(),
} ) );

const CORE_WIDGET_ID = 'elementor/core/icon-button';

const definition = ( id: string ): CompositeWidgetDefinition => ( {
	id,
	version: 1,
	source: 'code',
	stage: 'published',
	title: 'Widget',
	template: { elType: 'e-flexbox', part: 'root' },
} );

const rootModel = ( widgetId: string ) =>
	createMockElement( {
		model: { id: 'root', elType: 'e-flexbox', part: 'root', widget: { id: widgetId, version: 1 } },
	} ).model;

describe( 'widget handlers', () => {
	beforeEach( () => {
		resetWidgetHandlers();
		setCompositeWidgetDefinitions( { [ CORE_WIDGET_ID ]: definition( CORE_WIDGET_ID ) } );
		jest.mocked( hasProInstalled ).mockReturnValue( false );
	} );

	afterEach( () => {
		deleteStore();
		jest.clearAllMocks();
	} );

	it.each( [
		[ 'elementor/core/icon-button', 'elementor/core' ],
		[ 'elementor/site/promo-card', 'elementor/site' ],
		[ 'acme/widgets/badge', 'acme/widgets' ],
	] )( 'should read the group of %s', ( widgetId, expected ) => {
		// Act & Assert.
		expect( getWidgetGroup( widgetId ) ).toBe( expected );
	} );

	it.each( [
		[ 'a registered core widget', CORE_WIDGET_ID, 'render' ],
		[ 'an unknown core widget', 'elementor/core/removed', 'hidden' ],
		[ 'an unregistered third-party widget', 'acme/widgets/badge', 'hidden' ],
		[ 'a pro widget without Pro', 'elementor/pro/countdown', 'promotion' ],
		[ 'a site widget without Pro', 'elementor/site/promo-card', 'promotion' ],
	] )( 'should give %s the %s state', ( _, widgetId, expected ) => {
		// Act & Assert.
		expect( getWidgetHandler( widgetId ).getCanvasState( widgetId ) ).toBe( expected );
	} );

	it( 'should hide pro and site widgets for an installed Pro that doesn’t override their handlers', () => {
		// Arrange.
		jest.mocked( hasProInstalled ).mockReturnValue( true );

		// Act & Assert.
		expect( getWidgetHandler( 'elementor/site/promo-card' ).getCanvasState( 'elementor/site/promo-card' ) ).toBe(
			'hidden'
		);
	} );

	it( 'should let a registered handler replace a group default', () => {
		// Arrange.
		registerWidgetHandler( WIDGET_GROUPS.site, { getCanvasState: () => 'render' } );

		// Act & Assert.
		expect( getPlaceholderState( rootModel( 'elementor/site/promo-card' ) ) ).toBeNull();
		expect( getPlaceholderState( rootModel( 'elementor/pro/countdown' ) ) ).toBe( 'promotion' );
	} );

	it( 'should return no placeholder for an element without a widget marker', () => {
		// Arrange.
		const model = createMockElement( { model: { id: 'box', elType: 'e-flexbox' } } ).model;

		// Act & Assert.
		expect( getPlaceholderState( model ) ).toBeNull();
	} );
} );

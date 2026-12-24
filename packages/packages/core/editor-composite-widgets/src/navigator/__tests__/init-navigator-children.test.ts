import { createMockElement } from 'test-utils';
import { __deleteStore as deleteStore } from '@elementor/store';

import { setCompositeWidgetDefinitions } from '../../__tests__/set-composite-widget-definitions';
import { resetWidgetHandlers } from '../../handlers/widget-handlers';
import { resolveShowChildren } from '../init-navigator-children';

const CORE_WIDGET_ID = 'elementor/core/icon-button';

const modelWithMarker = ( widgetId?: string ) =>
	createMockElement( {
		model: {
			id: 'root',
			elType: 'e-flexbox',
			...( widgetId ? { part: 'root', widget: { id: widgetId, version: 1 } } : {} ),
		},
	} ).model;

describe( 'resolveShowChildren', () => {
	beforeEach( () => {
		resetWidgetHandlers();
		setCompositeWidgetDefinitions( {
			[ CORE_WIDGET_ID ]: {
				id: CORE_WIDGET_ID,
				version: 1,
				source: 'code',
				stage: 'published',
				title: 'Icon button',
				template: { elType: 'e-flexbox', part: 'root' },
			},
		} );
	} );

	afterEach( () => {
		deleteStore();
	} );

	it.each( [
		[ 'a site widget root without Pro', 'elementor/site/promo-card' ],
		[ 'an unknown widget root', 'acme/widgets/removed' ],
	] )( 'should hide the children of %s', ( _, widgetId ) => {
		// Act & Assert.
		expect( resolveShowChildren( true, modelWithMarker( widgetId ) ) ).toBe( false );
	} );

	it.each( [
		[ 'a registered widget root', CORE_WIDGET_ID ],
		[ 'a regular element', undefined ],
	] )( 'should keep the incoming value for %s', ( _, widgetId ) => {
		// Act & Assert.
		expect( resolveShowChildren( true, modelWithMarker( widgetId ) ) ).toBe( true );
		expect( resolveShowChildren( false, modelWithMarker( widgetId ) ) ).toBe( false );
	} );
} );

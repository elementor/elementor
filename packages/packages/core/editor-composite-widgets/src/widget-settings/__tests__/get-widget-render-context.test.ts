import { type PropsSchema } from '@elementor/editor-props';

import { setCompositeWidgetDefinitions } from '../../__tests__/set-composite-widget-definitions';
import {
	cleanupClosedStructureFixture,
	setupClosedStructureFixture,
	WIDGET_DEFINITION,
	WIDGET_ID,
} from '../../closed-structure/__tests__/closed-structure-fixture';
import { type CompositeWidgetDefinition } from '../../types';
import { getWidgetRenderContext } from '../get-widget-render-context';

const SCHEMA = { duration: { kind: 'plain', key: 'number' } } as unknown as PropsSchema;

describe( 'getWidgetRenderContext', () => {
	const givenDefinition = ( overrides: Partial< CompositeWidgetDefinition > ) =>
		setCompositeWidgetDefinitions( { [ WIDGET_ID ]: { ...WIDGET_DEFINITION, ...overrides } } );

	beforeEach( () => {
		setupClosedStructureFixture();
	} );

	afterEach( () => {
		cleanupClosedStructureFixture();
	} );

	it( 'should give the root its handler, also when the widget has no settings', () => {
		// Arrange.
		givenDefinition( { has_frontend_handlers: true } );

		// Act & Assert.
		expect( getWidgetRenderContext( 'root' ) ).toEqual( {
			handlerPart: 'root',
			handlerSettings: { handler: WIDGET_ID, schema: {}, props: {} },
		} );
	} );

	it( 'should name the parts of the widget and skip slot content', () => {
		// Arrange.
		givenDefinition( { has_frontend_handlers: true } );

		// Act & Assert.
		expect( getWidgetRenderContext( 'label' ) ).toEqual( { handlerPart: 'label' } );
		expect( getWidgetRenderContext( 'slot' ) ).toEqual( { handlerPart: 'tab_content' } );
		expect( getWidgetRenderContext( 'slot-child' ) ).toBeNull();
	} );

	it( 'should give nothing to a widget without handlers, even with settings', () => {
		// Arrange.
		givenDefinition( { settings: { schema: SCHEMA, controls: [] } } );

		// Act & Assert.
		expect( getWidgetRenderContext( 'root' ) ).toBeNull();
		expect( getWidgetRenderContext( 'label' ) ).toBeNull();
	} );
} );

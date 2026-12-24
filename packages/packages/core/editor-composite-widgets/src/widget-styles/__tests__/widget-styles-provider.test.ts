import { __deleteStore as deleteStore } from '@elementor/store';
import { buildCompositeWidgetId } from 'test-utils';

import {
	createIconButtonDefinition,
	FILLED_LABEL_CLASS,
	FILLED_ROOT_CLASS,
	OUTLINE_LABEL_CLASS,
	ROOT_CLASS,
} from '../../__tests__/icon-button-definition-fixture';
import { setCompositeWidgetDefinitions } from '../../__tests__/set-composite-widget-definitions';
import { widgetStylesProvider } from '../widget-styles-provider';

describe( 'widgetStylesProvider', () => {
	beforeEach( () => {
		setCompositeWidgetDefinitions( { [ buildCompositeWidgetId( 'icon-button' ) ]: createIconButtonDefinition() } );
	} );

	afterEach( () => {
		deleteStore();
	} );

	it( 'should list preset options before the part defaults they override', () => {
		// Act.
		const ids = widgetStylesProvider.actions.all().map( ( { id } ) => id );

		// Assert.
		expect( ids ).toEqual( [ OUTLINE_LABEL_CLASS, FILLED_LABEL_CLASS, FILLED_ROOT_CLASS, ROOT_CLASS ] );
	} );

	it( 'should resolve a style by its class name, labeled after the widget and option', () => {
		// Act.
		const rootDefault = widgetStylesProvider.actions.get( ROOT_CLASS );
		const filledLabel = widgetStylesProvider.actions.get( FILLED_LABEL_CLASS );

		// Assert.
		expect( rootDefault ).toMatchObject( { type: 'class', label: 'Icon button' } );
		expect( rootDefault?.variants[ 0 ].props.padding ).toEqual( {
			$$type: 'size',
			value: { size: 12, unit: 'px' },
		} );
		expect( filledLabel?.label ).toBe( 'Icon button · Filled' );
		expect( widgetStylesProvider.actions.resolveCssName( ROOT_CLASS ) ).toBe( ROOT_CLASS );
	} );

	it( 'should keep the same styles list until the definitions change', () => {
		// Act.
		const first = widgetStylesProvider.actions.all();
		const second = widgetStylesProvider.actions.all();

		setCompositeWidgetDefinitions( { [ buildCompositeWidgetId( 'icon-button' ) ]: createIconButtonDefinition() } );

		const afterChange = widgetStylesProvider.actions.all();

		// Assert.
		expect( second ).toBe( first );
		expect( afterChange ).not.toBe( first );
	} );

	it( 'should be read-only', () => {
		// Assert.
		expect( widgetStylesProvider.actions.updateProps ).toBeUndefined();
		expect( widgetStylesProvider.actions.create ).toBeUndefined();
		expect( widgetStylesProvider.actions.delete ).toBeUndefined();
	} );
} );

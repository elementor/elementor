import { __deleteStore as deleteStore } from '@elementor/store';

import { createIconButtonDefinition } from '../../__tests__/icon-button-definition-fixture';
import { setCompositeWidgetDefinitions } from '../../__tests__/set-composite-widget-definitions';
import { widgetStylesProvider } from '../widget-styles-provider';

const ROOT_CLASS = 'e-w-elementor_icon-button__root';

describe( 'widgetStylesProvider', () => {
	beforeEach( () => {
		setCompositeWidgetDefinitions( { 'elementor/icon-button': createIconButtonDefinition() } );
	} );

	afterEach( () => {
		deleteStore();
	} );

	it( 'should list preset options before the part defaults they override', () => {
		// Act.
		const ids = widgetStylesProvider.actions.all().map( ( { id } ) => id );

		// Assert.
		expect( ids ).toEqual( [
			'e-w-elementor_icon-button__label--button_style--outline',
			'e-w-elementor_icon-button__label--button_style--filled',
			'e-w-elementor_icon-button__root--button_style--filled',
			ROOT_CLASS,
		] );
	} );

	it( 'should resolve a style by its class name, labeled after the widget and option', () => {
		// Act.
		const rootDefault = widgetStylesProvider.actions.get( ROOT_CLASS );
		const filledLabel = widgetStylesProvider.actions.get(
			'e-w-elementor_icon-button__label--button_style--filled'
		);

		// Assert.
		expect( rootDefault ).toMatchObject( { type: 'class', label: 'Icon button' } );
		expect( rootDefault?.variants[ 0 ].props.padding ).toEqual( {
			$$type: 'size',
			value: { size: 12, unit: 'px' },
		} );
		expect( filledLabel?.label ).toBe( 'Icon button · Filled' );
		expect( widgetStylesProvider.actions.resolveCssName( ROOT_CLASS ) ).toBe( ROOT_CLASS );
	} );

	it( 'should be read-only', () => {
		// Assert.
		expect( widgetStylesProvider.actions.updateProps ).toBeUndefined();
		expect( widgetStylesProvider.actions.create ).toBeUndefined();
		expect( widgetStylesProvider.actions.delete ).toBeUndefined();
	} );
} );

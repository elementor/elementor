import { buildCompositeWidgetId, createMockElement } from 'test-utils';
import { type V1Element, type V1ElementModelProps } from '@elementor/editor-elements';
import { __deleteStore as deleteStore } from '@elementor/store';

import {
	createIconButtonDefinition,
	OUTLINE_LABEL_CLASS,
	ROOT_CLASS,
} from '../../__tests__/icon-button-definition-fixture';
import { setCompositeWidgetDefinitions } from '../../__tests__/set-composite-widget-definitions';
import { getElementWidgetClasses } from '../get-element-widget-classes';

const WIDGET_MARKER = {
	id: buildCompositeWidgetId( 'icon-button' ),
	version: 1,
	values: { presets: { button_style: 'outline' } },
};

describe( 'getElementWidgetClasses', () => {
	beforeEach( () => {
		const elements = new Map< string, V1Element >();
		const add = ( model: Partial< V1ElementModelProps > & { id: string }, parent?: V1Element ) => {
			const element = createMockElement( { model, parent } );

			elements.set( model.id, element );
			parent?.children?.push( element );

			return element;
		};

		const root = add( { id: 'root', elType: 'e-flexbox', part: 'root', widget: WIDGET_MARKER } );
		add( { id: 'label', widgetType: 'e-paragraph', part: 'label' }, root );

		const slot = add( { id: 'slot', elType: 'e-flexbox', part: 'label', slot: true }, root );
		add( { id: 'slot-child', widgetType: 'e-paragraph' }, slot );
		add( { id: 'plain', widgetType: 'e-paragraph', part: 'label' } );

		setCompositeWidgetDefinitions( { [ buildCompositeWidgetId( 'icon-button' ) ]: createIconButtonDefinition() } );

		( window as unknown as { elementor: unknown } ).elementor = {
			getContainer: jest.fn( ( id: string ) => elements.get( id ) ),
		};
	} );

	afterEach( () => {
		deleteStore();
		delete ( window as unknown as { elementor?: unknown } ).elementor;
	} );

	it( "should give the root and its parts their widget's classes for the stored preset", () => {
		// Act & Assert.
		expect( getElementWidgetClasses( 'root' ) ).toEqual( [ ROOT_CLASS ] );
		expect( getElementWidgetClasses( 'label' ) ).toEqual( [ OUTLINE_LABEL_CLASS ] );
	} );

	it( 'should give a slot its own part classes but none to the slot content', () => {
		// Act & Assert.
		expect( getElementWidgetClasses( 'slot' ) ).toEqual( [ OUTLINE_LABEL_CLASS ] );
		expect( getElementWidgetClasses( 'slot-child' ) ).toEqual( [] );
	} );

	it( 'should give nothing to a part outside a registered widget', () => {
		// Act & Assert.
		expect( getElementWidgetClasses( 'plain' ) ).toEqual( [] );
		expect( getElementWidgetClasses( 'missing' ) ).toEqual( [] );
	} );
} );

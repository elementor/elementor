import { buildCompositeWidgetId, createMockElement } from 'test-utils';
import { type V1Element, type V1ElementModelProps } from '@elementor/editor-elements';
import { __deleteStore as deleteStore } from '@elementor/store';

import { setCompositeWidgetDefinitions } from '../../__tests__/set-composite-widget-definitions';
import { type CompositeWidgetDefinition } from '../../types';
import { isExposedInlineEditing } from '../inline-editing-guard';

const WIDGET_ID = buildCompositeWidgetId( 'card' );

const DEFINITION: CompositeWidgetDefinition = {
	id: WIDGET_ID,
	version: 1,
	source: 'code',
	title: 'Card',
	stage: 'published',
	template: { elType: 'e-flexbox', part: 'root' },
	general: [
		{
			section: 'Content',
			fields: [ { label: 'Title', target: { part: 'title', prop: 'title' } } ],
		},
		{
			repeater: 'items',
			label: 'Items',
			item: 'item',
			container: 'items',
			item_fields: [ { label: 'Item label', target: { part: 'item_label', prop: 'paragraph' } } ],
			prototype: { elType: 'e-flexbox', part: 'item' },
		},
	],
};

function setupCard( { locked }: { locked: boolean } ) {
	const add = ( model: Partial< V1ElementModelProps >, parent?: V1Element ) => createMockElement( { model, parent } );

	const page = add( { id: 'page', elType: 'e-flexbox', structure_locked: ! locked } );
	const root = add(
		{
			id: 'root',
			elType: 'e-flexbox',
			part: 'root',
			widget: { id: WIDGET_ID, version: 1 },
			structure_locked: locked,
		},
		page
	);
	const title = add( { id: 'title', widgetType: 'e-heading', part: 'title' }, root );
	const subtitle = add( { id: 'subtitle', widgetType: 'e-paragraph', part: 'subtitle' }, root );
	const items = add( { id: 'items', elType: 'e-flexbox', part: 'items' }, root );
	const item = add( { id: 'item', elType: 'e-flexbox', part: 'item' }, items );
	const itemLabel = add( { id: 'item-label', widgetType: 'e-paragraph', part: 'item_label' }, item );
	const slot = add( { id: 'slot', elType: 'e-flexbox', part: 'body', slot: true }, root );
	const slotText = add( { id: 'slot-text', widgetType: 'e-heading' }, slot );

	return { title, subtitle, itemLabel, slotText };
}

describe( 'isExposedInlineEditing', () => {
	beforeEach( () => {
		setCompositeWidgetDefinitions( { [ WIDGET_ID ]: DEFINITION } );
	} );

	afterEach( () => {
		deleteStore();
	} );

	it( 'allows an exposed part and prop', () => {
		// Arrange.
		const { title } = setupCard( { locked: true } );

		// Act & Assert.
		expect( isExposedInlineEditing( { element: title, prop: 'title' } ) ).toBe( true );
	} );

	it( 'blocks a text part without a field', () => {
		// Arrange.
		const { subtitle } = setupCard( { locked: true } );

		// Act & Assert.
		expect( isExposedInlineEditing( { element: subtitle, prop: 'paragraph' } ) ).toBe( false );
	} );

	it( 'blocks an exposed part when the field targets another prop', () => {
		// Arrange.
		const { title } = setupCard( { locked: true } );

		// Act & Assert.
		expect( isExposedInlineEditing( { element: title, prop: 'paragraph' } ) ).toBe( false );
	} );

	it( 'allows a field of a repeater item', () => {
		// Arrange.
		const { itemLabel } = setupCard( { locked: true } );

		// Act & Assert.
		expect( isExposedInlineEditing( { element: itemLabel, prop: 'paragraph' } ) ).toBe( true );
	} );

	it( 'allows any text part of an unlocked widget inside a locked container', () => {
		// Arrange.
		const { subtitle } = setupCard( { locked: false } );

		// Act & Assert.
		expect( isExposedInlineEditing( { element: subtitle, prop: 'paragraph' } ) ).toBe( true );
	} );

	it( 'allows slot content', () => {
		// Arrange.
		const { slotText } = setupCard( { locked: true } );

		// Act & Assert.
		expect( isExposedInlineEditing( { element: slotText, prop: 'title' } ) ).toBe( true );
	} );
} );

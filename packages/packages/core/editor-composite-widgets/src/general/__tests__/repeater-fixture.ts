import { buildCompositeWidgetId, createMockElement } from 'test-utils';
import { type V1Element, type V1ElementModelProps, type V1ElementSettingsProps } from '@elementor/editor-elements';
import { __deleteStore as deleteStore } from '@elementor/store';

import { setCompositeWidgetDefinitions } from '../../__tests__/set-composite-widget-definitions';
import {
	type CompositeWidgetDefinition,
	type CompositeWidgetRepeater,
	type CompositeWidgetTemplateNode,
} from '../../types';

export const REPEATER_WIDGET_ID = buildCompositeWidgetId( 'features-list' );

const FEATURE_PROTOTYPE: CompositeWidgetTemplateNode = {
	elType: 'e-flexbox',
	part: 'feature',
	elements: [
		{ elType: 'widget', widgetType: 'e-svg', part: 'feature_icon' },
		{
			elType: 'widget',
			widgetType: 'e-paragraph',
			part: 'feature_text',
			settings: { paragraph: { $$type: 'escaped-html', value: 'Template feature' } },
		},
	],
};

export const FEATURES_REPEATER: CompositeWidgetRepeater = {
	repeater: 'features',
	label: 'Features',
	item: 'feature',
	container: 'features',
	item_fields: [ { label: 'Text', target: { part: 'feature_text', prop: 'paragraph' } } ],
	list_fields: [ { label: 'List icon', target: { part: 'feature_icon', prop: 'svg' } } ],
	prototype: FEATURE_PROTOTYPE,
	min: 1,
	max: 3,
};

export const REPEATER_DEFINITION: CompositeWidgetDefinition = {
	id: REPEATER_WIDGET_ID,
	version: 1,
	source: 'code',
	stage: 'published',
	title: 'Features list',
	template: {
		elType: 'e-flexbox',
		part: 'root',
		elements: [ { elType: 'e-flexbox', part: 'features', elements: [ FEATURE_PROTOTYPE ] } ],
	},
	general: [ FEATURES_REPEATER ],
};

export type RepeaterFixture = {
	root: V1Element;
	features: V1Element;
	heading: V1Element;
	items: V1Element[];
	icons: V1Element[];
	texts: V1Element[];
};

const ITEM_TEXTS = [ 'Fast <b>sites</b>', 'Safe' ];
export const ITEM_TITLES = [ 'Fast sites', undefined ];

export function setupRepeaterFixture(): RepeaterFixture {
	const elements = new Map< string, V1Element >();

	const add = (
		model: Partial< V1ElementModelProps > & { id: string },
		parent?: V1Element,
		settings: Partial< V1ElementSettingsProps > = {}
	) => {
		const element = createMockElement( { model, parent, settings } );

		elements.set( model.id, element );
		parent?.children?.push( element );

		return element;
	};

	const document = add( { id: 'document', elType: 'document' } );
	const root = add(
		{ id: 'root', elType: 'e-flexbox', part: 'root', widget: { id: REPEATER_WIDGET_ID, version: 1 } },
		document
	);
	const features = add( { id: 'features', elType: 'e-flexbox', part: 'features' }, root );
	const heading = add( { id: 'heading', widgetType: 'e-heading', part: 'features_title' }, features );
	const itemTextSettings = ITEM_TEXTS.map( ( text ) => ( { paragraph: { $$type: 'escaped-html', value: text } } ) );
	const items = ITEM_TITLES.map( ( title, index ) =>
		add(
			{
				id: `feature-${ index }`,
				elType: 'e-flexbox',
				part: 'feature',
				...( title ? { editor_settings: { title } } : {} ),
			},
			features
		)
	);
	const icons = items.map( ( item, index ) =>
		add( { id: `feature-icon-${ index }`, widgetType: 'e-svg', part: 'feature_icon' }, item )
	);
	const texts = items.map( ( item, index ) =>
		add(
			{ id: `feature-text-${ index }`, widgetType: 'e-paragraph', part: 'feature_text' },
			item,
			itemTextSettings[ index ]
		)
	);

	elements.forEach( ( element ) => {
		element.model.set( 'elements', ( element.children ?? [] ).map( ( { model } ) => model ) as never );
	} );

	setCompositeWidgetDefinitions( { [ REPEATER_WIDGET_ID ]: REPEATER_DEFINITION } );

	( window as unknown as { elementor: unknown } ).elementor = {
		getContainer: jest.fn( ( id: string ) => elements.get( id ) ),
	};

	return { root, features, heading, items, icons, texts };
}

export function addSlotToItems( fixture: RepeaterFixture ): V1Element[] {
	return fixture.items.map( ( item, index ) => {
		const slot = createMockElement( {
			model: { id: `feature-slot-${ index }`, elType: 'e-flexbox', part: 'feature_slot', slot: true },
			parent: item,
		} );

		item.children?.push( slot );
		item.model.set( 'elements', ( item.children ?? [] ).map( ( { model } ) => model ) as never );

		return slot;
	} );
}

export function removePartFromItems( fixture: RepeaterFixture, part: string ) {
	fixture.items.forEach( ( item ) => {
		if ( item.children ) {
			item.children = item.children.filter( ( child ) => child.model.get( 'part' ) !== part );
			item.model.set( 'elements', ( item.children ?? [] ).map( ( { model } ) => model ) as never );
		}
	} );
}

export function removeRepeaterContainer( fixture: RepeaterFixture ) {
	if ( ! fixture.root.children ) {
		return;
	}

	fixture.root.children = fixture.root.children.filter( ( child ) => child.id !== fixture.features.id );
	fixture.root.model.set( 'elements', ( fixture.root.children ?? [] ).map( ( { model } ) => model ) as never );
}

export function cleanupRepeaterFixture() {
	deleteStore();
	delete ( window as unknown as { elementor?: unknown } ).elementor;
}

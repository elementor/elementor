import { createMockElement } from 'test-utils';
import { type V1Element, type V1ElementModelProps, type V1ElementSettingsProps } from '@elementor/editor-elements';
import { __deleteStore as deleteStore } from '@elementor/store';

import { setCompositeWidgetDefinitions } from '../../__tests__/set-composite-widget-definitions';
import { type CompositeWidgetDefinition, type CompositeWidgetRepeater } from '../../types';

export const REPEATER_WIDGET_ID = 'elementor/features-list';

export const FEATURES_REPEATER: CompositeWidgetRepeater = {
	repeater: 'features',
	label: 'Features',
	item: 'feature',
	container: 'features',
	item_label: { part: 'feature_text', prop: 'paragraph' },
	item_fields: [ { label: 'Text', target: { part: 'feature_text', prop: 'paragraph' } } ],
	list_fields: [ { label: 'List icon', target: { part: 'feature_icon', prop: 'svg' } } ],
	min: 1,
	max: 3,
};

export const REPEATER_DEFINITION: CompositeWidgetDefinition = {
	id: REPEATER_WIDGET_ID,
	version: 1,
	title: 'Features list',
	template: {
		elType: 'e-flexbox',
		part: 'root',
		elements: [
			{
				elType: 'e-flexbox',
				part: 'features',
				elements: [
					{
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
					},
				],
			},
		],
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
	const items = itemTextSettings.map( ( settings, index ) =>
		add(
			{
				id: `feature-${ index }`,
				elType: 'e-flexbox',
				part: 'feature',
				elements: [
					{ id: `feature-icon-${ index }`, widgetType: 'e-svg', part: 'feature_icon' },
					{ id: `feature-text-${ index }`, widgetType: 'e-paragraph', part: 'feature_text', settings },
				] as unknown as V1ElementModelProps[ 'elements' ],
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

	root.model.set( 'elements', [
		{
			...features.model.toJSON(),
			elements: [ heading.model.toJSON(), ...items.map( ( item ) => item.model.toJSON() ) ],
		},
	] as unknown as V1ElementModelProps[ 'elements' ] );

	setCompositeWidgetDefinitions( { [ REPEATER_WIDGET_ID ]: REPEATER_DEFINITION } );

	( window as unknown as { elementor: unknown } ).elementor = {
		getContainer: jest.fn( ( id: string ) => elements.get( id ) ),
	};

	return { root, features, heading, items, icons, texts };
}

export function cleanupRepeaterFixture() {
	deleteStore();
	delete ( window as unknown as { elementor?: unknown } ).elementor;
}

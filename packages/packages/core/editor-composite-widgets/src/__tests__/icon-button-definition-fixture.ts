import { type StyleDefinition, type StyleDefinitionVariant } from '@elementor/editor-styles';
import { buildCompositeWidgetClassPrefix, buildCompositeWidgetId } from 'test-utils';

import { type CompositeWidgetDefinition } from '../types';

export const GLOBAL_CLASS_ID = 'g-123abc';

const desktopVariant = ( props: StyleDefinitionVariant[ 'props' ] ): StyleDefinitionVariant => ( {
	meta: { breakpoint: 'desktop', state: null },
	props,
	custom_css: null,
} );

const color = ( value: string ) => ( { $$type: 'color', value } );

export const ROOT_DEFAULT_VARIANT = desktopVariant( { padding: { $$type: 'size', value: { size: 12, unit: 'px' } } } );

const FILLED_ROOT_VARIANT = desktopVariant( { 'border-color': color( '#111111' ) } );
const FILLED_LABEL_VARIANT = desktopVariant( { color: color( '#ffffff' ) } );
const OUTLINE_LABEL_VARIANT = desktopVariant( { color: color( '#111111' ) } );

const WIDGET_ID = buildCompositeWidgetId( 'icon-button' );
const CLASS_PREFIX = buildCompositeWidgetClassPrefix( WIDGET_ID );

export const ROOT_CLASS = `${ CLASS_PREFIX }__root`;
export const FILLED_ROOT_CLASS = `${ CLASS_PREFIX }__root--button_style--filled`;
export const FILLED_LABEL_CLASS = `${ CLASS_PREFIX }__label--button_style--filled`;
export const OUTLINE_LABEL_CLASS = `${ CLASS_PREFIX }__label--button_style--outline`;

const classStyle = ( id: string, label: string, variant: StyleDefinitionVariant ): StyleDefinition => ( {
	id,
	type: 'class',
	label,
	variants: [ variant ],
} );

export function createIconButtonDefinition(): CompositeWidgetDefinition {
	return {
		id: WIDGET_ID,
		version: 1,
		source: 'code',
		stage: 'published',
		title: 'Icon button',
		template: {
			elType: 'e-flexbox',
			part: 'root',
			settings: {
				classes: { $$type: 'classes', value: [ GLOBAL_CLASS_ID ] },
			},
			elements: [
				{ elType: 'widget', widgetType: 'e-svg', part: 'icon' },
				{
					elType: 'widget',
					widgetType: 'e-paragraph',
					part: 'label',
					settings: { paragraph: { $$type: 'escaped-html', value: 'Click me' } },
				},
			],
		},
		style: {
			defaults: {
				root: { variants: [ ROOT_DEFAULT_VARIANT ] },
			},
			sections: [
				{
					section: 'Button',
					fields: [
						{
							id: 'button_style',
							label: 'Button style',
							default: 'filled',
							options: [
								{
									id: 'filled',
									label: 'Filled',
									styles: {
										root: { variants: [ FILLED_ROOT_VARIANT ] },
										label: { variants: [ FILLED_LABEL_VARIANT ] },
									},
								},
								{
									id: 'outline',
									label: 'Outline',
									styles: {
										label: { variants: [ OUTLINE_LABEL_VARIANT ] },
									},
								},
							],
						},
					],
				},
			],
		},
		widget_styles: {
			styles: [
				classStyle( ROOT_CLASS, 'Icon button', ROOT_DEFAULT_VARIANT ),
				classStyle( FILLED_ROOT_CLASS, 'Icon button · Filled', FILLED_ROOT_VARIANT ),
				classStyle( FILLED_LABEL_CLASS, 'Icon button · Filled', FILLED_LABEL_VARIANT ),
				classStyle( OUTLINE_LABEL_CLASS, 'Icon button · Outline', OUTLINE_LABEL_VARIANT ),
			],
			classes: {
				defaults: { root: ROOT_CLASS },
				presets: {
					button_style: {
						filled: { root: FILLED_ROOT_CLASS, label: FILLED_LABEL_CLASS },
						outline: { label: OUTLINE_LABEL_CLASS },
					},
				},
			},
		},
	};
}
